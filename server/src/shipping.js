// Flat-rate shipping tiers — not live carrier quotes. Standard becomes free once the
// item subtotal clears FREE_SHIPPING_THRESHOLD_CENTS (matches the "$150" promised
// in the storefront banner).
const FREE_SHIPPING_THRESHOLD_CENTS = 15000;

const SHIPPING_METHODS = [
  { id: 'standard', label: 'Standard Shipping', eta: '4–6 business days', price_cents: 799 },
  { id: 'expedited', label: 'Expedited (2-Day)', eta: '2–3 business days', price_cents: 1499 },
  { id: 'overnight', label: 'Overnight', eta: '1 business day', price_cents: 3499 },
];

// Re-prices a submitted shipping method id against this fixed list — never trust a
// price sent by the client.
function resolveShipping(shippingMethodId, itemsTotalCents) {
  const method = SHIPPING_METHODS.find((m) => m.id === shippingMethodId);
  if (!method) {
    const err = new Error(`Invalid shipping method: ${shippingMethodId}`);
    err.status = 400;
    throw err;
  }
  const free = method.id === 'standard' && itemsTotalCents >= FREE_SHIPPING_THRESHOLD_CENTS;
  return { id: method.id, label: method.label, price_cents: free ? 0 : method.price_cents };
}

function shippingLabelFor(id) {
  return SHIPPING_METHODS.find((m) => m.id === id)?.label || id;
}

module.exports = { SHIPPING_METHODS, FREE_SHIPPING_THRESHOLD_CENTS, resolveShipping, shippingLabelFor };
