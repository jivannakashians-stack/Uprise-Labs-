// Thin client for the WooCommerce REST API (wp-json/wc/v3), used as the product/order
// backend in place of the local Postgres product catalog.

const CACHE_TTL_MS = 60_000;
let productCache = { at: 0, data: null };

function baseUrl() {
  const url = process.env.WOOCOMMERCE_URL;
  if (!url) {
    const err = new Error('WOOCOMMERCE_URL is not set. Add it to server/.env.');
    err.status = 500;
    throw err;
  }
  return url.replace(/\/+$/, '');
}

function authHeader() {
  const key = process.env.WOOCOMMERCE_CONSUMER_KEY;
  const secret = process.env.WOOCOMMERCE_CONSUMER_SECRET;
  if (!key || !secret) {
    const err = new Error('WOOCOMMERCE_CONSUMER_KEY / WOOCOMMERCE_CONSUMER_SECRET are not set.');
    err.status = 500;
    throw err;
  }
  return 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64');
}

async function wcFetch(path, options = {}) {
  const res = await fetch(`${baseUrl()}/wp-json/wc/v3${path}`, {
    ...options,
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`WooCommerce API ${res.status} on ${path}: ${body.slice(0, 300)}`);
    err.status = 502;
    throw err;
  }
  return res.json();
}

function metaValue(metaData, key) {
  const entry = (metaData || []).find((m) => m.key === key);
  return entry ? entry.value : null;
}

function stripHtml(html) {
  return String(html || '').replace(/<[^>]*>/g, '').trim();
}

function mgAttributeValue(variation) {
  const attr = (variation.attributes || []).find((a) => /mg/i.test(a.name));
  return attr ? attr.option : variation.attributes?.[0]?.option || '';
}

async function mapWooProduct(wooProduct) {
  const variants = wooProduct.type === 'variable'
    ? await fetchVariants(wooProduct.id)
    : [{
        sku: wooProduct.sku || `WC-${wooProduct.id}`,
        mg_label: '1 unit',
        price_cents: Math.round(parseFloat(wooProduct.price || '0') * 100),
      }];

  return {
    slug: wooProduct.slug,
    name: wooProduct.name,
    category: wooProduct.categories?.[0]?.name || 'Uncategorized',
    description: stripHtml(wooProduct.short_description || wooProduct.description),
    lot_number: metaValue(wooProduct.meta_data, 'lot_number') || '—',
    coa_url: metaValue(wooProduct.meta_data, 'coa_url') || null,
    variants: variants.filter((v) => v.price_cents > 0),
  };
}

async function fetchVariants(productId) {
  const variations = await wcFetch(`/products/${productId}/variations?per_page=100`);
  return variations
    .filter((v) => v.status === 'publish')
    .map((v) => ({
      sku: v.sku || `WC-${productId}-${v.id}`,
      mg_label: mgAttributeValue(v),
      price_cents: Math.round(parseFloat(v.price || '0') * 100),
    }));
}

// Returns the full mapped catalog, cached for CACHE_TTL_MS to avoid hitting the
// WooCommerce API on every request.
async function getCatalog({ force = false } = {}) {
  if (!force && productCache.data && Date.now() - productCache.at < CACHE_TTL_MS) {
    return productCache.data;
  }
  const wooProducts = await wcFetch('/products?status=publish&per_page=100');
  const mapped = await Promise.all(wooProducts.map(mapWooProduct));
  productCache = { at: Date.now(), data: mapped };
  return mapped;
}

function findVariantBySku(catalog, sku) {
  for (const product of catalog) {
    const variant = product.variants.find((v) => v.sku === sku);
    if (variant) return { ...variant, product };
  }
  return null;
}

async function createWooOrder(payload) {
  try {
    await wcFetch('/orders', { method: 'POST', body: JSON.stringify(payload) });
  } catch (err) {
    console.error('Failed to push order to WooCommerce:', err.message);
  }
}

// Maps our shipping shape (camelCase, as collected on the checkout page) to
// WooCommerce's billing/shipping address schema.
function wooAddresses(shipping, email) {
  if (!shipping) return {};
  const shared = {
    first_name: shipping.firstName,
    last_name: shipping.lastName,
    address_1: shipping.address1,
    address_2: shipping.address2 || '',
    city: shipping.city,
    state: shipping.state,
    postcode: shipping.postalCode,
    country: shipping.country || 'US',
  };
  return {
    billing: { ...shared, email: email || '', phone: shipping.phone || '' },
    shipping: shared,
  };
}

function wooShippingLines(shippingMethod) {
  if (!shippingMethod) return {};
  return {
    shipping_lines: [{
      method_id: shippingMethod.id,
      method_title: shippingMethod.label,
      total: (shippingMethod.price_cents / 100).toFixed(2),
    }],
  };
}

// Creates a corresponding order in WooCommerce so paid Stripe orders show up in
// wp-admin for fulfillment and inventory. Best-effort: failures are logged, not thrown,
// so a WooCommerce outage never blocks the customer's already-completed payment.
async function pushOrder({ email, shipping, shippingMethod, lineItems }) {
  await createWooOrder({
    status: 'processing',
    ...wooAddresses(shipping, email),
    ...wooShippingLines(shippingMethod),
    line_items: lineItems.map((item) => ({ sku: item.sku, quantity: item.quantity })),
    set_paid: true,
  });
}

// Creates a WooCommerce order for a manual/offline payment method (e.g. Zelle) as
// "on-hold" — WooCommerce's built-in status for orders awaiting payment confirmation —
// instead of marking it paid, since there's no processor confirming receipt.
async function pushManualOrder({ email, shipping, shippingMethod, lineItems, note }) {
  await createWooOrder({
    status: 'on-hold',
    ...wooAddresses(shipping, email),
    ...wooShippingLines(shippingMethod),
    line_items: lineItems.map((item) => ({ sku: item.sku, quantity: item.quantity })),
    set_paid: false,
    customer_note: note,
  });
}

module.exports = { getCatalog, findVariantBySku, pushOrder, pushManualOrder };
