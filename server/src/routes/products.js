const express = require('express');
const { pool } = require('../db');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT slug, name, lot_number, category, size_label, description, price_cents, coa_url
       FROM products WHERE active = true ORDER BY id ASC`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT slug, name, lot_number, category, size_label, description, price_cents, coa_url
       FROM products WHERE slug = $1 AND active = true`,
      [req.params.slug]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
