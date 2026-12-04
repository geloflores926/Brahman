/* Student kiosk JS – pure client-side (GitHub Pages compatible) */

function appBase() {
  const path = (location.pathname || "").replace(/\\/g, "/");
  return (path.includes("/student/") || path.includes("/staff/")) ? "../" : "";
}
function pathTo(t) { return appBase() + t; }

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function readStoredArray(key) {
  const v = loadJSON(key, []);
  return Array.isArray(v) ? v : [];
}

/* ---------- Kiosk session (name + student number) ---------- */
function getKioskSession() {
  try {
    const v = JSON.parse(sessionStorage.getItem("campusBitesKioskSession") || "null");
    if (!v || typeof v !== "object") return null;
    const name = String(v.name || "").trim();
    const studentId = String(v.studentId || "").trim();
    const orderType = String(v.orderType || "").trim().toLowerCase();
    if (!name || !studentId) return null;
    return {
      name,
      studentId,
      orderType: (orderType === "dine-in" || orderType === "take-out") ? orderType : ""
    };
  } catch { return null; }
}
function saveKioskSession(data) {
  const prev = getKioskSession() || {};
  const next = {
    name: String(data.name != null ? data.name : prev.name || "").trim(),
    studentId: String(data.studentId != null ? data.studentId : prev.studentId || "").trim(),
    orderType: String(data.orderType != null ? data.orderType : prev.orderType || "").trim().toLowerCase()
  };
  if (next.orderType !== "dine-in" && next.orderType !== "take-out") next.orderType = "";
  try { sessionStorage.setItem("campusBitesKioskSession", JSON.stringify(next)); } catch {}
  return next;
}
function clearKioskSession() {
  try { sessionStorage.removeItem("campusBitesKioskSession"); } catch {}
  saveCart([]);
}
function isKioskReady() {
  const s = getKioskSession();
  return !!(s && s.name && s.studentId && s.orderType);
}
function orderTypeLabel(type) {
  return type === "take-out" ? "Take-out" : "Dine-in";
}

/* ---------- Cart ---------- */
function getCart() { return readStoredArray("campusBitesCart"); }
function saveCart(cart) {
  saveJSON("campusBitesCart", cart);
  updateCartBadge();
}
function getCartCount() {
  return getCart().reduce((sum, i) => sum + (Number(i.qty) || 0), 0);
}
function getCartTotal() {
  const menu = CB.getMenu(false);
  const map = {};
  menu.forEach(m => { map[m.id] = m; });
  return getCart().reduce((sum, entry) => {
    const item = map[entry.id];
    if (!item) return sum;
    return sum + (Number(item.price) || 0) * (Number(entry.qty) || 0);
  }, 0);
}

function addToCart(itemId) {
  if (!isKioskReady()) {
    showToast("Please enter your name, student number, and order type first.");
    return;
  }
  const inv = CB.getInventory();
  const stock = Number(inv[itemId] || 0);
  if (stock < 1) {
    showToast("This item is out of stock.");
    return;
  }
  const cart = getCart();
  const existing = cart.find(c => String(c.id) === String(itemId));
  const currentQty = existing ? Number(existing.qty) : 0;
  if (currentQty + 1 > stock) {
    showToast("Not enough stock. Available: " + stock);
    return;
  }
  if (existing) existing.qty = currentQty + 1;
  else cart.push({ id: itemId, qty: 1 });
  saveCart(cart);
  showToast("Added to cart");
  renderMenu(document.querySelector(".filter-btn.active")?.dataset.filter || "all");
  updatePortalCartBar();
}

function removeFromCart(itemId) {
  saveCart(getCart().filter(c => String(c.id) !== String(itemId)));
  updatePortalCartBar();
  if (document.getElementById("dashboard-cart")) renderDashboardCart();
}

function updateQty(itemId, delta) {
  const cart = getCart();
  const entry = cart.find(c => String(c.id) === String(itemId));
  if (!entry) return;
  const inv = CB.getInventory();
  const stock = Number(inv[itemId] || 0);
  let next = Number(entry.qty) + delta;
  if (next < 1) {
    removeFromCart(itemId);
    return;
  }
  if (next > stock) {
    showToast("Not enough stock. Available: " + stock);
    next = stock;
  }
  entry.qty = next;
  saveCart(cart);
  updatePortalCartBar();
  if (document.getElementById("dashboard-cart")) renderDashboardCart();
  renderMenu(document.querySelector(".filter-btn.active")?.dataset.filter || "all");
}

