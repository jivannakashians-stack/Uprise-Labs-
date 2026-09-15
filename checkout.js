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
let catalog = [];
let variantsBySku = {};
let shippingMethods = [];
let freeShippingThresholdCents = 0;
let selectedShippingMethod = null;

function itemsSubtotalCents() {
  return Object.entries(cart).reduce((sum, [sku, qty]) => {
    const v = variantsBySku[sku];
    return sum + (v ? v.price_cents * qty : 0);
  }, 0);
}

function updateSummaryTotals() {
  const subtotal = itemsSubtotalCents();
  document.getElementById('summarySubtotal').textContent = money(subtotal);
  if (selectedShippingMethod) {
    document.getElementById('summaryShipping').textContent =
      selectedShippingMethod.price_cents === 0 ? 'Free' : money(selectedShippingMethod.price_cents);
    document.getElementById('summaryTotal').textContent = money(subtotal + selectedShippingMethod.price_cents);
  } else {
    document.getElementById('summaryShipping').textContent = '—';
    document.getElementById('summaryTotal').textContent = money(subtotal);
  }
}

function cheapestVariant(product) {
  return product.variants.reduce((a, b) => (b.price_cents < a.price_cents ? b : a));
}

const PEPTIDE_CATEGORIES = ['Recovery', 'Growth', 'Longevity'];

function renderAddonRecommendation() {
  const card = document.getElementById('addonCard');
  const cartSkus = Object.keys(cart);
  const hasPeptide = cartSkus.some(sku => {
    const v = variantsBySku[sku];
    return v && PEPTIDE_CATEGORIES.includes(v.product.category);
  });
  if (!hasPeptide) { card.hidden = true; return; }

  const addonProduct = catalog.find(p =>
    !PEPTIDE_CATEGORIES.includes(p.category) &&
    !p.variants.some(v => cartSkus.includes(v.sku))
  );
  if (!addonProduct) { card.hidden = true; return; }

  const variant = cheapestVariant(addonProduct);
  document.getElementById('addonName').textContent = addonProduct.name;
  document.getElementById('addonMeta').textContent = `${variant.mg_label} · ${money(variant.price_cents)}`;
  card.hidden = false;

  document.getElementById('addonAdd').onclick = () => {
    cart[variant.sku] = (cart[variant.sku] || 0) + 1;
    saveCart(cart);
    renderOrderSummary();
  };
}

function renderOrderSummary() {
  const summaryItems = document.getElementById('summaryItems');
  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);

  summaryItems.innerHTML = entries.map(([sku, qty]) => {
    const variant = variantsBySku[sku];
    if (!variant) return '';
    return `
      <div class="summary-item">
        <div class="summary-item-thumb"><img src="images/vial-product.png" alt=""></div>
        <div class="summary-item-body">
          <div class="summary-item-name">${variant.product.name} &times;${qty}</div>
          <div class="summary-item-meta">${variant.mg_label} &middot; ${money(variant.price_cents)} each</div>
        </div>
        <div class="summary-item-price">${money(variant.price_cents * qty)}</div>
      </div>
    `;
  }).join('');

  renderAddonRecommendation();
  renderFreeShippingProgress();
  updateSummaryTotals();
}

function renderFreeShippingProgress() {
  const note = document.getElementById('freeShippingNote');
  const fill = document.getElementById('freeShippingFill');
  if (!note || !freeShippingThresholdCents) return;
  const subtotal = itemsSubtotalCents();
  const pct = Math.min(100, (subtotal / freeShippingThresholdCents) * 100);
  fill.style.width = `${pct}%`;
  if (subtotal >= freeShippingThresholdCents) {
    note.innerHTML = `<strong>&#10003; You've unlocked free standard shipping!</strong>`;
  } else {
    note.textContent = `Add ${money(freeShippingThresholdCents - subtotal)} more for free standard shipping.`;
  }
}

