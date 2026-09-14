const express = require('express');
const Stripe = require('stripe');
const { pool } = require('../db');
const { pushOrder } = require('../woocommerce');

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
      `UPDATE orders SET status = 'paid' WHERE stripe_session_id = $1 RETURNING id, email`,
      [session.id]
    );
    const order = rows[0];
    if (order) {
      const { rows: items } = await pool.query(
        `SELECT sku, quantity FROM order_items WHERE order_id = $1`,
        [order.id]
      );
      await pushOrder({ email: order.email, lineItems: items });
    }
  }

  res.json({ received: true });
});

module.exports = router;
