const express = require('express');
const { pool } = require('../db');

const router = express.Router();

const PRODUCT_QUERY = `
  SELECT
    p.slug, p.name, p.lot_number, p.category, p.description, p.coa_url,
    COALESCE(
      json_agg(
        json_build_object('sku', v.sku, 'mg_label', v.mg_label, 'price_cents', v.price_cents)
        ORDER BY v.sort_order
      ) FILTER (WHERE v.id IS NOT NULL AND v.active),
      '[]'
    ) AS variants
  FROM products p
  LEFT JOIN product_variants v ON v.product_id = p.id
  WHERE p.active = true
`;

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`${PRODUCT_QUERY} GROUP BY p.id ORDER BY p.id ASC`);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `${PRODUCT_QUERY} AND p.slug = $1 GROUP BY p.id`,
      [req.params.slug]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(rows[0]);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
