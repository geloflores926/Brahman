/* Staff panel JS – pure client-side (GitHub Pages compatible) */

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(message) {
  let el = document.getElementById("cb-toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "cb-toast";
    el.style.cssText = "position:fixed;bottom:1.5rem;left:50%;transform:translateX(-50%);background:#1a1a2e;color:#fff;padding:0.75rem 1.25rem;border-radius:8px;z-index:9999;font-size:0.95rem;box-shadow:0 4px 20px rgba(0,0,0,0.3);opacity:0;transition:opacity 0.2s";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.opacity = "1";
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.style.opacity = "0"; }, 2800);
}

/* ---------- Auth ---------- */
function getStaffUser() {
  return CB.getStaffSession();
}

function staffLogout() {
  CB.staffLogout();
  location.replace("login.html");
}

function applyStaffUI(user) {
  if (!user) return;
  document.querySelectorAll("[data-role='manager-only']").forEach(el => {
    el.style.display = user.role === "manager" ? "" : "none";
  });
  const headerInner = document.querySelector(".staff-header-inner");
  if (headerInner && !document.getElementById("staff-user-bar")) {
    const bar = document.createElement("div");
    bar.id = "staff-user-bar";
    bar.className = "staff-user-bar";
    bar.innerHTML = `
      <span class="staff-user-label">Logged in as <strong>${escapeHtml(user.label)}</strong></span>
      <button type="button" class="btn btn-sm staff-logout-btn" onclick="staffLogout()">Logout</button>
    `;
    headerInner.appendChild(bar);
  }
}

/* ---------- Orders ---------- */
const STATUS_LABELS = {
  "awaiting-payment": "Awaiting Payment",
  "preparing": "Preparing",
  "ready": "Ready",
  "completed": "Completed",
  "cancelled": "Cancelled",
  "denied": "Denied",
  "no-show": "No-show"
};

function statusBadge(status) {
  const s = String(status || "awaiting-payment");
  return `<span class="status-badge status-${s}">${escapeHtml(STATUS_LABELS[s] || s)}</span>`;
}

function renderOrders() {
  const list = document.getElementById("orders-list");
  if (!list) return;

  let orders = CB.getOrders().slice().reverse();
  const search = (document.getElementById("order-search")?.value || "").toLowerCase().trim();
  const statusFilter = document.getElementById("order-status-filter")?.value || "all";

  if (statusFilter !== "all") {
    orders = orders.filter(o => (o.status || "") === statusFilter);
  }
  if (search) {
    orders = orders.filter(o => {
      const hay = [o.id, o.name, o.studentId, o.orderType, o.payment, ...(o.items || []).map(i => i.name)].join(" ").toLowerCase();
      return hay.includes(search);
    });
  }

  // stats
  const all = CB.getOrders();
  const stats = document.getElementById("stats-row");
  if (stats) {
    const pending = all.filter(o => ["awaiting-payment", "preparing"].includes(o.status)).length;
    const ready = all.filter(o => o.status === "ready").length;
    const completed = all.filter(o => o.status === "completed").length;
    stats.innerHTML = `
      <div class="stat-card"><span class="stat-value">${pending}</span><span class="stat-label">Active</span></div>
      <div class="stat-card"><span class="stat-value">${ready}</span><span class="stat-label">Ready</span></div>
      <div class="stat-card"><span class="stat-value">${completed}</span><span class="stat-label">Completed</span></div>
      <div class="stat-card"><span class="stat-value">${all.length}</span><span class="stat-label">Total</span></div>
    `;
  }

  if (orders.length === 0) {
    list.innerHTML = `<p class="empty-state">No orders found.</p>`;
    return;
  }

  list.innerHTML = orders.map(o => {
    const items = (o.items || []).map(i => `${escapeHtml(i.name)} ×${i.qty}`).join(", ");
    const actions = orderActions(o);
    return `
      <article class="order-card" data-id="${escapeHtml(o.id)}">
        <div class="order-card-header">
          <div>
            <strong class="order-id">#${escapeHtml(o.id)}</strong>
            ${statusBadge(o.status)}
          </div>
          <span class="order-time">${escapeHtml((o.created_at || o.date || "").slice(0, 16).replace("T", " "))}</span>
        </div>
        <div class="order-card-body">
          <p><strong>${escapeHtml(o.name || "")}</strong> · ${escapeHtml(o.studentId || "")}</p>
          <p>${escapeHtml(o.orderType || "")} · ${escapeHtml(o.payment || "cash")} · ₱${Number(o.total || 0).toFixed(2)}</p>
          <p class="order-items">${items}</p>
          ${o.notes ? `<p class="order-notes">Note: ${escapeHtml(o.notes)}</p>` : ""}
        </div>
        <div class="order-card-actions">${actions}</div>
      </article>`;
  }).join("");
}

