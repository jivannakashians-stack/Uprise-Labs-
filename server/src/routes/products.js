const express = require('express');
const { getCatalog } = require('../woocommerce');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const catalog = await getCatalog();
    res.json(catalog);
  } catch (err) {
    next(err);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const catalog = await getCatalog();
    const product = catalog.find((p) => p.slug === req.params.slug);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
