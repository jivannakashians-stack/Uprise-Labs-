-- Legacy: the live storefront now sources its catalog from WooCommerce
-- (see src/woocommerce.js). These tables remain only for the standalone
-- admin console (admin.html), which is no longer wired to what customers see.
CREATE TABLE IF NOT EXISTS products (
  id            SERIAL PRIMARY KEY,
  slug          TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  lot_number    TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT NOT NULL,
  coa_url       TEXT,
  active        BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id            SERIAL PRIMARY KEY,
  product_id    INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sku           TEXT UNIQUE NOT NULL,
  mg_label      TEXT NOT NULL,
  price_cents   INTEGER NOT NULL CHECK (price_cents > 0),
  active        BOOLEAN NOT NULL DEFAULT true,
  sort_order    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id                     SERIAL PRIMARY KEY,
  stripe_session_id      TEXT UNIQUE,
  payment_method         TEXT NOT NULL DEFAULT 'stripe' CHECK (payment_method IN ('stripe', 'zelle')),
  email                  TEXT,
  status                 TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  total_cents            INTEGER NOT NULL,
  shipping_method        TEXT NOT NULL DEFAULT 'standard',
  shipping_cents         INTEGER NOT NULL DEFAULT 0,
  shipping_first_name    TEXT NOT NULL,
  shipping_last_name     TEXT NOT NULL,
  shipping_phone         TEXT,
  shipping_address1      TEXT NOT NULL,
  shipping_address2      TEXT,
  shipping_city          TEXT NOT NULL,
  shipping_state         TEXT NOT NULL,
  shipping_postal_code   TEXT NOT NULL,
  shipping_country       TEXT NOT NULL DEFAULT 'US',
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- sku/product_name/mg_label are denormalized (not a local FK) since the product
-- catalog now lives in WooCommerce, not in the products/product_variants tables below.
CREATE TABLE IF NOT EXISTS order_items (
  id                SERIAL PRIMARY KEY,
  order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sku               TEXT NOT NULL,
  product_name      TEXT NOT NULL,
  mg_label          TEXT NOT NULL,
  quantity          INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_cents  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  token       TEXT PRIMARY KEY,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at  TIMESTAMPTZ NOT NULL
);