/* ---------- UI helpers ---------- */
function showToast(message) {
  let el = document.getElementById("cb-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "cb-toast";
    el.className = "toast";
    el.style.cssText = "position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);background:#1a1a2e;color:#fff;padding:0.75rem 1.25rem;border-radius:8px;z-index:9999;font-size:0.95rem;box-shadow:0 4px 20px rgba(0,0,0,0.3);opacity:0;transition:opacity 0.2s";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.opacity = "1";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = "0"; }, 2800);
}

function resolveProductImage(item) {
  let img = (item && item.image) ? String(item.image) : "";
  if (!img) return "";
  if (img.startsWith("http") || img.startsWith("data:")) return img;
  // make relative to current page
  if (img.startsWith("images/")) return pathTo(img);
  return pathTo("images/products/" + img.replace(/^.*\//, ""));
}

function productThumb(item, className = "menu-item-img") {
  const img = resolveProductImage(item);
  const alt = escapeHtml(item.name || "Product");
  if (!img) return `<div class="${className}"></div>`;
  return `<div class="${className} has-photo"><img src="${escapeHtml(img)}" alt="${alt}" onerror="this.onerror=null;this.parentNode.classList.add('img-missing');this.remove();"></div>`;
}

function updatePortalCartBadge() {
  const count = getCartCount();
  document.querySelectorAll(".portal-cart-count").forEach(el => {
    el.textContent = count;
    el.style.display = count > 0 ? "" : "none";
  });
}
function updatePortalCartBar() {
  const bar = document.getElementById("portal-cart-bar");
  if (!bar) return;
  const count = getCartCount();
  const total = getCartTotal();
  const countEl = document.getElementById("portal-cart-bar-count");
  const totalEl = document.getElementById("portal-cart-bar-total");
  if (countEl) countEl.textContent = count;
  if (totalEl) totalEl.textContent = "₱" + total.toFixed(2);
  if (count > 0) {
    bar.classList.add("show");
    document.body.classList.add("has-portal-cart-bar");
  } else {
    bar.classList.remove("show");
    document.body.classList.remove("has-portal-cart-bar");
  }
  updatePortalCartBadge();
}
function updateCartBadge() { updatePortalCartBar(); }

function updateNavStartOver() {
  const btn = document.getElementById("nav-start-over");
  if (!btn) return;
  const s = getKioskSession();
  btn.style.display = (s && s.name && s.studentId) ? "" : "none";
}
function kioskStartOver() {
  if (!confirm("Start over? This clears the cart and student details.")) return;
  clearKioskSession();
  updateNavStartOver();
  updatePortalCartBar();
  location.reload();
}

/* ---------- Menu rendering ---------- */
function menuCardHtml(item) {
  const inv = CB.getInventory();
  const stock = Number(inv[item.id] || 0);
  const soldOut = stock < 1;
  const cart = getCart();
  const inCart = cart.find(c => String(c.id) === String(item.id));
  const qty = inCart ? Number(inCart.qty) : 0;

  let actions = "";
  if (soldOut) {
    actions = `<button type="button" class="btn btn-sm" disabled>Sold out</button>`;
  } else if (qty > 0) {
    actions = `
      <div class="qty-control">
        <button type="button" class="btn btn-sm qty-btn" onclick="updateQty('${escapeHtml(item.id)}', -1)">−</button>
        <span class="qty-value">${qty}</span>
        <button type="button" class="btn btn-sm qty-btn" onclick="updateQty('${escapeHtml(item.id)}', 1)">+</button>
      </div>`;
  } else {
    actions = `<button type="button" class="btn btn-primary btn-sm" onclick="addToCart('${escapeHtml(item.id)}')">Add</button>`;
  }

  const tags = (item.tags || []).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join("");
  return `
    <article class="menu-card ${soldOut ? "sold-out" : ""}" data-id="${escapeHtml(item.id)}" data-category="${escapeHtml(item.category || "")}">
      ${productThumb(item)}
      <div class="menu-card-body">
        <h3>${escapeHtml(item.name)}</h3>
        <p class="menu-desc">${escapeHtml(item.description || "")}</p>
        <div class="menu-meta">
          <span class="price">₱${Number(item.price).toFixed(2)}</span>
          <span class="stock">${soldOut ? "Out of stock" : stock + " left"}</span>
        </div>
        ${tags ? `<div class="menu-tags">${tags}</div>` : ""}
        <div class="menu-actions">${actions}</div>
      </div>
    </article>`;
}

function renderMenu(filter = "all") {
  const grid = document.getElementById("menu-grid");
  if (!grid) return;
  const menu = CB.getMenu(false);
  const filtered = filter === "all" ? menu : menu.filter(m => (m.category || "") === filter);
  if (filtered.length === 0) {
    grid.innerHTML = `<p class="empty-state">No items in this category.</p>`;
    return;
  }
  grid.innerHTML = filtered.map(menuCardHtml).join("");
}

function updateKioskMenuLock() {
  const lock = document.getElementById("kiosk-menu-lock");
  const layout = document.querySelector(".menu-layout");
  if (!lock) return;
  if (isKioskReady()) {
    lock.style.display = "none";
    if (layout) layout.style.display = "";
  } else {
    lock.style.display = "";
    if (layout) layout.style.display = "none";
  }
}

function renderKioskIdentityBox() {
  const box = document.getElementById("kiosk-identity");
  if (!box) return;
  const s = getKioskSession() || { name: "", studentId: "", orderType: "" };

  if (isKioskReady()) {
    box.innerHTML = `
      <div class="kiosk-ready">
        <p><strong>${escapeHtml(s.name)}</strong> · ${escapeHtml(s.studentId)} · ${orderTypeLabel(s.orderType)}</p>
        <button type="button" class="btn btn-sm" id="kiosk-edit-identity">Edit details</button>
      </div>`;
    document.getElementById("kiosk-edit-identity")?.addEventListener("click", () => {
      clearKioskSession();
      renderKioskIdentityBox();
      updateKioskMenuLock();
      updateNavStartOver();
    });
  } else {
    box.innerHTML = `
      <form id="kiosk-identity-form" class="kiosk-form" autocomplete="off">
        <div class="form-row">
          <div class="form-group">
            <label for="kiosk-name">Your Name</label>
            <input id="kiosk-name" type="text" required minlength="2" maxlength="40" placeholder="e.g. Juan Dela Cruz" value="${escapeHtml(s.name)}">
          </div>
          <div class="form-group">
            <label for="kiosk-student-id">Student Number</label>
            <input id="kiosk-student-id" type="text" required minlength="3" maxlength="20" placeholder="e.g. 2024-00123" value="${escapeHtml(s.studentId)}">
          </div>
        </div>
        <div class="form-group">
          <label>Order Type</label>
          <div class="order-type-toggle">
            <label class="toggle-option">
              <input type="radio" name="orderType" value="dine-in" ${s.orderType === "dine-in" ? "checked" : ""} required>
              <span>Dine-in</span>
            </label>
            <label class="toggle-option">
              <input type="radio" name="orderType" value="take-out" ${s.orderType === "take-out" ? "checked" : ""}>
              <span>Take-out</span>
            </label>
          </div>
        </div>
        <button type="submit" class="btn btn-primary">Start Ordering</button>
      </form>`;
    document.getElementById("kiosk-identity-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("kiosk-name").value.trim();
      const studentId = document.getElementById("kiosk-student-id").value.trim();
      const orderType = document.querySelector('input[name="orderType"]:checked')?.value || "";
      if (!name || !studentId || !orderType) {
        showToast("Please fill in all fields.");
        return;
      }
      saveKioskSession({ name, studentId, orderType });
      renderKioskIdentityBox();
      updateKioskMenuLock();
      updateNavStartOver();
      renderMenu("all");
    });
  }
  updateKioskMenuLock();
}

function initMenuPage() {
  if (!document.getElementById("menu-grid")) return;
  document.querySelectorAll(".filter-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      renderMenu(btn.dataset.filter || "all");
    });
  });
  renderMenu("all");
}

