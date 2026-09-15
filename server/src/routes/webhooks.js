const express = require('express');
const Stripe = require('stripe');
const { pool } = require('../db');
const { pushOrder } = require('../woocommerce');
const { shippingLabelFor } = require('../shipping');

const router = express.Router();

// Mounted with express.raw() in index.js — Stripe signature verification needs the raw body.
router.post('/stripe', async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!process.env.STRIPE_SECRET_KEY || !webhookSecret) {
    console.error('Stripe webhook received but STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET is not configured.');
    return res.status(500).send('Webhook not configured');
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    console.error('Stripe webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const { rows } = await pool.query(
      `UPDATE orders SET status = 'paid' WHERE stripe_session_id = $1
       RETURNING id, email, shipping_method, shipping_cents,
         shipping_first_name, shipping_last_name, shipping_phone,
         shipping_address1, shipping_address2, shipping_city, shipping_state,
         shipping_postal_code, shipping_country`,
      [session.id]
    );
    const order = rows[0];
    if (order) {
      const { rows: items } = await pool.query(
        `SELECT sku, quantity FROM order_items WHERE order_id = $1`,
        [order.id]
      );
      const shipping = {
        firstName: order.shipping_first_name,
        lastName: order.shipping_last_name,
        phone: order.shipping_phone,
        address1: order.shipping_address1,
        address2: order.shipping_address2,
        city: order.shipping_city,
        state: order.shipping_state,
        postalCode: order.shipping_postal_code,
        country: order.shipping_country,
      };
      const shippingMethod = {
        id: order.shipping_method,
        label: shippingLabelFor(order.shipping_method),
        price_cents: order.shipping_cents,
      };
      await pushOrder({ email: order.email, shipping, shippingMethod, lineItems: items });
    }
  }

  res.json({ received: true });
});

module.exports = router;