function renderShippingMethods() {
  const container = document.getElementById('shippingMethods');
  const subtotal = itemsSubtotalCents();
  container.innerHTML = shippingMethods.map((m, i) => {
    const free = m.id === 'standard' && subtotal >= freeShippingThresholdCents;
    const priceLabel = free ? 'Free' : money(m.price_cents);
    return `
      <label class="shipping-method">
        <input type="radio" name="shippingMethod" value="${m.id}" ${i === 0 ? 'checked' : ''}>
        <span class="shipping-method-info">
          <strong>${m.label}</strong>
          <span>${m.eta}</span>
        </span>
        <span class="shipping-method-price${free ? ' free' : ''}">${priceLabel}</span>
      </label>
    `;
  }).join('');

  container.querySelectorAll('input[name="shippingMethod"]').forEach(input => {
    input.addEventListener('change', onShippingMethodChange);
  });
  onShippingMethodChange();
}

function onShippingMethodChange() {
  const checked = document.querySelector('input[name="shippingMethod"]:checked');
  if (!checked) return;
  const method = shippingMethods.find(m => m.id === checked.value);
  const subtotal = itemsSubtotalCents();
  const free = method.id === 'standard' && subtotal >= freeShippingThresholdCents;
  selectedShippingMethod = { id: method.id, label: method.label, price_cents: free ? 0 : method.price_cents };
  updateSummaryTotals();
}

async function loadCheckoutData() {
  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
  if (entries.length === 0) {
    document.getElementById('summaryItems').innerHTML = '<p class="step-error">Your cart is empty. <a href="/#shop">Go shop</a> first.</p>';
    document.getElementById('step1Continue').disabled = true;
    return;
  }

  try {
    const [productsRes, shippingRes] = await Promise.all([
      fetch('/api/products'),
      fetch('/api/checkout/shipping-methods'),
    ]);
    if (!productsRes.ok) throw new Error(`Products request failed: ${productsRes.status}`);
    if (!shippingRes.ok) throw new Error(`Shipping methods request failed: ${shippingRes.status}`);

    catalog = await productsRes.json();
    catalog.forEach(product => {
      product.variants.forEach(v => { variantsBySku[v.sku] = { ...v, product }; });
    });

    const shippingData = await shippingRes.json();
    shippingMethods = shippingData.methods;
    freeShippingThresholdCents = shippingData.freeShippingThresholdCents;

    renderOrderSummary();
    renderShippingMethods();
  } catch (err) {
    document.getElementById('summaryItems').innerHTML = '<p class="step-error">Couldn\'t load checkout details. Please go back and try again.</p>';
    document.getElementById('step1Continue').disabled = true;
    console.error('Failed to load checkout data:', err);
  }
}

if (new URLSearchParams(window.location.search).get('checkout') === 'cancelled') {
  document.getElementById('cancelledNote').hidden = false;
}

// ---------- Step flow ----------

function setStepState(stepEl, state) {
  stepEl.classList.remove('is-active', 'is-complete', 'is-locked');
  stepEl.classList.add(state);
}

function completeStep1() {
  const shipping = collectShipping();
  document.getElementById('step1SummaryAddress').textContent =
    `${shipping.address1}${shipping.address2 ? ', ' + shipping.address2 : ''}, ${shipping.city}, ${shipping.state} ${shipping.postalCode}`;
  document.getElementById('step1SummaryContact').textContent =
    `${shipping.firstName} ${shipping.lastName} · ${document.getElementById('fieldEmail').value}`;

  document.getElementById('step1Body').hidden = true;
  document.getElementById('step1Summary').hidden = false;
  setStepState(document.getElementById('step1'), 'is-complete');

  const step2 = document.getElementById('step2');
  setStepState(step2, 'is-active');
  document.getElementById('step2Body').hidden = false;
  document.getElementById('step2Summary').hidden = true;
}

function collectShipping() {
  return {
    firstName: document.getElementById('fieldFirstName').value.trim(),
    lastName: document.getElementById('fieldLastName').value.trim(),
    phone: document.getElementById('fieldPhone').value.trim(),
    address1: document.getElementById('fieldAddress1').value.trim(),
    address2: document.getElementById('fieldAddress2').value.trim(),
    city: document.getElementById('fieldCity').value.trim(),
    state: document.getElementById('fieldState').value.trim(),
    postalCode: document.getElementById('fieldPostalCode').value.trim(),
    country: 'US', // shipping is US-only for now (Zelle also only works within the US)
  };
}

