// Year in footer
document.getElementById('year').textContent = new Date().getFullYear();

// Mobile nav toggle
const navToggle = document.getElementById('navToggle');
const navMobile = document.getElementById('navMobile');

navToggle.addEventListener('click', () => {
  const isOpen = navMobile.classList.toggle('open');
  navToggle.classList.toggle('open', isOpen);
  navToggle.setAttribute('aria-expanded', String(isOpen));
});

navMobile.querySelectorAll('a').forEach(link => {
  link.addEventListener('click', () => {
    navMobile.classList.remove('open');
    navToggle.classList.remove('open');
    navToggle.setAttribute('aria-expanded', 'false');
  });
});

// Scroll reveal
function observeReveal(els) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -10% 0px' });
  els.forEach(el => observer.observe(el));
}
observeReveal(document.querySelectorAll('.work-item'));

// Contact form (front-end only, no backend wired up)
const contactForm = document.getElementById('contactForm');
const formNote = document.getElementById('formNote');

contactForm.addEventListener('submit', (e) => {
  e.preventDefault();
  formNote.textContent = "Thanks — we'll be in touch shortly.";
  contactForm.reset();
});

// ---------- Catalog + Cart ----------

const money = (cents) => `$${(cents / 100).toFixed(2)}`;
const CART_KEY = 'uprise_cart';

let catalog = [];
let variantsBySku = {}; // sku -> { ...variant, product }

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
    // localStorage unavailable (private window, blocked storage) — cart just won't persist.
  }
}

let cart = loadCart(); // { [sku]: quantity }

function cartCount() {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}
function cartSubtotalCents() {
  return Object.entries(cart).reduce((sum, [sku, qty]) => {
    const variant = variantsBySku[sku];
    return sum + (variant ? variant.price_cents * qty : 0);
  }, 0);
}
function priceRange(product) {
  const prices = product.variants.map(v => v.price_cents);
  const min = Math.min(...prices), max = Math.max(...prices);
  return min === max ? money(min) : `${money(min)} – ${money(max)}`;
}
function cheapestVariant(product) {
  return product.variants.reduce((a, b) => (b.price_cents < a.price_cents ? b : a));
}

const catalogState = { search: '', category: 'All', sort: 'featured' };

function getVisibleCatalog() {
  const term = catalogState.search.trim().toLowerCase();
  let list = catalog.filter(p => {
    const matchesCategory = catalogState.category === 'All' || p.category === catalogState.category;
    const matchesSearch = !term || p.name.toLowerCase().includes(term) || p.description.toLowerCase().includes(term);
    return matchesCategory && matchesSearch;
  });

  if (catalogState.sort === 'price-asc') {
    list = [...list].sort((a, b) => cheapestVariant(a).price_cents - cheapestVariant(b).price_cents);
  } else if (catalogState.sort === 'price-desc') {
    list = [...list].sort((a, b) => cheapestVariant(b).price_cents - cheapestVariant(a).price_cents);
  } else if (catalogState.sort === 'name') {
    list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  }
  return list;
}

const CART_ICON_SVG = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 3h2l1.6 9.6a1.6 1.6 0 0 0 1.6 1.4h6.4a1.6 1.6 0 0 0 1.6-1.3L17 6.5H5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8" cy="17" r="1.1" fill="currentColor"/><circle cx="14" cy="17" r="1.1" fill="currentColor"/></svg>`;

function renderCategoryList() {
  const list = document.getElementById('categoryList');
  const categories = ['All', ...new Set(catalog.map(p => p.category))];
  list.innerHTML = categories.map(cat => {
    const count = cat === 'All' ? catalog.length : catalog.filter(p => p.category === cat).length;
    return `<li><button type="button" class="${cat === catalogState.category ? 'active' : ''}" data-category="${cat}">${cat} <span class="cat-count">${count}</span></button></li>`;
  }).join('');

  list.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      catalogState.category = btn.dataset.category;
      renderCatalog();
    });
  });
}