function orderActions(o) {
  const s = o.status || "awaiting-payment";
  const id = o.id;
  let btns = "";
  if (s === "awaiting-payment") {
    btns += `<button class="btn btn-primary btn-sm" onclick="setStatus('${id}','preparing')">Accept &amp; Prepare</button>`;
    btns += `<button class="btn btn-sm" onclick="setStatus('${id}','denied')">Deny</button>`;
  } else if (s === "preparing") {
    btns += `<button class="btn btn-primary btn-sm" onclick="setStatus('${id}','ready')">Mark Ready</button>`;
    btns += `<button class="btn btn-sm" onclick="setStatus('${id}','cancelled')">Cancel</button>`;
  } else if (s === "ready") {
    btns += `<button class="btn btn-primary btn-sm" onclick="setStatus('${id}','completed')">Complete</button>`;
    btns += `<button class="btn btn-sm" onclick="setStatus('${id}','no-show')">No-show</button>`;
  }
  return btns;
}

function setStatus(id, status) {
  if (!CB.updateOrderStatus(id, status)) {
    showToast("Could not update order");
    return;
  }
  showToast("Order #" + id + " → " + (STATUS_LABELS[status] || status));
  renderOrders();
}

/* ---------- Inventory ---------- */
function renderInventory() {
  const list = document.getElementById("inventory-list");
  if (!list) return;
  const menu = CB.getMenu(true);
  const inv = CB.getInventory();

  list.innerHTML = `
    <div class="inventory-table-wrap">
      <table class="inventory-table">
        <thead>
          <tr><th>Item</th><th>Category</th><th>Stock</th><th>Actions</th></tr>
        </thead>
        <tbody>
          ${menu.map(item => {
            const stock = Number(inv[item.id] || 0);
            return `
              <tr data-id="${escapeHtml(item.id)}">
                <td>${escapeHtml(item.name)}</td>
                <td>${escapeHtml(item.category || "")}</td>
                <td>
                  <input type="number" class="stock-input" min="0" value="${stock}" data-id="${escapeHtml(item.id)}" style="width:5rem">
                </td>
                <td>
                  <button class="btn btn-sm" onclick="adjustStock('${escapeHtml(item.id)}', 10)">+10</button>
                  <button class="btn btn-sm" onclick="adjustStock('${escapeHtml(item.id)}', -10)">−10</button>
                  <button class="btn btn-primary btn-sm" onclick="saveStock('${escapeHtml(item.id)}')">Save</button>
                </td>
              </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
}

function adjustStock(id, delta) {
  const input = document.querySelector(`.stock-input[data-id="${id}"]`);
  if (!input) return;
  let v = parseInt(input.value, 10) || 0;
  v = Math.max(0, v + delta);
  input.value = v;
}

function saveStock(id) {
  const input = document.querySelector(`.stock-input[data-id="${id}"]`);
  if (!input) return;
  const inv = CB.getInventory();
  inv[id] = Math.max(0, parseInt(input.value, 10) || 0);
  CB.saveInventory(inv);
  showToast("Stock updated for " + id);
}

/* ---------- Menu management ---------- */
function renderMenuManage() {
  const list = document.getElementById("menu-manage-list");
  if (!list) return;
  const menu = CB.getMenu(true);

  list.innerHTML = menu.map(item => {
    const active = item.available !== false && item.deleted !== true;
    return `
      <article class="menu-manage-card ${active ? "" : "inactive"}">
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <span class="price">₱${Number(item.price).toFixed(2)}</span>
          <span class="cat">${escapeHtml(item.category || "")}</span>
          ${active ? "" : '<span class="badge-inactive">Inactive</span>'}
        </div>
        <div class="menu-manage-actions">
          <button class="btn btn-sm" onclick="editMenuItem('${escapeHtml(item.id)}')">Edit</button>
          ${active
            ? `<button class="btn btn-sm" onclick="toggleMenuItem('${escapeHtml(item.id)}', false)">Deactivate</button>`
            : `<button class="btn btn-sm" onclick="toggleMenuItem('${escapeHtml(item.id)}', true)">Restore</button>`
          }
        </div>
      </article>`;
  }).join("") || `<p class="empty-state">No menu items.</p>`;
}

