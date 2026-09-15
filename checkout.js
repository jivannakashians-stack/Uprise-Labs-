const money = (cents) => `$${(cents / 100).toFixed(2)}`;
const CART_KEY = 'uprise_cart';

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || {};
  } catch {
    return {};
  }
}
function saveCart(cart) {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // localStorage unavailable — nothing to persist to, checkout still works this session.
  }
}

let cart = loadCart();
let variantsBySku = {};

async function loadOrderSummary() {
  const summaryItems = document.getElementById('summaryItems');
  const summaryTotal = document.getElementById('summaryTotal');
  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);

  if (entries.length === 0) {
    summaryItems.innerHTML = '<p class="checkout-error">Your cart is empty. <a href="/#shop">Go shop</a> first.</p>';
    document.getElementById('checkoutSubmit').disabled = true;
    return;
  }

  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const catalog = await res.json();
    catalog.forEach(product => {
      product.variants.forEach(v => { variantsBySku[v.sku] = { ...v, product }; });
    });
  } catch (err) {
    summaryItems.innerHTML = '<p class="checkout-error">Couldn\'t load order details. Please go back and try again.</p>';
    document.getElementById('checkoutSubmit').disabled = true;
    console.error('Failed to load catalog for checkout summary:', err);
    return;
  }

  let totalCents = 0;
  summaryItems.innerHTML = entries.map(([sku, qty]) => {
    const variant = variantsBySku[sku];
    if (!variant) return '';
    totalCents += variant.price_cents * qty;
    return `
      <div class="summary-item">
        <div>
          <div class="summary-item-name">${variant.product.name} &times;${qty}</div>
          <div class="summary-item-meta">${variant.mg_label} &middot; ${money(variant.price_cents)} each</div>
        </div>
        <div class="summary-item-price">${money(variant.price_cents * qty)}</div>
      </div>
    `;
  }).join('');
  summaryTotal.textContent = money(totalCents);
}

if (new URLSearchParams(window.location.search).get('checkout') === 'cancelled') {
  document.getElementById('cancelledNote').hidden = false;
}

const checkoutForm = document.getElementById('checkoutForm');
const checkoutSubmit = document.getElementById('checkoutSubmit');
const checkoutError = document.getElementById('checkoutError');

function collectShipping() {
  return {
    firstName: document.getElementById('fieldFirstName').value,
    lastName: document.getElementById('fieldLastName').value,
    phone: document.getElementById('fieldPhone').value,
    address1: document.getElementById('fieldAddress1').value,
    address2: document.getElementById('fieldAddress2').value,
    city: document.getElementById('fieldCity').value,
    state: document.getElementById('fieldState').value,
    postalCode: document.getElementById('fieldPostalCode').value,
    country: document.getElementById('fieldCountry').value,
  };
}

checkoutForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  checkoutError.textContent = '';

  const items = Object.entries(cart).filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
  if (items.length === 0) return;

  const email = document.getElementById('fieldEmail').value;
  const shipping = collectShipping();
  const paymentMethod = checkoutForm.querySelector('input[name="paymentMethod"]:checked').value;

  checkoutSubmit.disabled = true;
  checkoutSubmit.textContent = paymentMethod === 'card' ? 'Redirecting…' : 'Placing order…';

  try {
    const endpoint = paymentMethod === 'card' ? '/api/checkout/session' : '/api/checkout/zelle';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, email, shipping }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Checkout failed');

    if (paymentMethod === 'card') {
      window.location.href = data.url;
    } else {
      document.getElementById('zelleRecipient').textContent = data.zelleRecipient;
      document.getElementById('zelleRecipientName').textContent = data.zelleRecipientName;
      document.getElementById('zelleAmount').textContent = money(data.totalCents);
      document.getElementById('zelleReference').textContent = data.reference;

      cart = {};
      saveCart(cart);
      checkoutForm.hidden = true;
      document.querySelector('.checkout-summary-col').hidden = true;
      document.getElementById('zelleConfirmation').hidden = false;
    }
  } catch (err) {
    checkoutError.textContent = err.message || 'Something went wrong. Please try again.';
    checkoutSubmit.disabled = false;
    checkoutSubmit.textContent = 'Continue';
  }
});

loadOrderSummary();