function renderCatalog() {
  const grid = document.getElementById('productGrid');
  const countEl = document.getElementById('catalogCount');

  if (catalog.length === 0) {
    grid.innerHTML = '<p class="catalog-status">No products available right now.</p>';
    if (countEl) countEl.textContent = '';
    return;
  }

  variantsBySku = {};
  catalog.forEach(product => {
    product.variants.forEach(v => { variantsBySku[v.sku] = { ...v, product }; });
  });

  renderCategoryList();

  const visible = getVisibleCatalog();
  if (countEl) countEl.textContent = `${visible.length} product${visible.length === 1 ? '' : 's'}`;

  if (visible.length === 0) {
    grid.innerHTML = '<p class="catalog-status">No products match your search.</p>';
    return;
  }

  grid.innerHTML = visible.map(p => `
    <article class="card reveal in-view" data-slug="${p.slug}">
      <div class="card-thumb"><img class="vial-photo" src="images/vial-product.png" alt="${p.name} research peptide vial"></div>
      <div class="card-body">
        <div class="card-badges">
          ${p.coa_url ? '<span class="card-badge coa"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>COA Verified</span>' : ''}
          <span class="card-badge">Ships 24h</span>
        </div>
        <div class="card-index">Lot #${p.lot_number}</div>
        <h3>${p.name}</h3>
        <p class="card-tag">Lyophilized Powder · ${p.category}</p>
        <p>${p.description}</p>
        <div class="card-stock"><span class="card-stock-dot"></span> In Stock</div>
      </div>
      <div class="card-footer">
        <span class="card-price-range">${priceRange(p)}</span>
        <button class="add-to-cart" data-slug="${p.slug}">${CART_ICON_SVG} Add to Cart</button>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.card').forEach(card => {
    card.addEventListener('click', () => openProductModal(card.dataset.slug));
  });
  grid.querySelectorAll('.add-to-cart').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const product = catalog.find(p => p.slug === btn.dataset.slug);
      const variant = cheapestVariant(product);
      cart[variant.sku] = (cart[variant.sku] || 0) + 1;
      saveCart(cart);
      renderCart();
      openCart();
    });
  });
}

document.getElementById('catalogSearch').addEventListener('input', (e) => {
  catalogState.search = e.target.value;
  renderCatalog();
});
document.getElementById('catalogSort').addEventListener('change', (e) => {
  catalogState.sort = e.target.value;
  renderCatalog();
});
document.getElementById('catalogClear').addEventListener('click', () => {
  catalogState.search = '';
  catalogState.category = 'All';
  catalogState.sort = 'featured';
  document.getElementById('catalogSearch').value = '';
  document.getElementById('catalogSort').value = 'featured';
  renderCatalog();
});

async function loadCatalog() {
  const status = document.getElementById('catalogStatus');
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    catalog = await res.json();
    renderCatalog();
    renderCart();
  } catch (err) {
    if (status) status.textContent = "Couldn't load the catalog. Is the backend running?";
    console.error('Failed to load catalog:', err);
  }
}

// ---------- Product modal ----------

const productOverlay = document.getElementById('productOverlay');
const productModal = document.getElementById('productModal');
const productModalClose = document.getElementById('productModalClose');
const productModalImage = document.getElementById('productModalImage');
const productModalCategory = document.getElementById('productModalCategory');
const productModalName = document.getElementById('productModalName');
const productModalLot = document.getElementById('productModalLot');
const productModalDesc = document.getElementById('productModalDesc');
const variantOptionsEl = document.getElementById('variantOptions');
const modalQtyValue = document.getElementById('modalQtyValue');
const modalQtyDec = document.getElementById('modalQtyDec');
const modalQtyInc = document.getElementById('modalQtyInc');
const productModalPrice = document.getElementById('productModalPrice');
const productModalAdd = document.getElementById('productModalAdd');

let activeProduct = null;
let activeVariant = null;
let activeQty = 1;

function openProductModal(slug) {
  const product = catalog.find(p => p.slug === slug);
  if (!product) return;
  activeProduct = product;
  activeVariant = product.variants[0];
  activeQty = 1;

  productModalImage.innerHTML = `<img class="vial-photo" src="images/vial-product.png" alt="${product.name} research peptide vial">`;
  productModalCategory.textContent = product.category;
  productModalName.textContent = product.name;
  productModalLot.textContent = `Lot #${product.lot_number} · Lyophilized Powder`;
  productModalDesc.textContent = product.description;

  variantOptionsEl.innerHTML = product.variants.map(v => `
    <button type="button" class="variant-pill${v.sku === activeVariant.sku ? ' selected' : ''}" data-sku="${v.sku}">${v.mg_label}</button>
  `).join('');
  variantOptionsEl.querySelectorAll('.variant-pill').forEach(btn => {
    btn.addEventListener('click', () => {
      activeVariant = product.variants.find(v => v.sku === btn.dataset.sku);
      variantOptionsEl.querySelectorAll('.variant-pill').forEach(b => b.classList.toggle('selected', b === btn));
      updateModalPrice();
    });
  });

  updateModalQty();
  updateModalPrice();

  productOverlay.classList.add('open');
  productModal.classList.add('open');
  productModal.setAttribute('aria-hidden', 'false');
}
function closeProductModal() {
  productOverlay.classList.remove('open');
  productModal.classList.remove('open');
  productModal.setAttribute('aria-hidden', 'true');
}
function updateModalQty() {
  modalQtyValue.textContent = String(activeQty);
}
function updateModalPrice() {
  productModalPrice.textContent = money(activeVariant.price_cents * activeQty);
}
modalQtyInc.addEventListener('click', () => { activeQty += 1; updateModalQty(); updateModalPrice(); });
modalQtyDec.addEventListener('click', () => { activeQty = Math.max(1, activeQty - 1); updateModalQty(); updateModalPrice(); });

productModalAdd.addEventListener('click', () => {
  cart[activeVariant.sku] = (cart[activeVariant.sku] || 0) + activeQty;
  saveCart(cart);
  renderCart();
  closeProductModal();
  openCart();
});

productModalClose.addEventListener('click', closeProductModal);
productOverlay.addEventListener('click', closeProductModal);

// Cart panel
const cartToggle = document.getElementById('cartToggle');
const cartPanel = document.getElementById('cartPanel');
const cartOverlay = document.getElementById('cartOverlay');
const cartClose = document.getElementById('cartClose');
const cartItemsEl = document.getElementById('cartItems');
const cartCountEl = document.getElementById('cartCount');
const cartSubtotalEl = document.getElementById('cartSubtotal');
const cartCheckoutBtn = document.getElementById('cartCheckout');
const cartCheckoutZelleBtn = document.getElementById('cartCheckoutZelle');
const cartErrorEl = document.getElementById('cartError');

function openCart() {
  cartPanel.classList.add('open');
  cartOverlay.classList.add('open');
  cartPanel.setAttribute('aria-hidden', 'false');
}
function closeCart() {
  cartPanel.classList.remove('open');
  cartOverlay.classList.remove('open');
  cartPanel.setAttribute('aria-hidden', 'true');
}
cartToggle.addEventListener('click', () => {
  cartPanel.classList.contains('open') ? closeCart() : openCart();
});
cartClose.addEventListener('click', closeCart);
cartOverlay.addEventListener('click', closeCart);

function renderCart() {
  cartCountEl.textContent = String(cartCount());
  cartSubtotalEl.textContent = money(cartSubtotalCents());

  const entries = Object.entries(cart).filter(([, qty]) => qty > 0);
  if (entries.length === 0) {
    cartItemsEl.innerHTML = '<p class="cart-empty">Your cart is empty.</p>';
    cartCheckoutBtn.disabled = true;
    cartCheckoutZelleBtn.disabled = true;
    return;
  }
  cartCheckoutBtn.disabled = false;
  cartCheckoutZelleBtn.disabled = false;

  cartItemsEl.innerHTML = entries.map(([sku, qty]) => {
    const variant = variantsBySku[sku];
    if (!variant) return '';
    return `
      <div class="cart-item" data-sku="${sku}">
        <span class="cart-item-name">${variant.product.name}</span>
        <span class="cart-item-price">${money(variant.price_cents * qty)}</span>
        <span class="cart-item-meta">${variant.mg_label} · ${money(variant.price_cents)} each</span>
        <div class="cart-item-controls">
          <button class="cart-qty-btn" data-action="dec" aria-label="Decrease quantity">&minus;</button>
          <span class="cart-qty-value">${qty}</span>
          <button class="cart-qty-btn" data-action="inc" aria-label="Increase quantity">+</button>
          <button class="cart-remove" data-action="remove">Remove</button>
        </div>
      </div>
    `;
  }).join('');

  cartItemsEl.querySelectorAll('.cart-item').forEach(row => {
    const sku = row.dataset.sku;
    row.querySelector('[data-action="inc"]').addEventListener('click', () => {
      cart[sku] = (cart[sku] || 0) + 1;
      saveCart(cart);
      renderCart();
    });
    row.querySelector('[data-action="dec"]').addEventListener('click', () => {
      cart[sku] = Math.max(0, (cart[sku] || 0) - 1);
      if (cart[sku] === 0) delete cart[sku];
      saveCart(cart);
      renderCart();
    });
    row.querySelector('[data-action="remove"]').addEventListener('click', () => {
      delete cart[sku];
      saveCart(cart);
      renderCart();
    });
  });
}

cartCheckoutBtn.addEventListener('click', async () => {
  cartErrorEl.textContent = '';
  cartCheckoutBtn.disabled = true;
  cartCheckoutBtn.textContent = 'Redirecting…';
  try {
    const items = Object.entries(cart).map(([sku, quantity]) => ({ sku, quantity }));
    const res = await fetch('/api/checkout/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Checkout failed');
    window.location.href = data.url;
  } catch (err) {
    cartErrorEl.textContent = err.message || 'Something went wrong starting checkout.';
    cartCheckoutBtn.disabled = false;
    cartCheckoutBtn.textContent = 'Pay with Card';
  }
});

// ---------- Zelle (manual payment) ----------

const zelleOverlay = document.getElementById('zelleOverlay');
const zelleModal = document.getElementById('zelleModal');
const zelleModalClose = document.getElementById('zelleModalClose');
const zelleDoneBtn = document.getElementById('zelleDone');

function openZelleModal() {
  zelleOverlay.classList.add('open');
  zelleModal.classList.add('open');
  zelleModal.setAttribute('aria-hidden', 'false');
}
function closeZelleModal() {
  zelleOverlay.classList.remove('open');
  zelleModal.classList.remove('open');
  zelleModal.setAttribute('aria-hidden', 'true');
}
zelleModalClose.addEventListener('click', closeZelleModal);
zelleOverlay.addEventListener('click', closeZelleModal);
zelleDoneBtn.addEventListener('click', closeZelleModal);

cartCheckoutZelleBtn.addEventListener('click', async () => {
  cartErrorEl.textContent = '';
  cartCheckoutZelleBtn.disabled = true;
  cartCheckoutZelleBtn.textContent = 'Placing order…';
  try {
    const items = Object.entries(cart).map(([sku, quantity]) => ({ sku, quantity }));
    const res = await fetch('/api/checkout/zelle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not place order');

    document.getElementById('zelleRecipient').textContent = data.zelleRecipient;
    document.getElementById('zelleRecipientName').textContent = data.zelleRecipientName;
    document.getElementById('zelleAmount').textContent = money(data.totalCents);
    document.getElementById('zelleReference').textContent = data.reference;

    cart = {};
    saveCart(cart);
    renderCart();
    closeCart();
    openZelleModal();
  } catch (err) {
    cartErrorEl.textContent = err.message || 'Something went wrong placing the order.';
  } finally {
    cartCheckoutZelleBtn.disabled = false;
    cartCheckoutZelleBtn.textContent = 'Pay with Zelle';
  }
});

// If we're back from a Stripe redirect, clear the cart and drop the query param.
const checkoutParam = new URLSearchParams(window.location.search).get('checkout');
if (checkoutParam === 'success') {
  cart = {};
  saveCart(cart);
  window.history.replaceState({}, '', window.location.pathname);
}

loadCatalog();
renderCart();
