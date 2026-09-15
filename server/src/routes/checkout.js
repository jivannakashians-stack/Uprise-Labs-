const express = require('express');
const Stripe = require('stripe');
const { pool } = require('../db');
const { getCatalog, findVariantBySku, pushOrder, pushManualOrder } = require('../woocommerce');
const { SHIPPING_METHODS, FREE_SHIPPING_THRESHOLD_CENTS, resolveShipping } = require('../shipping');

const router = express.Router();

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error('STRIPE_SECRET_KEY is not set. Add it to server/.env to enable checkout.');
    err.status = 500;
    throw err;
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

router.get('/shipping-methods', (req, res) => {
  res.json({ methods: SHIPPING_METHODS, freeShippingThresholdCents: FREE_SHIPPING_THRESHOLD_CENTS });
});

// Re-prices the submitted items against WooCommerce — never trust prices sent by the client.
async function resolveItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    const err = new Error('items must be a non-empty array of { sku, quantity }');
    err.status = 400;
    throw err;
  }

  const catalog = await getCatalog();
  const resolvedItems = [];
  for (const { sku, quantity } of items) {
    const variant = findVariantBySku(catalog, sku);
    const qty = Number(quantity);
    if (!variant || !Number.isInteger(qty) || qty < 1) {
      const err = new Error(`Invalid item: ${sku}`);
      err.status = 400;
      throw err;
    }
    resolvedItems.push({
      sku: variant.sku,
      product_name: variant.product.name,
      mg_label: variant.mg_label,
      quantity: qty,
      unit_price_cents: variant.price_cents,
    });
  }

  const itemsTotalCents = resolvedItems.reduce((sum, i) => sum + i.unit_price_cents * i.quantity, 0);
  return { resolvedItems, itemsTotalCents };
}

const REQUIRED_SHIPPING_FIELDS = ['firstName', 'lastName', 'address1', 'city', 'state', 'postalCode'];

function validateShipping(shipping) {
  if (!shipping || typeof shipping !== 'object') {
    const err = new Error('Shipping address is required.');
    err.status = 400;
    throw err;
  }
  for (const field of REQUIRED_SHIPPING_FIELDS) {
    if (!String(shipping[field] || '').trim()) {
      const err = new Error(`Shipping ${field.replace(/([A-Z])/g, ' $1').toLowerCase()} is required.`);
      err.status = 400;
      throw err;
    }
  }
  return {
    firstName: String(shipping.firstName).trim(),
    lastName: String(shipping.lastName).trim(),
    phone: String(shipping.phone || '').trim(),
    address1: String(shipping.address1).trim(),
    address2: String(shipping.address2 || '').trim(),
    city: String(shipping.city).trim(),
    state: String(shipping.state).trim(),
    postalCode: String(shipping.postalCode).trim(),
    country: String(shipping.country || 'US').trim(),
  };
}

async function insertOrder(client, { paymentMethod, stripeSessionId, email, totalCents, resolvedItems, shipping, shippingMethod }) {
  const { rows: orderRows } = await client.query(
    `INSERT INTO orders (
       stripe_session_id, payment_method, email, status, total_cents,
       shipping_method, shipping_cents,
       shipping_first_name, shipping_last_name, shipping_phone,
       shipping_address1, shipping_address2, shipping_city, shipping_state,
       shipping_postal_code, shipping_country
     ) VALUES ($1, $2, $3, 'pending', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING id`,
    [
      stripeSessionId || null, paymentMethod, email || null, totalCents,
      shippingMethod.id, shippingMethod.price_cents,
      shipping.firstName, shipping.lastName, shipping.phone || null,
      shipping.address1, shipping.address2 || null, shipping.city, shipping.state,
      shipping.postalCode, shipping.country,
    ]
  );
  const orderId = orderRows[0].id;
  for (const item of resolvedItems) {
    await client.query(
      `INSERT INTO order_items (order_id, sku, product_name, mg_label, quantity, unit_price_cents)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [orderId, item.sku, item.product_name, item.mg_label, item.quantity, item.unit_price_cents]
    );
  }
  return orderId;
}

// POST /api/checkout/session — card payment via Stripe Checkout.
// body: { items: [{ sku, quantity }], email, shipping, shippingMethodId }
router.post('/session', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const stripe = getStripe();
    const { resolvedItems, itemsTotalCents } = await resolveItems(req.body.items);
    const shipping = validateShipping(req.body.shipping);
    const shippingMethod = resolveShipping(req.body.shippingMethodId, itemsTotalCents);
    const email = req.body.email;
    const totalCents = itemsTotalCents + shippingMethod.price_cents;

    const lineItems = resolvedItems.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: 'usd',
        unit_amount: item.unit_price_cents,
        product_data: { name: `${item.product_name} (${item.mg_label})` },
      },
    }));
    lineItems.push({
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: shippingMethod.price_cents,
        product_data: { name: `Shipping — ${shippingMethod.label}` },
      },
    });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      customer_email: email || undefined,
      success_url: `${clientUrl}/?checkout=success`,
      cancel_url: `${clientUrl}/checkout.html?checkout=cancelled`,
    });

    await client.query('BEGIN');
    await insertOrder(client, { paymentMethod: 'stripe', stripeSessionId: session.id, email, totalCents, resolvedItems, shipping, shippingMethod });
    await client.query('COMMIT');

    res.json({ url: session.url });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

// POST /api/checkout/zelle — manual payment: no processor, no webhook. The order is
// created pending and pushed to WooCommerce as "on-hold" so staff can confirm the
// Zelle transfer manually in wp-admin before it ships.
// body: { items: [{ sku, quantity }], email, shipping, shippingMethodId }
router.post('/zelle', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const zelleRecipient = process.env.ZELLE_RECIPIENT;
    if (!zelleRecipient) {
      const err = new Error('ZELLE_RECIPIENT is not set. Add it to server/.env to enable Zelle checkout.');
      err.status = 500;
      throw err;
    }

    const { resolvedItems, itemsTotalCents } = await resolveItems(req.body.items);
    const shipping = validateShipping(req.body.shipping);
    const shippingMethod = resolveShipping(req.body.shippingMethodId, itemsTotalCents);
    const email = req.body.email;
    const totalCents = itemsTotalCents + shippingMethod.price_cents;

    await client.query('BEGIN');
    const orderId = await insertOrder(client, { paymentMethod: 'zelle', email, totalCents, resolvedItems, shipping, shippingMethod });
    await client.query('COMMIT');

    const reference = `UL-${orderId}`;
    await pushManualOrder({
      email,
      shipping,
      shippingMethod,
      lineItems: resolvedItems,
      note: `Awaiting Zelle payment. Reference ${reference}. Total $${(totalCents / 100).toFixed(2)}.`,
    });

    res.json({
      orderId,
      reference,
      totalCents,
      zelleRecipient,
      zelleRecipientName: process.env.ZELLE_RECIPIENT_NAME || 'Uprise Labs',
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