/* ---------- Cart page ---------- */
function formatPayment(method) {
  const m = String(method || "").toLowerCase();
  if (m === "gcash") return "GCash";
  if (m === "maya") return "Maya";
  return "Cash";
}

function renderDashboardCart() {
  const el = document.getElementById("dashboard-cart");
  if (!el) return;
  const cart = getCart();
  const menu = CB.getMenu(false);
  const map = {};
  menu.forEach(m => { map[m.id] = m; });

  if (cart.length === 0) {
    el.innerHTML = `
      <div class="empty-cart">
        <p>Your cart is empty.</p>
        <a href="menu.html" class="btn btn-primary">Browse Menu</a>
      </div>`;
    return;
  }

  let rows = "";
  let total = 0;
  cart.forEach(entry => {
    const item = map[entry.id];
    if (!item) return;
    const line = (Number(item.price) || 0) * (Number(entry.qty) || 0);
    total += line;
    rows += `
      <div class="cart-row">
        <div class="cart-row-info">
          <strong>${escapeHtml(item.name)}</strong>
          <span>₱${Number(item.price).toFixed(2)} each</span>
        </div>
        <div class="cart-row-qty">
          <button type="button" class="btn btn-sm" onclick="updateQty('${escapeHtml(item.id)}', -1)">−</button>
          <span>${entry.qty}</span>
          <button type="button" class="btn btn-sm" onclick="updateQty('${escapeHtml(item.id)}', 1)">+</button>
        </div>
        <div class="cart-row-total">₱${line.toFixed(2)}</div>
        <button type="button" class="btn btn-sm cart-remove" onclick="removeFromCart('${escapeHtml(item.id)}')">Remove</button>
      </div>`;
  });

  const session = getKioskSession() || {};
  el.innerHTML = `
    <div class="cart-summary">
      <p><strong>${escapeHtml(session.name || "")}</strong> · ${escapeHtml(session.studentId || "")} · ${orderTypeLabel(session.orderType)}</p>
    </div>
    <div class="cart-list">${rows}</div>
    <div class="cart-total-row">
      <strong>Total</strong>
      <strong>₱${total.toFixed(2)}</strong>
    </div>
    <form id="place-order-form" class="place-order-form">
      <div class="form-group">
        <label for="payment-method">Payment Method</label>
        <select id="payment-method" required>
          <option value="cash">Cash</option>
          <option value="gcash">GCash</option>
          <option value="maya">Maya</option>
        </select>
      </div>
      <div class="form-group">
        <label for="order-notes">Notes (optional)</label>
        <textarea id="order-notes" rows="2" maxlength="200" placeholder="e.g. less spicy, no onions"></textarea>
      </div>
      <button type="submit" class="btn btn-primary btn-block">Place Order</button>
    </form>`;

  document.getElementById("place-order-form")?.addEventListener("submit", dashboardPlaceOrder);
}

