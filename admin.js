const money = (cents) => `$${(cents / 100).toFixed(2)}`;

const loginScreen = document.getElementById('loginScreen');
const dashboard = document.getElementById('dashboard');
const logoutBtn = document.getElementById('logoutBtn');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');

async function checkSession() {
  const res = await fetch('/api/admin/session');
  if (res.ok) {
    showDashboard();
  } else {
    showLogin();
  }
}

function showLogin() {
  loginScreen.hidden = false;
  dashboard.hidden = true;
  logoutBtn.hidden = true;
}
function showDashboard() {
  loginScreen.hidden = true;
  dashboard.hidden = false;
  logoutBtn.hidden = false;
  loadProducts();
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.textContent = '';
  const password = document.getElementById('passwordInput').value;
  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Sign in failed');
    loginForm.reset();
    showDashboard();
  } catch (err) {
    loginError.textContent = err.message;
  }
});

logoutBtn.addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  showLogin();
});

// ---------- Product table ----------

let products = [];

async function loadProducts() {
  const res = await fetch('/api/admin/products');
  if (res.status === 401) return showLogin();
  products = await res.json();
  renderTable();
}

function renderTable() {
  const body = document.getElementById('productTableBody');
  const empty = document.getElementById('productTableEmpty');
  if (products.length === 0) {
    body.innerHTML = '';
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  body.innerHTML = products.map(p => `
    <tr>
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.category)}</td>
      <td>${escapeHtml(p.lot_number)}</td>
      <td class="admin-table-variants">${p.variants.map(v => `${v.mg_label} — ${money(v.price_cents)}`).join('<br>')}</td>
      <td><span class="admin-status ${p.active ? 'active' : 'inactive'}">${p.active ? 'Active' : 'Inactive'}</span></td>
      <td>
        <div class="admin-row-actions">
          <button data-action="edit" data-slug="${p.slug}">Edit</button>
          <button data-action="toggle" data-slug="${p.slug}">${p.active ? 'Deactivate' : 'Activate'}</button>
        </div>
      </td>
    </tr>
  `).join('');

  body.querySelectorAll('[data-action="edit"]').forEach(btn => {
    btn.addEventListener('click', () => openForm(products.find(p => p.slug === btn.dataset.slug)));
  });
  body.querySelectorAll('[data-action="toggle"]').forEach(btn => {
    btn.addEventListener('click', () => toggleActive(products.find(p => p.slug === btn.dataset.slug)));
  });
}

async function toggleActive(product) {
  if (product.active) {
    await fetch(`/api/admin/products/${product.slug}`, { method: 'DELETE' });
  } else {
    await fetch(`/api/admin/products/${product.slug}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...product, active: true }),
    });
  }
  loadProducts();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

// ---------- Product form ----------

const formOverlay = document.getElementById('formOverlay');
const formModal = document.getElementById('formModal');
const formModalClose = document.getElementById('formModalClose');
const productForm = document.getElementById('productForm');
const formTitle = document.getElementById('formTitle');
const formError = document.getElementById('formError');
const variantRowsEl = document.getElementById('variantRows');

let editingSlug = null;

function addVariantRow(mgLabel = '', priceDollars = '') {
  const row = document.createElement('div');
  row.className = 'variant-row';
  row.innerHTML = `
    <input type="text" placeholder="Mg (e.g. 5mg)" class="variant-mg" value="${escapeHtml(mgLabel)}" required>
    <input type="number" step="0.01" min="0.01" placeholder="Price (USD)" class="variant-price" value="${priceDollars}" required>
    <button type="button" class="variant-row-remove" aria-label="Remove variant">&times;</button>
  `;
  row.querySelector('.variant-row-remove').addEventListener('click', () => row.remove());
  variantRowsEl.appendChild(row);
}

document.getElementById('addVariantBtn').addEventListener('click', () => addVariantRow());

document.getElementById('newProductBtn').addEventListener('click', () => openForm(null));

function openForm(product) {
  editingSlug = product ? product.slug : null;
  formTitle.textContent = product ? `Edit ${product.name}` : 'New Product';
  formError.textContent = '';

  document.getElementById('fieldName').value = product?.name || '';
  document.getElementById('fieldCategory').value = product?.category || 'Recovery';
  document.getElementById('fieldLot').value = product?.lot_number || '';
  document.getElementById('fieldCoa').value = product?.coa_url || '';
  document.getElementById('fieldDescription').value = product?.description || '';
  document.getElementById('fieldActive').checked = product ? product.active : true;

  variantRowsEl.innerHTML = '';
  if (product && product.variants.length > 0) {
    product.variants.forEach(v => addVariantRow(v.mg_label, (v.price_cents / 100).toFixed(2)));
  } else {
    addVariantRow();
  }

  formOverlay.classList.add('open');
  formModal.classList.add('open');
  formModal.setAttribute('aria-hidden', 'false');
}

function closeForm() {
  formOverlay.classList.remove('open');
  formModal.classList.remove('open');
  formModal.setAttribute('aria-hidden', 'true');
}
formModalClose.addEventListener('click', closeForm);
formOverlay.addEventListener('click', closeForm);

productForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  formError.textContent = '';

  const variants = Array.from(variantRowsEl.querySelectorAll('.variant-row')).map(row => ({
    mg_label: row.querySelector('.variant-mg').value.trim(),
    price_cents: Math.round(parseFloat(row.querySelector('.variant-price').value) * 100),
  }));

  const payload = {
    name: document.getElementById('fieldName').value.trim(),
    category: document.getElementById('fieldCategory').value,
    lot_number: document.getElementById('fieldLot').value.trim(),
    coa_url: document.getElementById('fieldCoa').value.trim(),
    description: document.getElementById('fieldDescription').value.trim(),
    active: document.getElementById('fieldActive').checked,
    variants,
  };

  const submitBtn = document.getElementById('formSubmitBtn');
  submitBtn.disabled = true;
  try {
    const url = editingSlug ? `/api/admin/products/${editingSlug}` : '/api/admin/products';
    const method = editingSlug ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');
    closeForm();
    loadProducts();
  } catch (err) {
    formError.textContent = err.message;
  } finally {
    submitBtn.disabled = false;
  }
});

checkSession();
