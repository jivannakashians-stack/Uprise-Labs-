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

let cart = loadCart(); // { [slug]: quantity }

function cartCount() {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}
function cartSubtotalCents() {
  return Object.entries(cart).reduce((sum, [slug, qty]) => {
    const product = catalog.find(p => p.slug === slug);
    return sum + (product ? product.price_cents * qty : 0);
  }, 0);
}

function renderCatalog() {
  const grid = document.getElementById('productGrid');
  if (catalog.length === 0) {
    grid.innerHTML = '<p class="catalog-status">No products available right now.</p>';
    return;
  }
  grid.innerHTML = catalog.map((p, i) => `
    <article class="card reveal in-view">
      <div class="card-index">Lot #${p.lot_number}</div>
      <h3>${p.name}</h3>
      <p class="card-tag">Lyophilized Powder · ${p.size_label}</p>
      <p>${p.description}</p>
      <div class="card-footer">
        <span class="card-price">${money(p.price_cents)}</span>
        <button class="add-to-cart" data-slug="${p.slug}">Add to Cart</button>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('.add-to-cart').forEach(btn => {
    btn.addEventListener('click', () => {
      const slug = btn.dataset.slug;
      cart[slug] = (cart[slug] || 0) + 1;
      saveCart(cart);
      renderCart();
      openCart();
    });
  });
}

async function loadCatalog() {
  const status = document.getElementById('catalogStatus');
  try {
    const res = await fetch('/api/products');
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    catalog = await res.json();
    renderCatalog();
  } catch (err) {
    if (status) status.textContent = "Couldn't load the catalog. Is the backend running?";
    console.error('Failed to load catalog:', err);
  }
}

// Cart panel
const cartToggle = document.getElementById('cartToggle');
const cartPanel = document.getElementById('cartPanel');
const cartOverlay = document.getElementById('cartOverlay');
const cartClose = document.getElementById('cartClose');
const cartItemsEl = document.getElementById('cartItems');
const cartCountEl = document.getElementById('cartCount');
const cartSubtotalEl = document.getElementById('cartSubtotal');
const cartCheckoutBtn = document.getElementById('cartCheckout');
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
    return;
  }
  cartCheckoutBtn.disabled = false;

  cartItemsEl.innerHTML = entries.map(([slug, qty]) => {
    const product = catalog.find(p => p.slug === slug);
    if (!product) return '';
    return `
      <div class="cart-item" data-slug="${slug}">
        <span class="cart-item-name">${product.name}</span>
        <span class="cart-item-price">${money(product.price_cents * qty)}</span>
        <span class="cart-item-meta">${product.size_label} · ${money(product.price_cents)} each</span>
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
    const slug = row.dataset.slug;
    row.querySelector('[data-action="inc"]').addEventListener('click', () => {
      cart[slug] = (cart[slug] || 0) + 1;
      saveCart(cart);
      renderCart();
    });
    row.querySelector('[data-action="dec"]').addEventListener('click', () => {
      cart[slug] = Math.max(0, (cart[slug] || 0) - 1);
      if (cart[slug] === 0) delete cart[slug];
      saveCart(cart);
      renderCart();
    });
    row.querySelector('[data-action="remove"]').addEventListener('click', () => {
      delete cart[slug];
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
    const items = Object.entries(cart).map(([slug, quantity]) => ({ slug, quantity }));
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
    cartCheckoutBtn.textContent = 'Checkout';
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