async function dashboardPlaceOrder(e) {
  e.preventDefault();
  const session = getKioskSession();
  if (!session || !isKioskReady()) {
    showToast("Please complete your details first.");
    location.replace("menu.html");
    return;
  }
  const payment = document.getElementById("payment-method")?.value || "cash";
  const notes = document.getElementById("order-notes")?.value?.trim() || "";
  const cart = getCart();
  if (!cart.length) {
    showToast("Your cart is empty.");
    return;
  }

  const menu = CB.getMenu(false);
  const map = {};
  menu.forEach(m => { map[m.id] = m; });
  const items = [];
  for (const entry of cart) {
    const item = map[entry.id];
    if (!item) continue;
    items.push({ id: item.id, name: item.name, price: Number(item.price) || 0, qty: Number(entry.qty) || 1 });
  }

  let confirmTotal = 0;
  let itemsSummary = "";
  items.forEach(it => {
    const line = it.price * it.qty;
    confirmTotal += line;
    itemsSummary += "• " + it.name + " x" + it.qty + " — ₱" + line.toFixed(2) + "\n";
  });

  const msg =
    "Confirm your order?\n\nName: " + session.name +
    "\nStudent No.: " + session.studentId +
    "\nType: " + orderTypeLabel(session.orderType) +
    "\nPayment: " + formatPayment(payment) +
    "\n\nOrder summary:\n" + itemsSummary +
    "Total: ₱" + confirmTotal.toFixed(2) +
    "\n\nPress OK to place the order.";
  if (!confirm(msg)) return;

  const result = CB.placeOrder({
    name: session.name,
    studentId: session.studentId,
    orderType: session.orderType,
    payment,
    notes
  }, items);

  if (!result.ok) {
    showToast(result.error || "Order failed");
    return;
  }

  saveCart([]);
  clearKioskSession();
  updatePortalCartBar();
  updateNavStartOver();

  const q = result.id;
  document.getElementById("dashboard-cart").innerHTML = `
    <div class="empty-cart kiosk-success">
      <p class="kiosk-queue-label">Your order number</p>
      <div class="kiosk-queue-number">${escapeHtml(q)}</div>
      <h3>Order received!</h3>
      <p><strong>${escapeHtml(session.name)}</strong> · ${escapeHtml(orderTypeLabel(session.orderType))}</p>
      <p><strong>${escapeHtml(formatPayment(payment))}</strong></p>
      <p class="order-note"><strong>Please pay at the counter first.</strong><br>
      After payment, the kitchen will prepare your order and your number will appear on the screen.</p>
      <a href="menu.html" class="btn btn-primary mt-2">Next Customer</a>
    </div>`;
  showToast("Order #" + q + " — pay at the counter");
}

function initStudentCartPage() {
  if (!document.getElementById("dashboard-cart")) return;
  if (!isKioskReady()) {
    location.replace("menu.html");
    return;
  }
  renderDashboardCart();
  updatePortalCartBar();
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Ensure data is seeded
  CB.getMenu();
  CB.getInventory();

  const session = getKioskSession();
  if (!session || !session.name || !session.studentId) saveCart([]);

  updateCartBadge();
  renderKioskIdentityBox();
  initMenuPage();
  initStudentCartPage();
  document.getElementById("nav-start-over")?.addEventListener("click", kioskStartOver);
  updateNavStartOver();
});