document.getElementById('step1Continue').addEventListener('click', () => {
  const errorEl = document.getElementById('step1Error');
  errorEl.textContent = '';
  const requiredIds = ['fieldEmail', 'fieldFirstName', 'fieldLastName', 'fieldAddress1', 'fieldCity', 'fieldState', 'fieldPostalCode'];
  for (const id of requiredIds) {
    const input = document.getElementById(id);
    if (!input.value.trim() || !input.checkValidity()) {
      errorEl.textContent = 'Please fill in all required fields with valid values.';
      input.focus();
      return;
    }
  }
  completeStep1();
});

document.querySelectorAll('[data-edit]').forEach(btn => {
  btn.addEventListener('click', () => {
    const step = btn.dataset.edit;
    if (step === '1') {
      document.getElementById('step1Body').hidden = false;
      document.getElementById('step1Summary').hidden = true;
      setStepState(document.getElementById('step1'), 'is-active');
      // Editing address re-locks later steps until confirmed again.
      setStepState(document.getElementById('step2'), 'is-locked');
      document.getElementById('step2Body').hidden = true;
      document.getElementById('step2Summary').hidden = true;
      setStepState(document.getElementById('step3'), 'is-locked');
      document.getElementById('step3Body').hidden = true;
    } else if (step === '2') {
      document.getElementById('step2Body').hidden = false;
      document.getElementById('step2Summary').hidden = true;
      setStepState(document.getElementById('step2'), 'is-active');
      setStepState(document.getElementById('step3'), 'is-locked');
      document.getElementById('step3Body').hidden = true;
    }
  });
});

document.getElementById('step2Continue').addEventListener('click', () => {
  const checked = document.querySelector('input[name="shippingMethod"]:checked');
  const errorEl = document.getElementById('step2Error');
  if (!checked) {
    errorEl.textContent = 'Please select a delivery method.';
    return;
  }
  errorEl.textContent = '';

  document.getElementById('step2SummaryMethod').textContent =
    `${selectedShippingMethod.label} — ${selectedShippingMethod.price_cents === 0 ? 'Free' : money(selectedShippingMethod.price_cents)}`;
  document.getElementById('step2Body').hidden = true;
  document.getElementById('step2Summary').hidden = false;
  setStepState(document.getElementById('step2'), 'is-complete');

  const step3 = document.getElementById('step3');
  setStepState(step3, 'is-active');
  document.getElementById('step3Body').hidden = false;
});

// ---------- Final submit ----------

const checkoutSubmit = document.getElementById('checkoutSubmit');
const checkoutError = document.getElementById('checkoutError');

checkoutSubmit.addEventListener('click', async () => {
  checkoutError.textContent = '';
  const items = Object.entries(cart).filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
  if (items.length === 0) return;

  const email = document.getElementById('fieldEmail').value;
  const shipping = collectShipping();
  const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
  const shippingMethodId = selectedShippingMethod ? selectedShippingMethod.id : 'standard';

  checkoutSubmit.disabled = true;
  checkoutSubmit.textContent = paymentMethod === 'card' ? 'Redirecting…' : 'Placing order…';

  try {
    const endpoint = paymentMethod === 'card' ? '/api/checkout/session' : '/api/checkout/zelle';
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, email, shipping, shippingMethodId }),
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
      document.querySelector('.checkout-form-col').hidden = true;
      document.querySelector('.checkout-summary-col').hidden = true;
      document.getElementById('zelleConfirmation').hidden = false;
    }
  } catch (err) {
    checkoutError.textContent = err.message || 'Something went wrong. Please try again.';
    checkoutSubmit.disabled = false;
    checkoutSubmit.textContent = 'Secure Checkout';
  }
});

loadCheckoutData();