function toggleMenuItem(id, active) {
  const menu = CB.getMenu(true);
  const item = menu.find(m => m.id === id);
  if (!item) return;
  item.available = active;
  item.deleted = !active;
  CB.saveMenu(menu);
  showToast(active ? "Item restored" : "Item deactivated");
  renderMenuManage();
}

function editMenuItem(id) {
  const menu = CB.getMenu(true);
  const item = menu.find(m => m.id === id) || {
    id: "", name: "", description: "", price: 0, category: "meals", image: "", tags: [], available: true
  };
  const isNew = !id;

  const name = prompt("Item name:", item.name || "");
  if (name == null || !name.trim()) return;
  const priceStr = prompt("Price (₱):", String(item.price || 0));
  if (priceStr == null) return;
  const price = parseFloat(priceStr) || 0;
  const category = prompt("Category (meals, drinks, biscuits, chips, ice-cream, school-supply, bread):", item.category || "meals") || "meals";
  const description = prompt("Description:", item.description || "") || "";

  let finalId = item.id;
  if (isNew) {
    finalId = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-4);
  }

  const newItem = {
    id: finalId,
    name: name.trim(),
    description,
    price,
    emoji: item.emoji || "",
    image: item.image || "",
    category: category.trim().toLowerCase(),
    tags: Array.isArray(item.tags) ? item.tags : [],
    available: true,
    deleted: false
  };

  if (isNew) {
    menu.push(newItem);
    const inv = CB.getInventory();
    inv[finalId] = 50;
    CB.saveInventory(inv);
  } else {
    const idx = menu.findIndex(m => m.id === id);
    if (idx >= 0) menu[idx] = { ...menu[idx], ...newItem };
  }
  CB.saveMenu(menu);
  showToast(isNew ? "Item added" : "Item updated");
  renderMenuManage();
}

/* ---------- Sales ---------- */
function renderSales() {
  const list = document.getElementById("sales-list");
  const summary = document.getElementById("sales-summary");
  if (!list) return;

  const completed = CB.getOrders().filter(o => o.status === "completed").slice().reverse();
  const totalRevenue = completed.reduce((s, o) => s + (Number(o.total) || 0), 0);

  if (summary) {
    summary.innerHTML = `
      <div class="stat-card"><span class="stat-value">${completed.length}</span><span class="stat-label">Completed</span></div>
      <div class="stat-card"><span class="stat-value">₱${totalRevenue.toFixed(2)}</span><span class="stat-label">Revenue</span></div>
    `;
  }

  if (completed.length === 0) {
    list.innerHTML = `<p class="empty-state">No completed sales yet.</p>`;
    return;
  }

  list.innerHTML = completed.map(o => `
    <article class="order-card">
      <div class="order-card-header">
        <strong>#${escapeHtml(o.id)}</strong>
        <span>₱${Number(o.total || 0).toFixed(2)}</span>
      </div>
      <div class="order-card-body">
        <p>${escapeHtml(o.name || "")} · ${escapeHtml(o.studentId || "")}</p>
        <p>${escapeHtml((o.created_at || o.date || "").slice(0, 16).replace("T", " "))}</p>
        <p class="order-items">${(o.items || []).map(i => escapeHtml(i.name) + " ×" + i.qty).join(", ")}</p>
      </div>
    </article>
  `).join("");
}

/* ---------- Boot ---------- */
document.addEventListener("DOMContentLoaded", () => {
  // Protect staff pages (except login & display)
  const path = location.pathname || "";
  const isLogin = path.includes("login.html");
  const isDisplay = path.includes("display.html");

  if (!isLogin && !isDisplay) {
    const user = CB.requireStaff(false);
    if (!user) return;
    applyStaffUI(user);

    // manager-only pages
    if (path.includes("menu.html") || path.includes("sales.html")) {
      if (user.role !== "manager") {
        location.replace("orders.html");
        return;
      }
    }
  }

  // Seed data
  CB.getMenu();
  CB.getInventory();

  // Page-specific init
  if (document.getElementById("orders-list")) {
    renderOrders();
    document.getElementById("order-search")?.addEventListener("input", renderOrders);
    document.getElementById("order-status-filter")?.addEventListener("change", renderOrders);
    // auto-refresh every 5s
    setInterval(renderOrders, 5000);
  }
  if (document.getElementById("inventory-list")) {
    renderInventory();
  }
  if (document.getElementById("menu-manage-list")) {
    renderMenuManage();
    document.getElementById("btn-add-item")?.addEventListener("click", () => editMenuItem(""));
  }
  if (document.getElementById("sales-list")) {
    renderSales();
  }
});
