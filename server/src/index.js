require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const productsRouter = require('./routes/products');
const checkoutRouter = require('./routes/checkout');
const webhooksRouter = require('./routes/webhooks');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Stripe webhook needs the raw request body for signature verification,
// so it must be mounted before the JSON body parser below.
app.use('/api/webhooks', express.raw({ type: 'application/json' }), webhooksRouter);

app.use(express.json());
app.use(cookieParser());

app.use('/api/products', productsRouter);
app.use('/api/checkout', checkoutRouter);
app.use('/api/admin', adminRouter);

// Serve the existing static frontend (index.html, styles.css, script.js) from the repo root.
app.use(express.static(path.join(__dirname, '../..')));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Uprise Labs server listening on http://localhost:${PORT}`);
});
