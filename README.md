# Campus Bites – Static Demo (HTML / CSS / JS)

Pure front-end version of the Richwell Colleges cafeteria ordering system.  
Works on **GitHub Pages** (no PHP, no server, no database).

## How to run

1. Upload the whole folder to a GitHub repository.
2. Enable **GitHub Pages** (Settings → Pages → Deploy from branch → `/root` or `/docs`).
3. Open the site URL.

Or just open `index.html` in a browser (some browsers restrict `localStorage` on `file://` — use a simple local server if needed: `npx serve .`).

## Features

| Portal | Features |
|--------|----------|
| **Student Kiosk** | Enter name + student number, choose Dine-in / Take-out, browse menu, add to cart, place order |
| **Staff Panel** | Login, view/manage orders, update inventory, menu management (manager), sales history, digital display screen |

## Demo staff accounts

| Username | Password   | Role    |
|----------|------------|---------|
| manager  | manager123 | Manager |
| staff1   | staff1123  | Staff   |
| staff2   | staff2123  | Staff   |

## Important limitations (static version)

- All data is stored in the **browser’s localStorage**.
- Orders placed on one device are only visible to staff on the **same browser**.
- There is no real server-side security. Login is client-side only (fine for a school demo / prototype).
- Clearing browser data resets menu, inventory, and orders.

## File structure

```
campus-bites-static/
├── index.html
├── css/styles.css
├── images/
│   ├── richwell-shield.png
│   └── products/…
├── js/
│   ├── data.js      ← shared localStorage data layer
│   ├── script.js    ← student kiosk
│   └── staff.js     ← staff panel
├── student/
│   ├── menu.html
│   └── cart.html
└── staff/
    ├── login.html
    ├── orders.html
    ├── inventory.html
    ├── menu.html
    ├── sales.html
    └── display.html
```

## Original PHP version

The original project used PHP + JSON files (or MySQL). This static conversion keeps the same UI and workflow so it can be hosted on GitHub Pages.
