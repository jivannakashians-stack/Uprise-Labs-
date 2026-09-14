const express = require('express');
const Stripe = require('stripe');
const { pool } = require('../db');

const router = express.Router();

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error('STRIPE_SECRET_KEY is not set. Add it to server/.env to enable checkout.');
    err.status = 500;
    throw err;
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

// POST /api/checkout/session
// body: { items: [{ sku, quantity }], email? }
router.post('/session', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { items, email } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'items must be a non-empty array of { sku, quantity }' });
    }

    const stripe = getStripe();

    // Always re-price from the database — never trust prices sent by the client.
    const skus = items.map((i) => i.sku);
    const { rows: variants } = await client.query(
      `SELECT v.id, v.sku, v.price_cents, v.mg_label, p.name
       FROM product_variants v JOIN products p ON p.id = v.product_id
       WHERE v.sku = ANY($1) AND v.active = true AND p.active = true`,
      [skus]
    );
    const bySku = Object.fromEntries(variants.map((v) => [v.sku, v]));

    const lineItems = [];
    const resolvedItems = [];
    for (const { sku, quantity } of items) {
      const variant = bySku[sku];
      const qty = Number(quantity);
      if (!variant || !Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({ error: `Invalid item: ${sku}` });
      }
      lineItems.push({
        quantity: qty,
        price_data: {
          currency: 'usd',
          unit_amount: variant.price_cents,
          product_data: { name: `${variant.name} (${variant.mg_label})` },
        },
      });
      resolvedItems.push({ variant_id: variant.id, quantity: qty, unit_price_cents: variant.price_cents });
    }

    const totalCents = resolvedItems.reduce((sum, i) => sum + i.unit_price_cents * i.quantity, 0);
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: lineItems,
      customer_email: email || undefined,
      success_url: `${clientUrl}/?checkout=success`,
      cancel_url: `${clientUrl}/?checkout=cancelled`,
    });

    await client.query('BEGIN');
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (stripe_session_id, email, status, total_cents) VALUES ($1, $2, 'pending', $3) RETURNING id`,
      [session.id, email || null, totalCents]
    );
    const orderId = orderRows[0].id;
    for (const item of resolvedItems) {
      await client.query(
        `INSERT INTO order_items (order_id, variant_id, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, item.variant_id, item.quantity, item.unit_price_cents]
      );
    }
    await client.query('COMMIT');

    res.json({ url: session.url });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

module.exports = router;
