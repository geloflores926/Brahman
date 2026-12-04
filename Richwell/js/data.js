/**
 * Campus Bites – pure client-side data layer (localStorage)
 * Works on GitHub Pages (static HTML/CSS/JS only)
 */

const CB = {
  KEYS: {
    MENU: "campusBitesManagedMenu",
    INVENTORY: "campusBitesInventory",
    ORDERS: "campusBitesOrders",
    SEQ: "campusBitesOrderSeq",
    STAFF: "campusBitesStaffSession",
    MENU_VERSION: "campusBitesMenuVersion"
  },

  MENU_VERSION: "2026-12-static",

  /* Default menu (seeded on first visit) */
  DEFAULT_MENU: [
    { id: "egg-rice", name: "Egg with Rice", description: "Fried egg served with steamed rice.", price: 40, emoji: "", image: "images/products/egg-rice.jpg", category: "meals", tags: ["popular"], available: true },
    { id: "siomai-rice", name: "Siomai with Rice", description: "Siomai served with steamed rice.", price: 50, emoji: "", image: "images/products/siomai-rice.jpg", category: "meals", tags: ["popular"], available: true },
    { id: "skyflakes", name: "Skyflakes", description: "Classic Filipino cracker biscuits.", price: 15, emoji: "", image: "images/products/skyflakes.jpg", category: "biscuits", tags: [], available: true },
    { id: "fita", name: "Fita", description: "Salty round biscuit snack.", price: 12, emoji: "", image: "images/products/fita.jpg", category: "biscuits", tags: [], available: true },
    { id: "bottled-water", name: "Bottled Water", description: "Purified drinking water.", price: 20, emoji: "", image: "images/products/bottled-water.jpg", category: "drinks", tags: [], available: true },
    { id: "pepsi", name: "Pepsi", description: "Chilled Pepsi cola.", price: 30, emoji: "", image: "images/products/pepsi.jpg", category: "drinks", tags: ["popular"], available: true },
    { id: "mountain-dew", name: "Mountain Dew", description: "Chilled Mountain Dew.", price: 30, emoji: "", image: "images/products/mountain-dew.jpg", category: "drinks", tags: [], available: true },
    { id: "chippy", name: "Chippy", description: "Crunchy corn chips.", price: 18, emoji: "", image: "images/products/chippy.jpg", category: "chips", tags: [], available: true },
    { id: "chicharon", name: "Chicharon", description: "Crispy pork crackling.", price: 30, emoji: "", image: "images/products/chicharon.jpg", category: "chips", tags: [], available: true },
    { id: "ice-cream-cups", name: "Ice Cream Cups", description: "Creamy ice cream in a cup.", price: 35, emoji: "", image: "images/products/ice-cream-cups.jpg", category: "ice-cream", tags: ["popular"], available: true },
    { id: "popsicles", name: "Popsicles", description: "Frozen popsicle treats.", price: 20, emoji: "", image: "images/products/popsicles.jpg", category: "ice-cream", tags: [], available: true },
    { id: "ballpen", name: "Ballpen", description: "Standard blue or black ballpen.", price: 10, emoji: "", image: "images/products/ballpen.jpg", category: "school-supply", tags: [], available: true },
    { id: "notebook", name: "Notebook", description: "80-leaf ruled notebook.", price: 25, emoji: "", image: "images/products/notebook.jpg", category: "school-supply", tags: [], available: true },
    { id: "pandesal", name: "Pandesal", description: "Soft Filipino bread rolls.", price: 8, emoji: "", image: "images/products/pandesal.jpg", category: "bread", tags: ["popular"], available: true },
    { id: "ensaymada", name: "Ensaymada", description: "Sweet soft bread with cheese.", price: 20, emoji: "", image: "images/products/ensaymada.jpg", category: "bread", tags: [], available: true }
  ],

  /* Demo staff accounts (client-side only – not secure) */
  STAFF_ACCOUNTS: {
    manager: { password: "manager123", role: "manager", label: "Manager" },
    staff1:  { password: "staff1123",  role: "staff",   label: "Staff 1" },
    staff2:  { password: "staff2123",  role: "staff",   label: "Staff 2" }
  },

  /* ---------- helpers ---------- */
  _read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },

  _write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },

  /* ---------- Menu ---------- */
  getMenu(includeInactive = false) {
    let menu = this._read(this.KEYS.MENU, null);
    if (!Array.isArray(menu) || menu.length === 0) {
      menu = this.DEFAULT_MENU.map(m => ({ ...m }));
      this._write(this.KEYS.MENU, menu);
      this._write(this.KEYS.MENU_VERSION, this.MENU_VERSION);
    }
    if (!includeInactive) {
      return menu.filter(m => m.available !== false && m.deleted !== true);
    }
    return menu;
  },

  saveMenu(menu) {
    return this._write(this.KEYS.MENU, menu);
  },

  /* ---------- Inventory ---------- */
  getInventory() {
    let inv = this._read(this.KEYS.INVENTORY, null);
    if (!inv || typeof inv !== "object" || Array.isArray(inv)) {
      inv = {};
      this.getMenu(true).forEach(item => {
        inv[item.id] = 50;
      });
      this._write(this.KEYS.INVENTORY, inv);
    }
    // ensure every menu item has a stock entry
    this.getMenu(true).forEach(item => {
      if (!Number.isFinite(Number(inv[item.id])) || Number(inv[item.id]) < 0) {
        inv[item.id] = 50;
      }
    });
    return inv;
  },

  saveInventory(inv) {
    return this._write(this.KEYS.INVENTORY, inv);
  },

  /* ---------- Orders ---------- */
  getOrders() {
    const orders = this._read(this.KEYS.ORDERS, []);
    return Array.isArray(orders) ? orders : [];
  },

  saveOrders(orders) {
    return this._write(this.KEYS.ORDERS, Array.isArray(orders) ? orders : []);
  },

  nextOrderId() {
    let seq = this._read(this.KEYS.SEQ, 1000);
    if (typeof seq !== "number") seq = 1000;
    seq = seq + 1;
    if (seq > 9999) seq = 1001;
    this._write(this.KEYS.SEQ, seq);
    return String(seq);
  },

  /**
   * Place an order (student)
   * returns { ok: true, id, order } or { ok: false, error }
   */
  placeOrder(meta, rawItems) {
    const menu = this.getMenu(false);
    const menuMap = {};
    menu.forEach(m => { menuMap[m.id] = m; });

    const lines = [];
    const idQty = {};
    let total = 0;

    for (const row of rawItems) {
      const id = String(row.id || "");
      const qty = Math.max(1, parseInt(row.qty || row.quantity || 1, 10));
      if (!id || !menuMap[id]) continue;
      const item = menuMap[id];
      const price = Number(item.price) || 0;
      const sub = price * qty;
      total += sub;
      lines.push({
        id,
        name: item.name,
        price,
        qty,
        subtotal: sub
      });
      idQty[id] = (idQty[id] || 0) + qty;
    }

    if (lines.length === 0) {
      return { ok: false, error: "No valid items" };
    }

    // stock check + decrement
    const inv = this.getInventory();
    for (const [id, qty] of Object.entries(idQty)) {
      if ((inv[id] || 0) < qty) {
        return { ok: false, error: "Insufficient stock for one or more items" };
      }
    }
    for (const [id, qty] of Object.entries(idQty)) {
      inv[id] = (inv[id] || 0) - qty;
    }
    this.saveInventory(inv);

    const id = this.nextOrderId();
    const now = new Date().toISOString();
    const order = {
      ...meta,
      id,
      items: lines,
      total: Math.round(total * 100) / 100,
      status: "awaiting-payment",
      created_at: now,
      date: now
    };

    const orders = this.getOrders();
    orders.push(order);
    this.saveOrders(orders);

    return { ok: true, id, order };
  },

  updateOrderStatus(id, status) {
    const orders = this.getOrders();
    const terminal = ["cancelled", "denied", "completed", "no-show"];
    let found = false;

    for (const o of orders) {
      if (String(o.id) === String(id)) {
        const prev = String(o.status || "awaiting-payment").toLowerCase();
        // restore stock when cancelling / denying / no-show
        if (["cancelled", "denied", "no-show"].includes(status) && !terminal.includes(prev)) {
          const inv = this.getInventory();
          (o.items || []).forEach(it => {
            const iid = String(it.id || "");
            const qty = parseInt(it.qty || 0, 10);
            if (iid && qty > 0) inv[iid] = (inv[iid] || 0) + qty;
          });
          this.saveInventory(inv);
        }
        o.status = status;
        found = true;
        break;
      }
    }
    if (found) this.saveOrders(orders);
    return found;
  },

  /* ---------- Staff auth (client-side only) ---------- */
  getStaffSession() {
    try {
      const raw = sessionStorage.getItem(this.KEYS.STAFF);
      if (!raw) return null;
      const u = JSON.parse(raw);
      if (!u || !u.username || !u.role) return null;
      return u;
    } catch {
      return null;
    }
  },

  attemptLogin(username, password) {
    const u = String(username || "").toLowerCase().trim();
    const p = String(password || "");
    const account = this.STAFF_ACCOUNTS[u];
    if (!account || account.password !== p) return false;
    const session = {
      username: u,
      role: account.role,
      label: account.label
    };
    try {
      sessionStorage.setItem(this.KEYS.STAFF, JSON.stringify(session));
    } catch {}
    return true;
  },

  staffLogout() {
    try {
      sessionStorage.removeItem(this.KEYS.STAFF);
    } catch {}
  },

  requireStaff(managerOnly = false) {
    const user = this.getStaffSession();
    if (!user) {
      location.replace("login.html");
      return null;
    }
    if (managerOnly && user.role !== "manager") {
      location.replace("orders.html");
      return null;
    }
    return user;
  }
};

// Expose globally
window.CB = CB;
