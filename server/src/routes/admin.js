const express = require('express');
const crypto = require('crypto');
const { pool } = require('../db');
const { requireAdmin, COOKIE_NAME, SESSION_HOURS, cookieOptions } = require('../middleware/adminAuth');

const router = express.Router();

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

router.post('/login', async (req, res, next) => {
  try {
    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) {
      return res.status(500).json({ error: 'ADMIN_PASSWORD is not set on the server.' });
    }
    if (!password || !safeEqual(password, adminPassword)) {
      return res.status(401).json({ error: 'Incorrect password' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO admin_sessions (token, expires_at) VALUES ($1, $2)`,
      [token, expiresAt]
    );
    res.cookie(COOKIE_NAME, token, cookieOptions());
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies && req.cookies[COOKIE_NAME];
    if (token) await pool.query(`DELETE FROM admin_sessions WHERE token = $1`, [token]);
    res.clearCookie(COOKIE_NAME);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.get('/session', requireAdmin, (req, res) => res.json({ ok: true }));

router.use(requireAdmin);

router.get('/products', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`
      SELECT p.id, p.slug, p.name, p.lot_number, p.category, p.description, p.coa_url, p.active,
        COALESCE(
          json_agg(
            json_build_object('id', v.id, 'sku', v.sku, 'mg_label', v.mg_label, 'price_cents', v.price_cents, 'active', v.active)
            ORDER BY v.sort_order
          ) FILTER (WHERE v.id IS NOT NULL),
          '[]'
        ) AS variants
      FROM products p
      LEFT JOIN product_variants v ON v.product_id = p.id
      GROUP BY p.id ORDER BY p.id ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

function slugify(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

router.post('/products', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { name, lot_number, category, description, coa_url, variants } = req.body;
    if (!name || !lot_number || !category || !description) {
      return res.status(400).json({ error: 'name, lot_number, category, and description are required' });
    }
    if (!Array.isArray(variants) || variants.length === 0) {
      return res.status(400).json({ error: 'At least one variant (mg + price) is required' });
    }
    for (const v of variants) {
      if (!v.mg_label || !Number.isInteger(Number(v.price_cents)) || Number(v.price_cents) <= 0) {
        return res.status(400).json({ error: 'Each variant needs a mg_label and a positive price_cents' });
      }
    }

    const slug = slugify(name);

    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO products (slug, name, lot_number, category, description, coa_url)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, slug`,
      [slug, name, lot_number, category, description, coa_url || null]
    );
    const productId = rows[0].id;

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const sku = `${lot_number}-${v.mg_label.toUpperCase()}`;
      await client.query(
        `INSERT INTO product_variants (product_id, sku, mg_label, price_cents, sort_order)
         VALUES ($1, $2, $3, $4, $5)`,
        [productId, sku, v.mg_label, Number(v.price_cents), i]
      );
    }
    await client.query('COMMIT');
    res.status(201).json({ slug: rows[0].slug });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A product or SKU with that name/lot already exists.' });
    }
    next(err);
  } finally {
    client.release();
  }
});

router.put('/products/:slug', async (req, res, next) => {
  const client = await pool.connect();
  try {
    const { name, lot_number, category, description, coa_url, active, variants } = req.body;

    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE products SET name = $1, lot_number = $2, category = $3, description = $4, coa_url = $5, active = $6
       WHERE slug = $7 RETURNING id`,
      [name, lot_number, category, description, coa_url || null, active !== false, req.params.slug]
    );
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Product not found' });
    }
    const productId = rows[0].id;

    if (Array.isArray(variants)) {
      await client.query(`DELETE FROM product_variants WHERE product_id = $1`, [productId]);
      for (let i = 0; i < variants.length; i++) {
        const v = variants[i];
        const sku = `${lot_number}-${v.mg_label.toUpperCase()}`;
        await client.query(
          `INSERT INTO product_variants (product_id, sku, mg_label, price_cents, sort_order)
           VALUES ($1, $2, $3, $4, $5)`,
          [productId, sku, v.mg_label, Number(v.price_cents), i]
        );
      }
    }
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    next(err);
  } finally {
    client.release();
  }
});

router.delete('/products/:slug', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `UPDATE products SET active = false WHERE slug = $1 RETURNING id`,
      [req.params.slug]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
