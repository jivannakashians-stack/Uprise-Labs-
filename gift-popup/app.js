// UPRISE Labs — static site app: nav, researcher gate, email capture, hero
// scrub, catalog, cart, checkout email-form, FAQ, contact, affiliate signup.
(function () {
  "use strict";

  var CART_KEY = "uprise_cart_v1";
  var PROMO_KEY = "uprise_promo_v1";
  var cart = readCart();
  var appliedPromo = readPromo();

  function readPromo() {
    var code = "";
    try { code = localStorage.getItem(PROMO_KEY) || ""; } catch (e) {}
    return /^[A-Z0-9_-]{2,32}$/.test(code) ? code : "";
  }
  function savePromo(code) {
    appliedPromo = code;
    try { if (code) localStorage.setItem(PROMO_KEY, code); else localStorage.removeItem(PROMO_KEY); } catch (e) {}
    updateCartUI();
  }

  /* ---------- helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  // All amounts are dollars.
  function money(dollars) {
    return "$" + (Number(dollars) || 0).toFixed(2);
  }
  function readCart() {
    var lines;
    try { lines = JSON.parse(localStorage.getItem(CART_KEY)) || []; }
    catch (e) { return []; }
    // Re-price saved lines from the current catalog so old carts pick up price changes.
    var RENAMED = { "up-rt3": "glp-3r", "tirzepatide": "glp-2t" }; // 2026-12-05: keep carts saved before the rename
    return lines.filter(function (l) {
      if (RENAMED[l.product]) l.product = RENAMED[l.product];
      var p = UPRISE_PRODUCTS.find(function (x) { return x.id === l.product; });
      var opt = p && p.options.find(function (o) { return o.label === l.option; });
      if (opt) l.price = opt.price;
      return !!opt;
    });
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
    updateCartUI();
  }
  function esc(s) {
    var d = document.createElement("div");
    d.textContent = s == null ? "" : String(s);
    return d.innerHTML;
  }

  /* ---------- mobile nav ---------- */
  var navToggle = $(".ul-nav__toggle");
  if (navToggle) {
    navToggle.addEventListener("click", function () {
      var open = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", open ? "false" : "true");
      var menu = $("#ul-nav-menu");
      if (menu) menu.style.display = open ? "none" : "flex";
    });
  }

  /* ---------- researcher gate (mirrors live site) ---------- */
  var gate = $(".ul-gate"), afterGate = null;
  function gateDismissed() { try { return localStorage.getItem("uprise_gate_v1") === "ok"; } catch (e) { return false; } }
  if (gate && !gateDismissed()) {
    var ageBox = $("#gate-age"), researchBox = $("#gate-research"), gateEnter = $("#gate-enter");
    function gateReady() { return ageBox.checked && researchBox.checked; }
    function updateGate() { if (gateEnter) gateEnter.disabled = !gateReady(); }
    if (ageBox) ageBox.addEventListener("change", updateGate);
    if (researchBox) researchBox.addEventListener("change", updateGate);
    if (gateEnter) gateEnter.addEventListener("click", function () {
      if (!gateReady()) return;
      try { localStorage.setItem("uprise_gate_v1", "ok"); } catch (e) {}
      gate.style.display = "none";
      maybeOpenCapture();
      if (afterGate) afterGate();
    });
  } else if (gate) {
    gate.style.display = "none";
  }

  /* ---------- welcome offer email capture ---------- */
  var capture = $(".ul-capture");
  // Visitors from an affiliate's link already have that code, so they don't get this competing offer.
  function captureSeen() {
    try { return localStorage.getItem("uprise_capture_seen_v1") === "ok" || /[?&]ref=/.test(location.search) || !!localStorage.getItem("uprise_ref_v1"); } catch (e) { return false; }
  }
  function maybeOpenCapture() {
    if (capture && !captureSeen()) capture.style.display = "flex";
  }
  if (capture) {
    if (captureSeen()) { capture.style.display = "none"; }
    else {
      // Only pop on the homepage after the gate is passed.
      var hasGate = !!gate;
      if (!hasGate || gateDismissed()) maybeOpenCapture();
    }
    var captureForm = $("#capture-form");
    if (captureForm) {
      captureForm.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var email = ($("#capture-email") || {}).value || "";
        var status = $("#capture-status");
        var btn = $("#capture-submit");
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
          if (status) status.textContent = "Enter a valid email address.";
          return;
        }
        btn.disabled = true;
        postForm("api/handle.php", { action: "subscribe", email: email }, function (res) {
          btn.disabled = false;
          try { localStorage.setItem("uprise_capture_seen_v1", "ok"); } catch (e) {}
          if (capture) {
            $(".ul-capture__form").style.display = "none";
            $(".ul-capture__done").style.display = "block";
            var code = $("#capture-code");
            if (code) code.textContent = UPRISE_PROMO;
          }
        }, function (err) {
          btn.disabled = false;
          if (status) status.textContent = err || "Signup failed. Try again.";
        });
      });
    }
    var captureClose = $(".ul-capture__close");
    if (captureClose) captureClose.addEventListener("click", function () {
      try { localStorage.setItem("uprise_capture_seen_v1", "ok"); } catch (e) {}
      capture.style.display = "none";
    });
  }

  /* ---------- hero: cursor parallax + glow (desktop mouse only) and floating particles ---------- */
  // The CSS handles lighting, sweep, vial hover and the phone float; without this
  // script the hero is simply the static artwork.
  function initHero() {
    var hero = $("#hero");
    var art = $("#rise-art");
    var canvas = $("#rise-particles");
    if (!hero || !art || !canvas || !canvas.getContext) return;
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var mouseDesktop = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 801px)");

    var pending = null;
    function setVars(x, y) {
      var s = art.style;
      s.setProperty("--mx", (x * 100).toFixed(2) + "%");
      s.setProperty("--my", (y * 100).toFixed(2) + "%");
      s.setProperty("--ry", ((x - 0.5) * 2.1).toFixed(3) + "deg");
      s.setProperty("--rx", ((0.5 - y) * 1.35).toFixed(3) + "deg");
      s.setProperty("--tx", ((x - 0.5) * 8).toFixed(2) + "px");
      s.setProperty("--ty", ((y - 0.5) * 4).toFixed(2) + "px");
    }
    function applyPointer() {
      var e = pending;
      pending = null;
      var r = art.getBoundingClientRect();
      setVars(Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1),
              Math.min(Math.max((e.clientY - r.top) / r.height, 0), 1));
    }
    function resetPointer() {
      ["--mx", "--my", "--rx", "--ry", "--tx", "--ty"].forEach(function (k) { art.style.removeProperty(k); });
    }
    hero.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || reduce.matches || !mouseDesktop.matches) return;
      if (!pending) requestAnimationFrame(applyPointer);
      pending = e;
    });
    hero.addEventListener("pointerleave", resetPointer);

    var ctx = canvas.getContext("2d");
    var particles = [];
    var w = 0, h = 0, running = false, onScreen = true;
    function size() {
      var r = art.getBoundingClientRect();
      if (Math.round(r.width) === Math.round(w) && Math.round(r.height) === Math.round(h)) return;
      w = r.width;
      h = r.height;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var phone = window.innerWidth <= 800;
      var count = phone ? Math.max(12, Math.min(24, Math.round(w / 35)))
                        : Math.max(16, Math.min(34, Math.round(w / 45)));
      particles = [];
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * w, y: Math.random() * h,
          r: Math.random() * 0.95 + 0.22, a: Math.random() * 0.18 + 0.04,
          vx: (Math.random() - 0.5) * 0.045, vy: -(Math.random() * 0.055 + 0.014)
        });
      }
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -4) p.y = h + 4;
        if (p.x < -4) p.x = w + 4;
        if (p.x > w + 4) p.x = -4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255," + p.a + ")";
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    // Only animate while the hero is on screen, the tab is visible and motion is allowed.
    function update() {
      var go = onScreen && !document.hidden && !reduce.matches;
      if (go && !running) { running = true; requestAnimationFrame(frame); }
      else if (!go) { running = false; if (reduce.matches) ctx.clearRect(0, 0, w, h); }
      if (reduce.matches || !mouseDesktop.matches) resetPointer();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; update(); }).observe(art);
    }
    document.addEventListener("visibilitychange", update);
    [reduce, mouseDesktop].forEach(function (mq) {
      if (mq.addEventListener) mq.addEventListener("change", update);
    });
    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(size, 150);
    });
    size();
    update();
  }

  /* ---------- FAQ accordion ---------- */
  $all(".ul-faq__question").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var item = btn.closest(".ul-faq__item");
      var answer = $(".ul-faq__answer", item);
      var isOpen = btn.getAttribute("aria-expanded") === "true";
      $all(".ul-faq__question").forEach(function (other) {
        other.setAttribute("aria-expanded", "false");
        var a = $(".ul-faq__answer", other.closest(".ul-faq__item"));
        if (a) a.style.display = "none";
      });
      btn.setAttribute("aria-expanded", isOpen ? "false" : "true");
      if (answer) answer.style.display = isOpen ? "none" : "block";
    });
  });

  /* ---------- cart ---------- */
  // Pricing mirrors api/lib.php (the server recalculates every order).
  function round2(v) { return Math.round((v + 1e-9) * 100) / 100; }
  function bundleRate(qty) {
    var r = 0;
    BUNDLE_TIERS.forEach(function (t) { if (qty >= t.qty) r = t.rate; });
    return r;
  }
  function linePrice(l) {
    var gross = round2(l.price * l.qty);
    var rate = l.sub ? SUB_RATE : bundleRate(l.qty);
    return { gross: gross, net: round2(gross * (1 - rate)), rate: rate };
  }
  function lineKey(l) { return l.product + "|" + l.option + "|" + (l.sub ? "sub" : "one"); }
  function pctLabel(rate) { return (Math.round(rate * 1000) / 10) + "%"; }
  function cartCount() { return cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  // Line totals after bundle / subscription discounts (before the promo code).
  function cartSubtotal() { return round2(cart.reduce(function (s, l) { return s + linePrice(l).net; }, 0)); }
  function oneTimeSubtotal() { return round2(cart.reduce(function (s, l) { return s + (l.sub ? 0 : linePrice(l).net); }, 0)); }
  function updateCartUI() {
    $all(".ul-cart-button__count").forEach(function (el) { el.textContent = cartCount(); });
    $all(".ul-cart-button").forEach(function (el) {
      el.setAttribute("aria-label", "Open cart, " + cartCount() + (cartCount() === 1 ? " item" : " items"));
    });
    renderCartDrawer();
    renderCheckoutSummary();
  }
  /* ---------- stock: shown to shoppers and used to cap the cart (the server enforces it) ---------- */
  var STOCK = null;          // "product|size" -> units, once loaded
  var stockListeners = [];
  var LOW_STOCK = 5;         // show "Only N left" at or below this
  function stockFor(pid, opt) {
    if (!STOCK) return Infinity; // not loaded yet: don't block; checkout re-checks
    var k = pid + "|" + opt;
    return Object.prototype.hasOwnProperty.call(STOCK, k) ? STOCK[k] : 0;
  }
  function inCart(pid, opt) {
    return cart.reduce(function (n, l) { return n + (l.product === pid && l.option === opt ? l.qty : 0); }, 0);
  }
  function onStock(fn) { stockListeners.push(fn); if (STOCK) fn(); }
  function stockLabel(pid, opt) {
    var s = stockFor(pid, opt);
    if (s === Infinity) return "";
    if (s <= 0) return '<span class="ul-stock ul-stock--out">Sold out</span>';
    if (s <= LOW_STOCK) return '<span class="ul-stock ul-stock--low">Only ' + s + " left</span>";
    return '<span class="ul-stock ul-stock--in">In stock</span>';
  }
  // Size button: highlighted when in stock, slashed when sold out (still clickable, for "Notify me"). Plain until stock loads.
  function sizeAttrs(pid, opt) {
    var s = stockFor(pid, opt), out = s <= 0;
    return 'type="button" class="ul-option' + (s === Infinity ? "" : out ? " ul-option--soldout" : " ul-option--in") + '" data-opt="' + esc(opt) + '"' +
      (out ? ' title="Sold out" aria-label="' + esc(opt) + ', sold out"' : "");
  }
  // The size a card or product page opens on: the first one that can be bought.
  function firstInStock(p) { return p.options.find(function (o) { return stockFor(p.id, o.label) > 0; }) || p.options[0]; }
  // Trim cart lines that ask for more than is on hand (subscription lines give way first).
  function fitCartToStock() {
    var trimmed = [];
    var seen = {};
    cart.slice().sort(function (a, b) { return (a.sub ? 1 : 0) - (b.sub ? 1 : 0); }).forEach(function (l) {
      var k = l.product + "|" + l.option;
      var left = stockFor(l.product, l.option) - (seen[k] || 0);
      if (l.qty > left) { trimmed.push(l.name + " " + l.option); l.qty = Math.max(0, left); }
      seen[k] = (seen[k] || 0) + l.qty;
    });
    if (!trimmed.length) return;
    cart = cart.filter(function (l) { return l.qty > 0; });
    saveCart();
    notice("We updated your cart to match what's in stock: " + trimmed.join(", ") + ".");
  }
  function setStock(map) {
    STOCK = map || {};
    fitCartToStock();
    updateCartUI();
    stockListeners.forEach(function (fn) { fn(); });
  }
  function loadStock() {
    postForm("api/stock.php", { action: "get" }, function (res) { setStock(res.stock); }, function () {});
  }
  // Small message bar at the bottom of the screen.
  var noticeTimer;
  function notice(msg, ms) {
    var el = $("#ul-notice");
    if (!el) {
      el = document.createElement("div");
      el.id = "ul-notice";
      el.className = "ul-notice";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("ul-notice--show");
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { el.classList.remove("ul-notice--show"); }, ms || 4200);
  }

  // qty defaults to 1; sub = true adds it as a subscription line (kept separate from one-time lines).
  function addToCart(productId, optionLabel, keepDrawerClosed, qty, sub) {
    var p = UPRISE_PRODUCTS.find(function (x) { return x.id === productId; });
    var opt = p && p.options.find(function (o) { return o.label === optionLabel; });
    if (!p || !opt) return;
    qty = Math.max(1, Math.min(100, qty || 1));
    sub = !!sub;
    var have = stockFor(productId, optionLabel);
    var room = have - inCart(productId, optionLabel);
    if (room <= 0) {
      notice(have <= 0 ? p.name + " " + optionLabel + " is sold out."
                       : "You already have all " + have + " of " + p.name + " " + optionLabel + " in your cart.");
      return;
    }
    if (qty > room) {
      notice("Only " + room + " more " + p.name + " " + optionLabel + " available, so we added " + room + ".");
      qty = room;
    }
    var line = cart.find(function (l) { return l.product === productId && l.option === optionLabel && !!l.sub === sub; });
    if (line) line.qty = Math.min(100, line.qty + qty);
    else cart.push({ product: productId, name: p.name, option: optionLabel, price: opt.price, qty: qty, sub: sub });
    saveCart();
    var drawer = $("#cart-drawer");
    if (drawer && !keepDrawerClosed) drawer.classList.add("ul-drawer--open");
  }

  /* ---------- free gift claimed in the homepage popup (rules in api/gift.php; the server adds it to the order) ---------- */
  var GIFT_KEY = "uprise_gift_v2"; // v1 = the free shipping gift of Dec 25 2026
  var gift = null; // { product, option, name, value, min } while one is waiting for this visitor
  try { gift = JSON.parse(localStorage.getItem(GIFT_KEY)); } catch (e) {}
  function setGift(g) {
    gift = g || null;
    try { if (gift) localStorage.setItem(GIFT_KEY, JSON.stringify(gift)); else localStorage.removeItem(GIFT_KEY); } catch (e) {}
    updateCartUI();
  }
  // "" = no gift, "short" = order still under the minimum, "out" = none left right now, "in" = comes with this order.
  function giftState() {
    if (!gift || !cart.length) return "";
    if (stockFor(gift.product, gift.option) - inCart(gift.product, gift.option) < 1) return "out";
    return cartSubtotal() < gift.min ? "short" : "in"; // counts products before any code
  }
  function giftName() { return gift.name + " " + gift.option; }
  function loadGift() {
    postForm("api/handle.php", { action: "gift_status" }, function (res) { setGift(res.gift); }, function () {});
  }
  // The popup claimed the gift, made an account, or closed (say = tell the visitor what happens next).
  window.addEventListener("uprise:gift", function (ev) {
    appliedPromo = readPromo();
    account.loaded = false;
    setGift(ev.detail.gift);
    if (ev.detail.say) notice("Your free " + giftName() + " is saved. It goes in your cart at " + money(gift.min).replace(".00", "") + ".", 7000);
  });

  /* ---------- checkout suggestion: Recon Solution for peptide orders ---------- */
  var UPSELL_ID = "recon-solution";
  var upsellOpt = "";
  function renderUpsell() {
    var box = $("#checkout-upsell");
    var p = UPRISE_PRODUCTS.find(function (x) { return x.id === UPSELL_ID; });
    if (!box || !p) return;
    var hasIt = cart.some(function (l) { return l.product === UPSELL_ID; });
    var hasPeptide = cart.some(function (l) { return l.product !== UPSELL_ID; });
    var inStock = p.options.filter(function (o) { return stockFor(p.id, o.label) > 0; });
    if (hasIt || !hasPeptide || !inStock.length || (gift && gift.product === UPSELL_ID && giftState() !== "out")) { box.hidden = true; box.innerHTML = ""; return; }
    var opt = inStock.find(function (o) { return o.label === upsellOpt; }) || inStock[0];
    upsellOpt = opt.label;
    box.innerHTML =
      '<img class="ul-upsell__img" src="' + esc(opt.image) + '" alt="' + esc(p.name + " " + opt.label) + '">' +
      "<div>" +
      '<p class="ul-upsell__kicker">Recommended with your order</p>' +
      '<p class="ul-upsell__name">' + esc(p.name) + "</p>" +
      '<p class="ul-upsell__desc">Sterile solution for reconstituting your lyophilized peptides.</p>' +
      "</div>" +
      '<div class="ul-upsell__foot">' +
      '<div class="ul-options" role="group" aria-label="' + esc(p.name) + ' sizes">' +
      inStock.map(function (o) {
        return '<button type="button" class="ul-option" data-upsell-opt="' + esc(o.label) + '"' +
          (o.label === opt.label ? ' aria-pressed="true"' : ' aria-pressed="false"') + ">" + esc(o.label) + "</button>";
      }).join("") +
      "</div>" +
      '<button type="button" class="ul-add" data-upsell-add><span class="ul-add__label">Add · ' + money(opt.price) + "</span></button>" +
      "</div>";
    box.hidden = false;
    $all("[data-upsell-opt]", box).forEach(function (b) {
      b.addEventListener("click", function () { upsellOpt = b.getAttribute("data-upsell-opt"); renderUpsell(); });
    });
    $("[data-upsell-add]", box).addEventListener("click", function () { addToCart(UPSELL_ID, upsellOpt, true); });
  }
  function renderCartDrawer() {
    var list = $("#cart-lines");
    if (!list) return;
    list.innerHTML = "";
    cart.forEach(function (line) {
      var li = document.createElement("li");
      var pr = linePrice(line);
      var key = esc(lineKey(line));
      li.className = "ul-drawer__line";
      li.innerHTML =
        '<div class="ul-drawer__line-info">' +
        '<span class="ul-drawer__line-name">' + esc(line.name) + " " + esc(line.option) + "</span>" +
        '<span class="ul-drawer__line-unit">' + money(line.price) + " each</span></div>" +
        (line.sub ? '<p class="ul-line-note">Subscription · every ' + SUB_DAYS + " days · " + pctLabel(SUB_RATE) + " off</p>"
          : pr.rate > 0 ? '<p class="ul-line-note">Bundle · ' + pctLabel(pr.rate) + " off</p>" : "") +
        '<div class="ul-drawer__qty">' +
        '<button type="button" data-dec="' + key + '">-</button>' +
        "<span>" + line.qty + "</span>" +
        '<button type="button" data-inc="' + key + '">+</button>' +
        '<span class="ul-line-total">' + (pr.rate > 0 ? "<s>" + money(pr.gross) + "</s> " : "") + money(pr.net) + "</span>" +
        '<button type="button" class="ul-drawer__remove" data-rem="' + key + '">Remove</button>' +
        "</div>";
      list.appendChild(li);
    });
    if (giftState() === "in") list.insertAdjacentHTML("beforeend", '<li class="ul-drawer__line"><div class="ul-drawer__line-info">' +
      '<span class="ul-drawer__line-name">' + esc(giftName()) + '</span><span class="ul-line-total"><s>' + money(gift.value) + "</s> Free</span></div>" +
      '<p class="ul-line-note">Your free gift</p></li>');
    $all("[data-inc]", list).forEach(function (b) {
      b.addEventListener("click", function () { changeQty(b.dataset.inc, 1); });
    });
    $all("[data-dec]", list).forEach(function (b) {
      b.addEventListener("click", function () { changeQty(b.dataset.dec, -1); });
    });
    $all("[data-rem]", list).forEach(function (b) {
      b.addEventListener("click", function () { removeLine(b.dataset.rem); });
    });
  }
  function changeQty(key, delta) {
    var line = cart.find(function (l) { return lineKey(l) === key; });
    if (!line) return;
    if (delta > 0 && inCart(line.product, line.option) + delta > stockFor(line.product, line.option)) {
      notice("That's all we have of " + line.name + " " + line.option + " right now (" + stockFor(line.product, line.option) + ").");
      return;
    }
    line.qty = Math.min(100, line.qty + delta);
    if (line.qty <= 0) cart = cart.filter(function (l) { return l !== line; });
    saveCart();
  }
  function removeLine(key) {
    cart = cart.filter(function (l) { return lineKey(l) !== key; });
    saveCart();
  }
  // Codes apply to one-time items only (subscriptions already get their own discount):
  // UPRISE25 is the first-order welcome code; any other applied code is an affiliate's code.
  function promoRate() { return !appliedPromo ? 0 : appliedPromo === UPRISE_PROMO ? PROMO_RATE : AFF_CODE_RATE; }
  function promoDiscount() { return round2(oneTimeSubtotal() * promoRate()); }
  function cartPayable() { return Math.max(round2(cartSubtotal() - promoDiscount()), 0); }

  /* ---------- free-shipping progress (cart drawer + checkout) ---------- */
  function renderFreeShip() {
    var spots = [];
    var dSub = $("#drawer-subtotal");
    if (dSub) spots.push(dSub.closest("p"));
    var coTotals = $(".ul-co__totals");
    if (coTotals) spots.push(coTotals);
    spots.forEach(function (anchor) {
      var bar = anchor.previousElementSibling;
      if (!bar || !bar.classList.contains("ul-freeship")) {
        bar = document.createElement("div");
        bar.className = "ul-freeship";
        bar.setAttribute("role", "status");
        anchor.parentNode.insertBefore(bar, anchor);
      }
      if (!cart.length) { bar.hidden = true; return; }
      // The gift comes first: its minimum is lower than free shipping, and counts products before any code.
      var toGift = giftState() === "short";
      var goal = toGift ? gift.min : FREE_SHIP_OVER, have = toGift ? cartSubtotal() : cartPayable();
      var left = round2(goal - have);
      var pct = Math.max(0, Math.min(100, have / goal * 100));
      bar.hidden = false;
      bar.classList.toggle("ul-freeship--done", left <= 0);
      bar.innerHTML = '<p class="ul-freeship__text">' +
        (left > 0 ? "You're <strong>" + money(left) + "</strong> away from " + (toGift ? "your free " + esc(giftName()) : "free shipping")
                  : "<strong>Free standard shipping</strong> unlocked") +
        (giftState() === "out" ? "<br>Your free " + esc(giftName()) + " is out of stock. It stays saved for a later order." : "") +
        '</p><div class="ul-freeship__track"><span style="width:' + pct.toFixed(1) + '%"></span></div>';
    });
  }
  // Shipping method comes from the checkout radios; other pages assume standard.
  function selectedShip() {
    var radio = $('input[name="ship"]:checked');
    return radio && radio.value === "overnight" ? "overnight" : "standard";
  }
  function shippingCost() {
    if (cart.length === 0) return 0;
    if (selectedShip() === "overnight") return SHIP_OVERNIGHT;
    return cartPayable() >= FREE_SHIP_OVER ? 0 : SHIP_STANDARD;
  }
  // Extra discount for the chosen direct payment (e.g. Zelle 5%); the server applies the same.
  function payOff() {
    var r = $('input[name="paymethod"]:checked');
    var rate = r ? parseFloat(r.getAttribute("data-off")) || 0 : 0;
    return Math.round(cartPayable() * rate * 100) / 100;
  }
  function renderCheckoutSummary() {
    var rows = $all(".ul-co__items, #checkout-items");
    rows.forEach(function (list) {
      list.innerHTML = "";
      cart.forEach(function (line) {
        var li = document.createElement("li");
        var pr = linePrice(line);
        li.className = "ul-co__item";
        li.innerHTML =
          '<span class="ul-co__item-name">' + esc(line.name) + " " + esc(line.option) +
          (line.sub ? '<small class="ul-line-note">Every ' + SUB_DAYS + " days · " + pctLabel(SUB_RATE) + " off</small>"
            : pr.rate > 0 ? '<small class="ul-line-note">Bundle · ' + pctLabel(pr.rate) + " off</small>" : "") + "</span>" +
          '<span class="ul-co__item-qty">×' + line.qty + "</span>" +
          '<span class="ul-co__item-price">' + money(pr.net) + "</span>";
        list.appendChild(li);
      });
      if (giftState() === "in") list.insertAdjacentHTML("beforeend", '<li class="ul-co__item"><span class="ul-co__item-name">' + esc(giftName()) +
        '<small class="ul-line-note">Your free gift</small></span><span class="ul-co__item-qty">×1</span><span class="ul-co__item-price">Free</span></li>');
    });
    var subEl = $("#checkout-subtotal"), shipEl = $("#checkout-shipping"), totalEl = $("#checkout-total");
    if (subEl) subEl.textContent = money(cartSubtotal());
    var ship = shippingCost();
    if (shipEl) shipEl.textContent = ship === 0 && cart.length ? "Free" : money(ship);
    var off = payOff(), payRow = $("#checkout-paydisc");
    if (payRow) {
      payRow.style.display = off > 0 ? "flex" : "none";
      var picked = $('input[name="paymethod"]:checked');
      if (picked) payRow.firstElementChild.textContent = (picked.getAttribute("data-label") || "Payment") + " discount";
      payRow.lastElementChild.textContent = "-" + money(off);
    }
    if (totalEl) totalEl.textContent = money(cartPayable() - off + ship);
    var coDisc = $("#checkout-discount");
    if (coDisc) {
      coDisc.style.display = promoDiscount() > 0 ? "flex" : "none";
      var coDiscName = coDisc.querySelector("span:first-child");
      if (coDiscName && appliedPromo) coDiscName.textContent = "Discount (" + appliedPromo + ")";
      var coDiscVal = coDisc.querySelector("span:last-child");
      if (coDiscVal) coDiscVal.textContent = "-" + money(promoDiscount());
    }
    $all("#drawer-promo-ok, #checkout-promo-ok").forEach(function (el) {
      el.style.display = appliedPromo ? "block" : "none";
      if (appliedPromo) el.textContent = appliedPromo === UPRISE_PROMO
        ? UPRISE_PROMO + " applied · " + pctLabel(PROMO_RATE) + " off first orders"
        : appliedPromo + " applied · " + pctLabel(AFF_CODE_RATE) + " off";
    });
    renderUpsell();
    // Drawer totals (present on every page).
    var dSub = $("#drawer-subtotal"), dTotal = $("#drawer-total"), dDisc = $("#drawer-discount");
    if (dSub) dSub.textContent = money(cartSubtotal());
    if (dDisc) {
      var disc = promoDiscount();
      if (disc > 0) {
        dDisc.style.display = "flex";
        var dDiscVal = dDisc.querySelector("span:last-child");
        if (dDiscVal) dDiscVal.textContent = "-" + money(disc);
      } else {
        dDisc.style.display = "none";
      }
    }
    if (dTotal) dTotal.textContent = money(cartPayable() + ship);
    renderFreeShip();
  }

  /* ---------- cart drawer open/close ---------- */
  $all(".ul-cart-button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var drawer = $("#cart-drawer");
      if (drawer) drawer.classList.add("ul-drawer--open");
    });
  });
  $all(".ul-drawer__close").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var drawer = $("#cart-drawer");
      if (drawer) drawer.classList.remove("ul-drawer--open");
    });
  });

  /* ---------- customer account (session lives in a cookie set by api/account.php) ---------- */
  var account = { loaded: false, user: null, waiters: [] };
  function loadAccount(cb) {
    if (account.loaded) { cb(account.user); return; }
    account.waiters.push(cb);
    if (account.waiters.length > 1) return;
    postForm("api/account.php", { action: "me" }, function (res) { setAccount(res.user); }, function () { setAccount(null); });
  }
  function setAccount(user) {
    account.loaded = true;
    account.user = user || null;
    var waiting = account.waiters;
    account.waiters = [];
    waiting.forEach(function (cb) { cb(account.user); });
  }
  // Drop a saved welcome code the visitor can no longer use (logged out, or already ordered).
  if (appliedPromo === UPRISE_PROMO) {
    loadAccount(function (user) {
      if (appliedPromo !== UPRISE_PROMO || (user && user.first_order)) return; // a referral link may have replaced it meanwhile
      savePromo("");
      $all("#promo-input, #checkout-promo").forEach(function (input) { input.value = ""; });
    });
  }

  /* ---------- promo code (cart drawer + checkout) ---------- */
  function applyPromo(input) {
    var code = (input.value || "").trim().toUpperCase();
    if (code === UPRISE_PROMO_OLD) code = UPRISE_PROMO; // old code still works
    input.setCustomValidity("");
    if (code === UPRISE_PROMO) {
      // First-order code: needs an account with no earlier orders (the server re-checks).
      loadAccount(function (user) {
        var msg = !user ? "Log in or create an account to use this code."
          : (!user.first_order ? "This code is for first orders only." : "");
        if (msg) {
          savePromo("");
          input.setCustomValidity(msg);
          input.reportValidity();
          return;
        }
        input.value = code;
        savePromo(code);
      });
      return;
    }
    // Empty box: remove any applied code.
    if (!code) {
      savePromo("");
      $all("#promo-input, #checkout-promo").forEach(function (el) { el.value = ""; });
      return;
    }
    // Anything else may be an affiliate's code: ask the server whether it's active.
    var bad = function (msg) { input.setCustomValidity(msg); input.reportValidity(); };
    if (!/^[A-Z0-9_-]{2,32}$/.test(code)) { bad("That promo code is not valid."); return; }
    postForm("api/handle.php", { action: "check_code", code: code }, function (res) {
      $all("#promo-input, #checkout-promo").forEach(function (el) { el.value = res.code; });
      savePromo(res.code);
    }, bad);
  }
  $all("#promo-input, #checkout-promo").forEach(function (input) {
    var btn = input.parentElement.querySelector("button");
    if (appliedPromo) input.value = appliedPromo;
    input.addEventListener("input", function () { input.setCustomValidity(""); });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); applyPromo(input); }
    });
    if (btn) btn.addEventListener("click", function () { applyPromo(input); });
  });

  /* ---------- shipping method ---------- */
  $all('input[name="ship"]').forEach(function (radio) {
    radio.addEventListener("change", updateCartUI);
  });

  /* ---------- API form post ---------- */
  function postForm(url, data, ok, fail) {
    var body = Object.keys(data).map(function (k) {
      return encodeURIComponent(k) + "=" + encodeURIComponent(data[k]);
    }).join("&");
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body
    }).then(function (res) { return res.json(); })
      .then(function (json) {
        if (json && json.ok) ok(json);
        else fail((json && json.error) || "Something went wrong.");
      })
      .catch(function () { fail("Network error. Please try again."); });
  }

  /* ---------- checkout (emails the order) ---------- */
  var checkoutForm = $("#checkout-form");
  // Back from Stripe's payment page: show the result instead of the form.
  var payBack = new URLSearchParams(location.search);
  var paidNo = payBack.get("paid"), unpaidNo = payBack.get("unpaid");
  if (checkoutForm && (paidNo || unpaidNo)) {
    var backWrap = $("#checkout-form-wrap") || checkoutForm.closest(".ul-co__grid");
    var backNo = paidNo || unpaidNo, mailUs = '<a href="mailto:' + esc(UPRISE_EMAIL) + '?subject=Payment%20for%20' +
      encodeURIComponent(backNo) + '">' + esc(UPRISE_EMAIL) + '</a>';
    var backBox = function (title, body, stamp) {
      return '<div class="ul-co__success" id="co-payback">' + (stamp ? '<p class="ul-drawer__stamp">' + stamp + '</p>' : '') +
        '<h2 class="ul-co__success-title">' + title + '</h2><p class="ul-co__success-body">' + body + '</p>' +
        '<a class="ul-draw-link" href="index.html#catalog">Back to the catalog</a></div>';
    };
    if (backWrap) backWrap.outerHTML = paidNo
      ? backBox("Confirming your payment...", "Checking with Square for order " + esc(paidNo) + ".")
      : backBox("Payment not completed.", "Order " + esc(unpaidNo) + " is saved but not paid yet. Email " + mailUs + " and we will send you a payment link.");
    // The ?paid= link alone proves nothing: the server asks Stripe before this page says "paid".
    if (paidNo) {
      var showBack = function (html) { var w = $("#co-payback"); if (w) w.outerHTML = html; };
      var notConfirmed = function () {
        showBack(backBox("Payment not confirmed.", "Square has not confirmed a payment for order " + esc(paidNo) +
          ". If you were charged, email " + mailUs + " with your order number. Otherwise email us and we will send you a payment link."));
      };
      postForm("api/handle.php", { action: "paid_check", number: paidNo, sid: payBack.get("sid") || "" }, function (res) {
        if (!res.paid) return notConfirmed();
        cart = []; // kept through the on-page card form; cleared now that Stripe confirmed the payment
        saveCart();
        savePromo("");
        showBack(backBox("Payment received.", "Order " + esc(paidNo) + " is paid. We will email your tracking number as soon as it ships.", "PAID"));
      }, notConfirmed);
    }
    checkoutForm = null;
  }
  if (checkoutForm) {
    // Logged-in customers get their name and email filled in.
    loadAccount(function (user) {
      if (!user) return;
      [["#co-email", user.email], ["#co-first", user.first], ["#co-last", user.last]].forEach(function (pair) {
        var el = $(pair[0]);
        if (el && !el.value) el.value = pair[1];
      });
    });
    // Card payments on (.private/stripe.php has a key): say so instead of "invoice by email".
    // Zelle / Cash App (paid directly, separate from Stripe) appear once their handle is set in api/lib.php.
    postForm("api/handle.php", { action: "payments" }, function (res) {
      if (res.cards) {
        var method = $(".ul-co__method span", checkoutForm), off = $(".ul-co__stripe-off", checkoutForm), btn = $("#checkout-submit");
        if (method) method.textContent = res.embed ? "Card (secured by Square)" : "Card (secured by Square)";
        if (off) off.style.display = "none";
        if (btn) btn.textContent = "Continue to payment";
      }
      var methods = $(".ul-co__methods", checkoutForm);
      (res.direct || []).forEach(function (m) {
        if (methods) methods.insertAdjacentHTML("beforeend", '<label class="ul-co__method"><input type="radio" name="paymethod" value="' +
          esc(m.id) + '" data-off="' + (+m.off || 0) + '" data-label="' + esc(m.label) + '"><span>' + esc(m.label) +
          (m.off > 0 ? " · " + pctLabel(m.off) + " off" : "") + ' (pay us directly, we ship once it arrives)</span></label>');
      });
    }, function () {});
    checkoutForm.addEventListener("change", function (ev) { if (ev.target.name === "paymethod") renderCheckoutSummary(); });
    // Accordion: one step open at a time; Continue checks that step's fields before moving on.
    var steps = $all(".ul-co__section", checkoutForm);
    var reached = 0;
    var val = function (id) { return (($(id) || {}).value || "").trim(); };
    function stepSummary(i) {
      if (i === 0) return val("#co-email");
      if (i === 1) return [val("#co-first") + " " + val("#co-last"), val("#co-street"), val("#co-city"), val("#co-state") + " " + val("#co-zip")].join(", ");
      return "";
    }
    function openStep(i) {
      steps.forEach(function (s, j) {
        var open = j === i, done = j < reached && !open;
        s.classList.toggle("ul-co__section--open", open);
        s.classList.toggle("ul-co__section--done", done);
        s.classList.toggle("ul-co__section--locked", j > reached);
        var head = $(".ul-co__section-head", s);
        head.setAttribute("aria-expanded", String(open));
        head.tabIndex = j <= reached && !open ? 0 : -1;
        $(".ul-co__step-sum", s).textContent = done ? stepSummary(j) : "";
      });
    }
    function stepValid(i) {
      var bad = $all("input, select, textarea", steps[i]).filter(function (el) { return !el.checkValidity(); })[0];
      if (bad) { bad.reportValidity(); return false; }
      return true;
    }
    function next(i) {
      if (!stepValid(i)) return;
      reached = Math.max(reached, i + 1);
      openStep(i + 1);
      var first = $("input:not([type=radio]):not([type=checkbox]):not([disabled])", steps[i + 1]) || $("#checkout-submit");
      if (first) first.focus({ preventScroll: true });
      steps[i + 1].scrollIntoView({ block: "nearest" });
    }
    checkoutForm.classList.add("ul-co__form--steps");
    steps.forEach(function (s, i) {
      var head = $(".ul-co__section-head", s);
      head.setAttribute("role", "button");
      head.setAttribute("aria-controls", "co-step-" + i);
      $(".ul-co__section-body", s).id = "co-step-" + i;
      var sum = document.createElement("span");
      sum.className = "ul-co__step-sum";
      head.appendChild(sum);
      var go = function () { if (i <= reached) openStep(i); };
      head.addEventListener("click", go);
      head.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); } });
      if (i < steps.length - 1) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ul-band-cta ul-co__next";
        btn.textContent = i === 0 ? "Continue to shipping" : "Continue to payment";
        btn.addEventListener("click", function () { next(i); });
        $(".ul-co__section-body", s).appendChild(btn);
        // Enter in a field moves to the next step instead of submitting the whole form.
        s.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" && ev.target.tagName === "INPUT" && ev.target.type !== "checkbox") { ev.preventDefault(); next(i); }
        });
      }
    });
    openStep(0);

    checkoutForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var errEl = $("#checkout-error");
      if (errEl) errEl.style.display = "none";
      if (cart.length === 0) {
        if (errEl) { errEl.textContent = "Your cart is empty."; errEl.style.display = "block"; }
        return;
      }
      // The form is novalidate for styling, so check required fields and boxes here;
      // open the step holding the first problem so the browser can point at it.
      if (!checkoutForm.checkValidity()) {
        var bad = $(":invalid", checkoutForm);
        var at = steps.findIndex(function (s) { return s.contains(bad); });
        if (at >= 0) { reached = Math.max(reached, at); openStep(at); }
        checkoutForm.reportValidity();
        return;
      }
      var orderBtn = $("#checkout-submit");
      orderBtn.disabled = true;
      postForm("api/handle.php", {
        action: "order",
        first: ($("#co-first") || {}).value || "",
        last: ($("#co-last") || {}).value || "",
        email: ($("#co-email") || {}).value || "",
        phone: ($("#co-phone") || {}).value || "",
        street: ($("#co-street") || {}).value || "",
        apartment: ($("#co-apartment") || {}).value || "",
        city: ($("#co-city") || {}).value || "",
        state: ($("#co-state") || {}).value || "",
        zip: ($("#co-zip") || {}).value || "",
        ship: selectedShip(),
        promo: appliedPromo,
        items: JSON.stringify(cart),
        pay: ($("input[name=paymethod]:checked", checkoutForm) || {}).value || "card",
        ref: readRef(),
        att: JSON.stringify(readAtt()),
        heard: ($("#co-heard") || {}).value || ""
      }, function (res) {
        account.loaded = false; // first-order status just changed
        // Card payments on: the order is saved, and Stripe's card form opens inside the Payment step
        // (Stripe returns to ?paid=). The cart stays until Stripe confirms, so the summary still shows this order.
        var sections = $all(".ul-co__section", checkoutForm), payBody = sections.length && $(".ul-co__section-body", sections[sections.length - 1]);
        if (res.pay_secret && res.pay_key && payBody) { showCardForm(payBody, res); return; }
        cart = [];
        saveCart();
        savePromo("");
        // The form and summary share .ul-co__grid; swap the whole grid for what comes next.
        var formWrap = $("#checkout-form-wrap") || checkoutForm.closest(".ul-co__grid");
        // No publishable key: pay on Stripe's own page instead (it comes back to ?paid= or ?unpaid=).
        if (res.pay_url) { orderBtn.textContent = "Opening secure payment..."; location.href = res.pay_url; return; }
        if (formWrap) formWrap.outerHTML =
          '<div class="ul-co__success"><p class="ul-drawer__stamp">PLACED</p>' +
          '<h2 class="ul-co__success-title">Order request received.</h2>' +
          '<p class="ul-co__success-body">' + (res.number ? "Order " + esc(res.number) + ". " : "") +
          (res.direct ? esc(res.direct.note) : 'Total ' + money(res.total) + '. We will confirm your order and payment details by email.') + '</p>' +
          (res.gift ? '<p class="ul-co__success-body">Your free gift is in this order.</p>' : "") +
          (res.subscriptions ? '<p class="ul-co__success-body">Your subscription is set up: we\'ll send the next shipment every ' + SUB_DAYS +
            ' days. Manage or cancel it anytime in <a href="account.html">your account</a>.</p>' : "") +
          '<p class="ul-co__success-body">A confirmation is on its way to your inbox. If you don\'t see it in a few minutes, check your spam or junk folder and mark it "Not spam" so our updates reach you.</p>' +
          '<a class="ul-draw-link" href="index.html#catalog">Back to the catalog</a></div>';
        window.scrollTo(0, 0);
      }, function (err) {
        orderBtn.disabled = false;
        if (errEl) { errEl.textContent = err; errEl.style.display = "block"; }
        loadStock(); // someone may have just bought the last one; refresh and trim the cart
      });
    });
  }

  // Stripe's payment form inside our checkout page. Stripe.js must load from js.stripe.com (PCI), and its
  // /endive/ build matches STRIPE_VERSION in api/lib.php. Card details never touch our server.
  // It opens inside the Payment step (box); the other steps and the summary lock so the saved order can't drift.
  function showCardForm(box, res) {
    var help = 'Email <a href="mailto:' + esc(UPRISE_EMAIL) + "?subject=Payment%20for%20" + encodeURIComponent(res.number) + '">' +
      esc(UPRISE_EMAIL) + "</a> and we will send you a payment link.";
    $all(".ul-co__section", checkoutForm).forEach(function (s) { if (!s.contains(box)) s.inert = true; });
    var summary = $(".ul-co__summary");
    if (summary) summary.inert = true;
    box.innerHTML = '<p class="ul-co__secure" style="text-align:left">Order ' + esc(res.number) + " saved · total " + money(res.total) +
      ". Enter your card below; it goes straight to Stripe.</p>" +
      '<div id="stripe-checkout" style="margin-top:1rem;min-height:420px"></div>';
    box.scrollIntoView({ block: "start", behavior: "smooth" });
    var failed = function () {
      box.innerHTML = '<p class="ul-field__error" style="display:block">The payment form didn\'t load. Order ' + esc(res.number) +
        " is saved but not paid yet. " + help + "</p>";
    };
    var s = document.createElement("script");
    s.src = "https://js.stripe.com/endive/stripe.js";
    s.onerror = failed;
    s.onload = function () {
      window.Stripe(res.pay_key).createEmbeddedCheckoutPage({ fetchClientSecret: function () { return Promise.resolve(res.pay_secret); } })
        .then(function (checkout) { checkout.mount("#stripe-checkout"); })
        .catch(failed);
    };
    document.head.appendChild(s);
  }

  /* ---------- contact form ---------- */
  var contactForm = $("#contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = $("#contact-submit");
      btn.disabled = true;
      postForm("api/handle.php", {
        action: "contact",
        first: ($("#ct-first") || {}).value || "",
        last: ($("#ct-last") || {}).value || "",
        email: ($("#ct-email") || {}).value || "",
        order: ($("#ct-order") || {}).value || "",
        subject: ($("#ct-subject") || {}).value || "",
        reason: ($("#ct-reason") || {}).value || "",
        message: ($("#ct-message") || {}).value || ""
      }, function () {
        var wrap = $("#contact-form-wrap");
        if (wrap) wrap.innerHTML =
          '<div class="ul-contact__saved"><p class="ul-drawer__stamp">SENT</p>' +
          '<h2 class="ul-contact__saved-title">Message received.</h2>' +
          '<p class="ul-contact__saved-body">We reply by email, usually to the address you entered above. Most requests are answered within one business day.</p></div>';
      }, function (err) {
        btn.disabled = false;
        var errEl = $("#contact-error");
        if (errEl) { errEl.textContent = err; errEl.style.display = "block"; }
      });
    });
  }

  /* ---------- affiliate signup ---------- */
  var affiliateForm = $("#affiliate-form");
  if (affiliateForm) {
    affiliateForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var btn = $("#affiliate-submit");
      btn.disabled = true;
      postForm("api/handle.php", {
        action: "affiliate",
        name: ($("#af-name") || {}).value || "",
        email: ($("#af-email") || {}).value || "",
        site: ($("#af-site") || {}).value || ""
      }, function () {
        var panel = $("#affiliate-panel");
        if (panel) panel.innerHTML =
          '<p class="ul-affiliate__kicker">Affiliate program</p>' +
          '<h3 class="ul-affiliate__done-title">Application received.</h3>' +
          '<p class="ul-affiliate__done-body">Our partner desk will verify your application and email your tracking link within two business days. You start at 25% and move up as your referrals grow.</p>';
      }, function (err) {
        btn.disabled = false;
        var errEl = $("#affiliate-error");
        if (errEl) { errEl.textContent = err; errEl.style.display = "block"; }
      });
    });
  }

  /* ---------- homepage catalog render ---------- */
  var catalogGrid = $("#catalog-grid");
  if (catalogGrid) {
    var activeCategory = catalogGrid.dataset.category || "all"; // bundles/ shows only bundles
    var selectedOption = {};
    var catalogSearch = $("#catalog-search");
    function squash(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, ""); } // "bpc 157" finds BPC-157
    // Fills one card. Picking a size redraws that card only, so the photos around it don't blink.
    function drawCard(card, p) {
      var opt = p.options.find(function (o) { return o.label === selectedOption[p.id]; }) || firstInStock(p);
      card.innerHTML =
        '<a class="ul-card__link" href="' + esc(p.id) + '">' +
        '<span class="ul-card__media"><img class="ul-card__img" loading="lazy" src="' + esc(opt.image) + '" alt="' + esc(p.name + " " + opt.label + " research vial") + '"></span>' +
        '<span class="ul-card__category">' + esc(UPRISE_CATEGORY_LABELS[p.category] || p.category) + "</span>" +
        '<span class="ul-card__name">' + esc(p.name) + "</span>" +
        '<span class="ul-card__spec"><span class="ul-card__size">' + esc(opt.size) + " · </span>Research use only</span></a>" +
        '<div class="ul-options" role="group" aria-label="' + esc(p.name) + ' sizes">' +
        p.options.map(function (o) {
          return "<button " + sizeAttrs(p.id, o.label) + ' data-pid="' + esc(p.id) + '"' +
            (o.label === opt.label ? ' aria-pressed="true"' : "") + ">" + esc(o.label) + "</button>";
        }).join("") +
        "</div>" +
        '<div class="ul-card__foot">' +
        '<span class="ul-card__price">' + money(opt.price) + stockLabel(p.id, opt.label) + "</span>" +
        (stockFor(p.id, opt.label) <= 0
          ? '<a class="ul-add ul-add--notify" href="' + esc(p.id) + "?size=" + encodeURIComponent(opt.label) + '#notify"><span class="ul-add__label">Notify me</span></a>'
          : '<button type="button" class="ul-add" data-add="' + esc(p.id) + '" data-add-opt="' + esc(opt.label) + '"><span class="ul-add__label">ADD</span></button>') +
        "</div>";
      $all("[data-pid]", card).forEach(function (btn) {
        btn.addEventListener("click", function () {
          selectedOption[p.id] = btn.dataset.opt;
          drawCard(card, p);
        });
      });
      $all("[data-add]", card).forEach(function (btn) {
        btn.addEventListener("click", function () {
          addToCart(btn.dataset.add, btn.dataset.addOpt);
        });
      });
    }
    function renderCatalog() {
      catalogGrid.innerHTML = "";
      var words = catalogSearch ? catalogSearch.value.split(/\s+/).map(squash).filter(Boolean) : [];
      UPRISE_PRODUCTS.forEach(function (p) {
        if (activeCategory !== "all" && p.category !== activeCategory) return;
        if (activeCategory === "all" && p.category === "bundles") return; // bundles have their own page, bundles/
        if (words.length) {
          var hay = squash([p.name, p.id, p.search, p.blurb, UPRISE_CATEGORY_LABELS[p.category]].concat(p.options.map(function (o) { return o.label; })).join(" "));
          if (!words.every(function (w) { return hay.indexOf(w) >= 0; })) return;
        }
        var card = document.createElement("article");
        card.className = "ul-card";
        drawCard(card, p);
        catalogGrid.appendChild(card);
      });
      var count = catalogGrid.children.length;
      var empty = $("#catalog-empty");
      if (empty) {
        empty.style.display = count ? "none" : "block";
        $(".ul-catalog__state-title", empty).textContent = words.length ? 'No products match "' + catalogSearch.value.trim() + '". Try another name, like BPC-157.' : "Nothing in this pathway yet.";
      }
    }
    function pickCategory(category) {
      activeCategory = category;
      $all(".ul-chip").forEach(function (chip) {
        var on = chip.dataset.category === category;
        chip.setAttribute("aria-pressed", on ? "true" : "false");
        if (!on) return;
        // On phones the filters are one line that swipes: slide the picked one to the middle.
        var row = chip.parentNode, a = chip.getBoundingClientRect(), b = row.getBoundingClientRect();
        row.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2;
      });
      renderCatalog();
    }
    if (catalogSearch) catalogSearch.addEventListener("input", function () {
      pickCategory("all"); // search the whole catalog, whatever pathway was picked
    });
    $all(".ul-chip").forEach(function (chip) {
      chip.addEventListener("click", function () { pickCategory(chip.dataset.category); });
    });
    renderCatalog();
    onStock(renderCatalog); // redraw with stock badges once levels arrive
  }

  /* ---------- product page render ---------- */
  var pdp = $("#pdp-root");
  if (pdp) {
    // product address is /<id>; old products.html?id=<id> links redirect there (.htaccess)
    var pdpId = new URLSearchParams(location.search).get("id") || location.pathname.replace(/^\//, "");
    var product = UPRISE_PRODUCTS.find(function (p) { return p.id === pdpId; });
    if (!product) {
      document.head.insertAdjacentHTML("beforeend", '<meta name="robots" content="noindex">');
      pdp.innerHTML = '<p class="ul-kicker">404</p><h1>Product not found.</h1><a class="ul-draw-link" href="index.html#catalog">Back to the catalog</a>';
    } else {
      // SEO: products.php writes these into the page for crawlers; this keeps them right if the page is opened another way.
      // Titles carry the words people search: "<name> for sale" plus the vial sizes.
      var pdpUrl = "https://upriselabs.pro/" + product.id;
      var pdpPrices = product.options.map(function (o) { return o.price; });
      var pdpSizes = product.options.map(function (o) { return o.label.toLowerCase(); }).join(", ");
      var pdpIsPeptide = product.category !== "supplies";
      var pdpKind = "kind" in product ? product.kind : "Research Peptide"; // data.js "kind" for non-peptides, e.g. NAD+ ("" for bundles)
      document.title = product.name + (pdpIsPeptide ? (pdpKind ? " " + pdpKind : "") + " for Sale, " : ", ") + pdpSizes + " | UPRISE Labs";
      $('meta[name="description"]').setAttribute("content", product.meta || "Buy " + product.name + (pdpIsPeptide ? " " + pdpKind.toLowerCase() : "") +
        " from UPRISE Labs: " + pdpSizes + (pdpPrices.length > 1 ? " vials from $" : " vial, $") + Math.min.apply(null, pdpPrices).toFixed(2) +
        (pdpIsPeptide ? ", lyophilized powder" : "") + ". US shipping within 24 hours. For laboratory research use only.");
      if (!$('link[rel="canonical"]')) { // products.php already writes these into the page; only add them if it didn't
      document.head.insertAdjacentHTML("beforeend", '<link rel="canonical" href="' + pdpUrl + '">');
      var pdpLd = document.createElement("script");
      pdpLd.type = "application/ld+json";
      pdpLd.textContent = JSON.stringify([{
        "@context": "https://schema.org", "@type": "Product", name: product.name, sku: product.id, url: pdpUrl,
        description: product.description, brand: { "@type": "Brand", name: "UPRISE Labs" },
        image: product.options.map(function (o) { return "https://upriselabs.pro/" + o.image; }),
        offers: { "@type": "AggregateOffer", priceCurrency: "USD", offerCount: pdpPrices.length,
          lowPrice: Math.min.apply(null, pdpPrices), highPrice: Math.max.apply(null, pdpPrices) }
      }, {
        "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "UPRISE Labs", item: "https://upriselabs.pro/" },
          { "@type": "ListItem", position: 2, name: product.name, item: pdpUrl }]
      }]);
      document.head.appendChild(pdpLd);
      }
      // ?size=10MG opens that size (used by "Notify me" links and back-in-stock emails).
      var sizeParam = new URLSearchParams(location.search).get("size") || "";
      var pdpPick = product.options.find(function (o) { return o.label === sizeParam; }); // size asked for in the link or clicked
      var pdpOpt = pdpPick || product.options[0];
      var pdpQty = 1;
      var pdpForm = product.category === "supplies" ? "Sterile solution" : "Lyophilized powder";
      var pdpCoa = null; // set when coas/<product id>.pdf exists on the server
      var ICON_DOC = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>';
      var ICON_CART = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 8h12l-1.2 11a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 10V6a3 3 0 0 1 6 0v4"/></svg>';
      var ICON_LOOP = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20v-4h-4"/></svg>';
      // Bundle & save cards, COA + add-to-cart row, subscribe & save box.
      function buyHtml() {
        var avail = stockFor(product.id, pdpOpt.label);
        var soldOut = avail <= 0;
        if (!soldOut && pdpQty > avail) pdpQty = Math.max(1, avail);
        var one = linePrice({ price: pdpOpt.price, qty: pdpQty, sub: false });
        var sub = linePrice({ price: pdpOpt.price, qty: pdpQty, sub: true });
        return '<p class="ul-pdp__stock">' + stockLabel(product.id, pdpOpt.label) + "</p>" +
          '<div class="ul-bundle">' +
          '<p class="ul-bundle__kicker">Bundle &amp; save</p>' +
          '<div class="ul-bundle__row" role="radiogroup" aria-label="Bundle and save">' +
          BUNDLE_TIERS.map(function (t) {
            var on = !soldOut && (t.qty === 3 ? pdpQty >= 3 : pdpQty === t.qty);
            var tooFew = t.qty > avail;
            var vials = "";
            for (var i = 0; i < t.qty; i++) vials += '<img src="' + esc(pdpOpt.image) + '" alt="" loading="lazy">';
            return '<button type="button" class="ul-bundle__card" role="radio" aria-checked="' + on + '" data-tier="' + t.qty + '"' +
              (tooFew ? ' disabled title="Not enough in stock"' : "") + ">" +
              (t.badge ? '<span class="ul-bundle__badge">' + esc(t.badge) + "</span>" : "") +
              '<span class="ul-bundle__vials ul-bundle__vials--' + t.qty + '" aria-hidden="true">' + vials + "</span>" +
              '<span class="ul-bundle__text"><span class="ul-bundle__title">' + esc(t.title) + "</span>" +
              '<span class="ul-bundle__sub">' + esc(t.sub) + "</span></span></button>";
          }).join("") +
          "</div>" +
          (pdpQty >= 3 ? '<div class="ul-bundle__qty"><span>Quantity</span>' +
            '<button type="button" id="pdp-qty-dec" aria-label="Fewer">-</button><span id="pdp-qty">' + pdpQty + "</span>" +
            '<button type="button" id="pdp-qty-inc" aria-label="More">+</button></div>' : "") +
          "</div>" +
          '<div class="ul-buyrow">' +
          (pdpCoa ? '<a class="ul-buyrow__coa" href="' + esc(pdpCoa) + '" target="_blank" rel="noopener">' : '<a class="ul-buyrow__coa" href="#pdp-coa">') + ICON_DOC + "<span>COA</span></a>" +
          (soldOut
            ? '<button type="button" class="ul-buyrow__add" id="pdp-add" disabled><span>Sold out · back soon</span></button>' +
              "</div>" +
              '<form class="ul-notify" id="notify" novalidate>' +
              '<p class="ul-notify__title">Email me when it\'s back</p>' +
              '<p class="ul-notify__body">' + esc(product.name + " " + pdpOpt.label) + " is sold out right now. Leave your email and we'll tell you the moment it's restocked.</p>" +
              '<div class="ul-notify__row"><input type="email" required autocomplete="email" placeholder="you@lab.edu" aria-label="Your email">' +
              '<button type="submit">Notify me</button></div>' +
              '<p class="ul-notify__msg" role="status"></p></form>' +
              '<div hidden>'
            : '<button type="button" class="ul-buyrow__add" id="pdp-add">' + ICON_CART + "<span>Add to cart · " +
              (one.rate > 0 ? "<s>" + money(one.gross) + "</s> " : "") + money(one.net) + "</span></button>") +
          "</div>" +
          '<div class="ul-subbox">' +
          '<div class="ul-subbox__head"><div>' +
          '<p class="ul-subbox__kicker">' + ICON_LOOP + "Subscribe &amp; save " + pctLabel(SUB_RATE) + "</p>" +
          '<p class="ul-subbox__terms">Ships every ' + SUB_DAYS + " days · Cancel anytime</p></div>" +
          '<div class="ul-subbox__price"><p class="ul-subbox__label">Per shipment</p>' +
          "<p><s>" + money(sub.gross) + "</s> <strong>" + money(sub.net) + "</strong></p></div></div>" +
          '<button type="button" class="ul-subbox__btn" id="pdp-sub"' + (soldOut ? " disabled" : "") + ">" + ICON_LOOP +
          "<span>" + (soldOut ? "Sold out" : "Subscribe · " + money(sub.net)) + "</span></button>" +
          '<p class="ul-subbox__note">Renews automatically every ' + SUB_DAYS + ' days at the current price less ' + pctLabel(SUB_RATE) + ' until you cancel. Login required. Cancel anytime from Account → Subscriptions; orders already placed are not affected.</p>' +
          "</div>";
      }
      function wireBuy() {
        $all("[data-tier]", pdp).forEach(function (b) {
          b.addEventListener("click", function () {
            var t = parseInt(b.getAttribute("data-tier"), 10);
            pdpQty = t === 3 ? Math.max(3, pdpQty) : t;
            renderPdp();
          });
        });
        var dec = $("#pdp-qty-dec"), inc = $("#pdp-qty-inc");
        if (dec) dec.addEventListener("click", function () { pdpQty = Math.max(3, pdpQty - 1); renderPdp(); });
        if (inc) inc.addEventListener("click", function () {
          var avail = stockFor(product.id, pdpOpt.label);
          if (pdpQty + 1 > avail) { notice("That's all we have of " + product.name + " " + pdpOpt.label + " right now (" + avail + ")."); return; }
          pdpQty = Math.min(100, pdpQty + 1);
          renderPdp();
        });
        $("#pdp-add").addEventListener("click", function () { addToCart(product.id, pdpOpt.label, false, pdpQty, false); });
        var nf = $("#notify");
        if (nf) {
          var nIn = $("input", nf), nMsg = $(".ul-notify__msg", nf), nBtn = $("button", nf);
          loadAccount(function (user) { if (user && !nIn.value) nIn.value = user.email; });
          nf.addEventListener("submit", function (ev) {
            ev.preventDefault();
            if (!nIn.checkValidity()) { nIn.reportValidity(); return; }
            nBtn.disabled = true;
            postForm("api/handle.php", { action: "notify_stock", email: nIn.value.trim(), product: product.id, option: pdpOpt.label }, function (res) {
              nf.classList.add("ul-notify--done");
              nMsg.textContent = res.message;
            }, function (err) { nBtn.disabled = false; nMsg.textContent = err; });
          });
        }
        $("#pdp-sub").addEventListener("click", function () {
          var btn = this;
          btn.disabled = true;
          loadAccount(function (user) {
            btn.disabled = false;
            if (!user) { location.href = "account.html?next=product-" + encodeURIComponent(product.id); return; }
            addToCart(product.id, pdpOpt.label, false, pdpQty, true);
          });
        });
      }
      function renderPdp() {
        pdp.innerHTML =
          '<a class="ul-contact__back" href="index.html#catalog">Back to the catalog</a>' +
          '<div class="ul-pdp__grid">' +
          '<div class="ul-pdp__media"><img src="' + esc(pdpOpt.image) + '" alt="' + esc(product.name + " " + pdpOpt.label + " research vial") + '"></div>' +
          '<div class="ul-pdp__content">' +
          '<p class="ul-pdp__badge">RESEARCH USE ONLY · SHIPS IN 24H</p>' +
          '<h1 class="ul-pdp__name">' + esc(product.name) + "</h1>" +
          '<p class="ul-pdp__desc">' + esc(product.description) + "</p>" +
          '<ul class="ul-pdp__checks"><li>Research grade</li><li>Ships in 24h</li><li>Tracked US shipping</li><li>Research use only</li></ul>' +
          '<p class="ul-pdp__price">' + money(pdpOpt.price) + ' <span>/ ' + esc(pdpOpt.size) + " · USD</span></p>" +
          '<div class="ul-options" role="group" aria-label="Select size">' +
          product.options.map(function (o) {
            return "<button " + sizeAttrs(product.id, o.label) +
              (o.label === pdpOpt.label ? ' aria-pressed="true"' : "") + ">" + esc(o.label) + "</button>";
          }).join("") +
          "</div>" +
          buyHtml() +
          '<p class="ul-pdp__sku">SKU: ' + esc(product.id.toUpperCase() + "-" + pdpOpt.label) + "</p>" +
          "</div></div>" +
          '<div class="ul-pdp__sections">' +
          '<section class="ul-pdp__section"><p class="ul-contact__kicker">DESCRIPTION</p><h2 class="ul-pdp__section-title">What it is</h2>' +
          '<p class="ul-pdp__section-body">' + esc(product.description) + "</p>" +
          (Array.isArray(product.details) ? product.details.map(function (d) { return '<p class="ul-pdp__section-body"><strong>' + esc(d[0]) + ".</strong> " + esc(d[1]) + "</p>"; }).join("") : "") +
          '<p class="ul-pdp__section-body">' + esc(product.name) + " is supplied as a " + pdpForm.toLowerCase() + " for controlled laboratory and in vitro research. It is not a drug, food, supplement, or cosmetic, and it is not approved for human or veterinary use.</p>" +
          // products.php sets data-research when research/<id>/ has an article
          (pdp.dataset.research ? '<a class="ul-mail-link" href="' + esc(pdp.dataset.research) + '">Read the ' + esc(product.name) + " research overview</a>" : "") +
          "</section>" +
          '<section class="ul-pdp__section"><p class="ul-contact__kicker">DETAILS</p><h2 class="ul-pdp__section-title">Specifications</h2>' +
          '<dl class="ul-pdp__details">' +
          "<div><dt>Compound</dt><dd>" + esc(product.name) + "</dd></div>" +
          "<div><dt>Size</dt><dd>" + esc(pdpOpt.size) + "</dd></div>" +
          "<div><dt>Form</dt><dd>" + pdpForm + "</dd></div>" +
          Object.keys(product.specs || {}).map(function (k) { return "<div><dt>" + esc(k) + "</dt><dd>" + esc(product.specs[k]) + "</dd></div>"; }).join("") +
          "</dl></section>" +
          '<section class="ul-pdp__section" id="pdp-coa"><p class="ul-contact__kicker">CERTIFICATE OF ANALYSIS</p>' +
          (pdpCoa
            ? '<h2 class="ul-pdp__section-title">COA available.</h2>' +
              '<p class="ul-pdp__section-body">View the certificate of analysis for ' + esc(product.name) + ".</p>" +
              '<a class="ul-mail-link ul-pdp__coa-link" href="' + esc(pdpCoa) + '" target="_blank" rel="noopener">View COA (PDF)</a>'
            : (product.id !== "recon-solution" // the peptides are out for independent testing; Recon Solution is not
              ? '<h2 class="ul-pdp__section-title">Independent lab testing in progress.</h2>' +
                '<p class="ul-pdp__section-body">' + esc(product.name) + " is being tested by an independent lab for identity, purity and content. " +
                "The certificate of analysis will be posted here as soon as results are in.</p>"
              : '<h2 class="ul-pdp__section-title">COA on request.</h2>' +
                '<p class="ul-pdp__section-body">Email us with questions about ' + esc(product.name) + ".</p>") +
              '<a class="ul-mail-link ul-pdp__coa-link" href="mailto:' + esc(UPRISE_EMAIL) + "?subject=COA%20request\">Ask about this compound</a>") +
          "</section></div>";
        $all("[data-opt]", pdp).forEach(function (b) {
          b.addEventListener("click", function () {
            pdpOpt = pdpPick = product.options.find(function (o) { return o.label === b.dataset.opt; }) || pdpOpt;
            renderPdp();
          });
        });
        wireBuy();
        if (location.hash === "#notify" && !scrolledToNotify && $("#notify")) {
          scrolledToNotify = true;
          $("#notify").scrollIntoView({ block: "center" });
        }
      }
      var scrolledToNotify = false;
      renderPdp();
      // COA: upload a PDF to public_html/coas/<product id>.pdf (e.g. coas/bpc-157.pdf) and this page links it.
      fetch("coas/" + product.id + ".pdf", { method: "HEAD", cache: "no-store" }).then(function (r) {
        if (!r.ok || (r.headers.get("content-type") || "").indexOf("pdf") < 0) return;
        pdpCoa = "coas/" + product.id + ".pdf?v=" + encodeURIComponent(r.headers.get("last-modified") || Date.now());
        renderPdp();
      }).catch(function () {});
      onStock(function () { // redraw with stock once levels arrive
        pdpOpt = pdpPick || firstInStock(product);
        renderPdp();
      });
    }
  }

  /* ---------- account page: log in, sign up, reset, order history ---------- */
  var accountRoot = $("#account-root");
  if (accountRoot) {
    var params = new URLSearchParams(location.search);
    var resetToken = params.get("reset") || "";
    // After logging in, go back to checkout or to the product the visitor wanted to subscribe to.
    var nextParam = params.get("next") || "";
    var nextPage = nextParam === "checkout" ? "checkout.html"
      : /^product-[a-z0-9-]{1,40}$/.test(nextParam) ? nextParam.slice(8) : "";
    var showView = function (name) {
      $all("[data-view]", accountRoot).forEach(function (el) { el.hidden = el.getAttribute("data-view") !== name; });
    };
    var renderDashboard = function (u) {
      $("#acct-hello").textContent = "Welcome, " + u.first + ".";
      $("#acct-email").textContent = "Signed in as " + u.email +
        ". Order and account emails come from support@upriselabs.pro; add it to your contacts so they don't land in spam.";
      $("#acct-offer").textContent = u.first_order ? "Your first order qualifies for " + Math.round(PROMO_RATE * 100) + "% off with code " + UPRISE_PROMO + "." : "";
      var subBox = $("#acct-subs");
      var subs = u.subscriptions || [];
      subBox.innerHTML = subs.length ? '<h3 class="ul-acct__heading">Subscriptions</h3>' : "";
      subs.forEach(function (s) {
        var div = document.createElement("div");
        div.className = "ul-contact__box ul-acct__sub";
        div.innerHTML =
          '<p class="ul-contact__box-label">' + esc(s.name + " " + s.option + " x" + s.qty) + " · every " + SUB_DAYS + " days</p>" +
          '<p class="ul-contact__box-body">' + (s.status === "active" ? "Next shipment " + esc(s.next_date) : "Paused: contact support to restart") + "</p>" +
          '<p class="ul-contact__box-value">' + money(s.price) + " per shipment</p>" +
          '<button type="button" class="ul-acct__cancel" data-cancel-sub="' + s.id + '">Cancel subscription</button>';
        subBox.appendChild(div);
      });
      $all("[data-cancel-sub]", subBox).forEach(function (b) {
        b.addEventListener("click", function () {
          if (!window.confirm("Cancel this subscription? Orders already placed are not affected.")) return;
          b.disabled = true;
          postForm("api/account.php", { action: "cancel_sub", id: b.getAttribute("data-cancel-sub") }, function (res) {
            setAccount(res.user);
            renderDashboard(res.user);
          }, function (msg) { b.disabled = false; window.alert(msg); });
        });
      });
      var box = $("#acct-orders");
      box.innerHTML = u.orders.length ? '<h3 class="ul-acct__heading">Orders</h3>' :
        '<p class="ul-contact__form-note">No orders yet. <a href="index.html#catalog">Browse the catalog</a></p>';
      var STATUS_TEXT = { "new": "Received", paid: "Paid", shipped: "Shipped", cancelled: "Cancelled" };
      u.orders.forEach(function (o) {
        var div = document.createElement("div");
        div.className = "ul-contact__box";
        div.innerHTML =
          '<p class="ul-contact__box-label">' + esc(o.number) + " · " + esc(o.date) +
          ' <span class="ul-acct__status ul-acct__status--' + esc(o.status) + '">' + esc(STATUS_TEXT[o.status] || o.status) + "</span></p>" +
          '<p class="ul-contact__box-body">' + o.items.map(function (i) {
            return esc(i.name + " " + i.option + " x" + i.qty) + (i.sub ? " (subscription)" : "");
          }).join("<br>") + "</p>" +
          (o.tracking_url ? '<p class="ul-contact__box-body"><a href="' + esc(o.tracking_url) + '" target="_blank" rel="noopener">Track package (' +
            esc(o.carrier + " " + o.tracking) + ")</a></p>" : "") +
          '<p class="ul-contact__box-value">' + money(o.total) + "</p>";
        box.appendChild(div);
      });
      showView("dashboard");
    };
    var route = function () {
      if (account.user) { renderDashboard(account.user); return; }
      if (resetToken) { showView("reset"); return; }
      var h = location.hash.replace("#", "");
      showView(["login", "register", "forgot"].indexOf(h) >= 0 ? h : "login");
    };
    var signedIn = function (res) {
      setAccount(res.user);
      if (resetToken) history.replaceState(null, "", "account.html");
      resetToken = "";
      if (nextPage) { location.href = nextPage; return; }
      route();
    };
    var wire = function (form, action, done) {
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        if (!form.checkValidity()) { form.reportValidity(); return; }
        var err = $(".ul-field__error", form);
        err.style.display = "none";
        var btn = $('button[type="submit"]', form);
        btn.disabled = true;
        var data = { action: action };
        $all("input", form).forEach(function (i) { data[i.name] = i.value; });
        if (action === "reset") data.token = resetToken;
        postForm("api/account.php", data, function (res) {
          btn.disabled = false;
          done(res, form);
        }, function (msg) {
          btn.disabled = false;
          err.textContent = msg;
          err.style.display = "block";
        });
      });
    };
    wire($("#acct-login"), "login", signedIn);
    wire($("#acct-register"), "register", signedIn);
    wire($("#acct-reset"), "reset", signedIn);
    wire($("#acct-forgot"), "forgot", function (res, form) {
      form.innerHTML = '<h2 class="ul-contact__form-title">Check your email.</h2>' +
        '<p class="ul-contact__form-note">' + esc(res.message) + "</p>" +
        '<p class="ul-contact__form-note"><a href="#login">Back to log in</a></p>';
    });
    $("#acct-logout").addEventListener("click", function () {
      postForm("api/account.php", { action: "logout" }, function () {
        setAccount(null);
        savePromo("");
        location.hash = "login";
        route();
      }, function () {});
    });
    window.addEventListener("hashchange", function () { if (!account.user && !resetToken) route(); });
    loadAccount(route);
  }

  /* ---------- product search (magnifier button in the nav) ---------- */
  (function initSearch() {
    var buttons = $all(".ul-search-button");
    if (!buttons.length) return;
    var panel = null, input = null, list = null, active = -1, results = [], opener = null;
    function norm(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
    var index = UPRISE_PRODUCTS.map(function (p) {
      var sizes = p.options.map(function (o) { return o.label; }).join(" ");
      return { p: p, name: norm(p.name), squashed: norm(p.name).replace(/ /g, ""),
               text: norm([p.name, p.id, p.search, p.category, UPRISE_CATEGORY_LABELS[p.category], p.blurb, sizes].join(" ")) };
    });
    function search(q) {
      var tokens = norm(q).split(" ").filter(Boolean);
      if (!tokens.length) return index.slice().sort(function (a, b) { return (b.p.popular ? 1 : 0) - (a.p.popular ? 1 : 0); });
      return index.map(function (e) {
        var score = 0;
        for (var i = 0; i < tokens.length; i++) {
          var t = tokens[i];
          if (e.name.indexOf(t) === 0 || e.squashed.indexOf(t) === 0) score += 3;
          else if (e.name.indexOf(t) >= 0 || e.squashed.indexOf(t) >= 0) score += 2;
          else if (e.text.indexOf(t) >= 0) score += 1;
          else return null;
        }
        return { e: e, score: score };
      }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).map(function (r) { return r.e; });
    }
    function render() {
      results = search(input.value).slice(0, 20);
      active = results.length ? 0 : -1;
      list.innerHTML = results.length ? results.map(function (e, i) {
        var p = e.p, from = Math.min.apply(null, p.options.map(function (o) { return o.price; }));
        return '<li role="option" id="ul-search-opt-' + i + '" aria-selected="' + (i === active) + '">' +
          '<a href="' + esc(p.id) + '"><img src="' + esc(p.options[0].image) + '" alt="" loading="lazy">' +
          '<span class="ul-search__name">' + esc(p.name) +
          '<small>' + esc(UPRISE_CATEGORY_LABELS[p.category] || p.category) + " · " + p.options.map(function (o) {
            var s = stockFor(p.id, o.label);
            return s === Infinity ? esc(o.label) : s > 0 ? "<b>" + esc(o.label) + "</b>" : "<s>" + esc(o.label) + "</s>";
          }).join(" / ") + "</small></span>" +
          '<span class="ul-search__price">' + (p.options.length > 1 ? "from " : "") + money(from) + "</span></a></li>";
      }).join("") : '<li class="ul-search__empty">No products match "' + esc(input.value) + '". Try another name, like BPC-157.</li>';
      input.setAttribute("aria-activedescendant", active >= 0 ? "ul-search-opt-" + active : "");
    }
    function highlight(i) {
      var items = $all('[role="option"]', list);
      if (!items.length) return;
      active = (i + items.length) % items.length;
      items.forEach(function (el, n) { el.setAttribute("aria-selected", String(n === active)); });
      items[active].scrollIntoView({ block: "nearest" });
      input.setAttribute("aria-activedescendant", "ul-search-opt-" + active);
    }
    function build() {
      panel = document.createElement("div");
      panel.className = "ul-search";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", "Search products");
      panel.innerHTML =
        '<div class="ul-search__panel">' +
        '<div class="ul-search__bar">' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4.2-4.2"/></svg>' +
        '<input type="search" autocomplete="off" spellcheck="false" placeholder="Search peptides, e.g. BPC-157" aria-label="Search products" aria-controls="ul-search-list" role="combobox" aria-expanded="true">' +
        '<button type="button" class="ul-search__close" aria-label="Close search">Esc</button>' +
        "</div>" +
        '<ul class="ul-search__results" id="ul-search-list" role="listbox"></ul>' +
        "</div>";
      document.body.appendChild(panel);
      input = $("input", panel);
      list = $(".ul-search__results", panel);
      input.addEventListener("input", render);
      input.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowDown") { ev.preventDefault(); highlight(active + 1); }
        else if (ev.key === "ArrowUp") { ev.preventDefault(); highlight(active - 1); }
        else if (ev.key === "Enter" && active >= 0 && results[active]) { ev.preventDefault(); location.href = results[active].p.id; }
      });
      panel.addEventListener("click", function (ev) { if (ev.target === panel) close(); });
      $(".ul-search__close", panel).addEventListener("click", close);
      panel.addEventListener("keydown", function (ev) { if (ev.key === "Escape") close(); });
    }
    function open(btn) {
      if (!panel) build();
      opener = btn;
      panel.classList.add("ul-search--open");
      document.documentElement.classList.add("ul-search-lock");
      input.value = "";
      render();
      setTimeout(function () { input.focus(); }, 30);
    }
    function close() {
      if (!panel) return;
      panel.classList.remove("ul-search--open");
      document.documentElement.classList.remove("ul-search-lock");
      if (opener) opener.focus();
    }
    buttons.forEach(function (b) { b.addEventListener("click", function () { open(b); }); });
    // "/" opens search from anywhere (except while typing in a field).
    document.addEventListener("keydown", function (ev) {
      if (ev.key !== "/" || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      var t = ev.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      ev.preventDefault();
      open(buttons[0]);
    });
  })();

  /* ---------- affiliate referrals: ?ref=CODE is remembered with no expiry (the latest link wins) ---------- */
  var REF_KEY = "uprise_ref_v1";
  function readRef() {
    try {
      var r = JSON.parse(localStorage.getItem(REF_KEY) || "null");
      return r && r.code ? r.code : "";
    } catch (e) { return ""; }
  }
  (function captureRef() {
    var code = new URLSearchParams(location.search).get("ref") || "";
    if (!/^[A-Za-z0-9_-]{2,32}$/.test(code)) return;
    try { localStorage.setItem(REF_KEY, JSON.stringify({ code: code })); } catch (e) {}
    // The link also applies the code as if it were typed (the latest code wins).
    // A paused, deleted or mistyped code gets no discount and no message.
    postForm("api/handle.php", { action: "check_code", code: code }, function (res) {
      $all("#promo-input, #checkout-promo").forEach(function (el) { el.value = res.code; });
      savePromo(res.code);
      showCodeNote(res.code, res.rate);
    }, function () {});
  })();
  // On the home page the message waits until the researcher gate is passed.
  function showCodeNote(code, rate) {
    if (gate && gate.style.display !== "none") { afterGate = function () { showCodeNote(code, rate); }; return; }
    notice("Code " + code + " applied: " + pctLabel(rate) + " off one-time items. You'll see it in your cart and at checkout.", 9000);
  }

  /* ---------- lead source: how this browser first and last reached us, sent with the order (api/lib.php touch_channel) ---------- */
  var ATT_KEY = "uprise_att_v1";
  // Campaign tags, ad click ids, affiliate code and the outside site that linked here; {} for a click within the site.
  var thisTouch = (function () {
    var q = new URLSearchParams(location.search), t = {}, r = "";
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "gbraid", "wbraid", "msclkid", "ttclid", "ref"].forEach(function (k) {
      var v = q.get(k);
      if (v) t[k] = v.slice(0, 200);
    });
    try { r = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
    // Our own pages and the payment page we send buyers to are not a new way in.
    if (r && r !== location.hostname && !/(^|\.)(square\.site|squareup\.com|stripe\.com|paypal\.com|upriselabs\.pro)$/.test(r)) t.referrer = r;
    return t;
  })();
  function readAtt() {
    try { return JSON.parse(localStorage.getItem(ATT_KEY) || "null") || {}; } catch (e) { return {}; }
  }
  (function saveTouch() {
    var a = readAtt(), t = { land: location.pathname, ts: new Date().toISOString().slice(0, 16) };
    Object.keys(thisTouch).forEach(function (k) { t[k] = thisTouch[k]; });
    if (!a.first) a.first = t; // the very first visit, even a typed-in one
    if (Object.keys(thisTouch).length || !a.last) a.last = t; // a later typed-in visit keeps the last real source
    try { localStorage.setItem(ATT_KEY, JSON.stringify(a)); } catch (e) {}
  })();

  /* ---------- visitor stats: one cookie-free page view (see api/track.php) ---------- */
  (function countVisit() {
    if (!navigator.sendBeacon || !window.FormData) return;
    try {
      var fd = new FormData();
      fd.append("path", location.pathname);
      fd.append("id", new URLSearchParams(location.search).get("id") || "");
      fd.append("ref", document.referrer || "");
      fd.append("w", String(window.innerWidth || 0));
      fd.append("touch", JSON.stringify(thisTouch));
      try { fd.append("tz", Intl.DateTimeFormat().resolvedOptions().timeZone || ""); } catch (e) {}
      navigator.sendBeacon("api/track.php", fd);
    } catch (e) {}
  })();

  /* ---------- init ---------- */
  updateCartUI();
  if ($("#cart-drawer") || $("#checkout-form")) loadStock();
  if (gift || $("#checkout-form")) loadGift(); // still waiting? (used once an order with it is paid)
  initHero();
})();