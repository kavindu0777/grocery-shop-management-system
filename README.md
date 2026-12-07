# Nandasiri Stores - Grocery Shop Management System

React (client) + Node.js/Express (server) + MySQL.

| Folder | What | 
|---|---|---|
| `database/` | `schema.sql` (tables) and `seed.sql` (test data) | 
| `docs/` | `api.md` - the agreement between client and server | 
| `server/` | the API, finished and tested (`npm test`) | 
| `client/` | the React app - one folder per page | |

---

## 1. First-time setup (do this once, about 15 minutes)

You need: **Node.js 20+**, **MySQL 8** (or XAMPP), **Git**, **VS Code**.

```
git clone <repo link>
cd grocery
```

### Server
```
cd server
npm install
copy .env.example .env
```
Open `server/.env` in VS Code and set **your own** MySQL password:
```
DB_PASSWORD=your_mysql_password
JWT_SECRET=any-long-random-text
CORS_ORIGIN=http://localhost:5173
```
Then:
```
npm run db:reset      creates the database + test data
npm test              must say: pass 12
npm run dev           leave this terminal open
```
Check: http://localhost:5000/api/health shows `{"ok":true}`

### Client (open a SECOND terminal)
```
cd client
npm install
npm run dev
```
Open http://localhost:5173 and log in with **owner / admin123**.
Every page should show a green "API check" line.

### Common problems
| Error | Fix |
|---|---|
| `Access denied ... (using password: NO)` | `server/.env` missing or `DB_PASSWORD` empty. File must be named exactly `.env` (not `.env.txt`), saved as UTF-8. |
| `Access denied ... (using password: YES)` | Wrong MySQL password. |
| Red "Cannot reach the server" in the app | Server terminal is not running `npm run dev`. |
| CORS error in the browser console (F12) | `CORS_ORIGIN=http://localhost:5173` missing in `server/.env`. Restart the server. |
| Dashboard shows Rs. 0.00 | Normal - test data is October 2026. Pick 01/10/2026 - 31/10/2026. |

---

## 2. Who builds what

| Person | Pages (folder in `client/src/pages/`) | UI document images |
|---|---|---|
| Leader | Dashboard (done), server, database, reviews | 2 |
| Gayan | `Purchases/`, `Inventory/`, `Suppliers/` | 3-10 |
| Kumditha | `Customers/`, `Reports/`, credit part of `Sales/` | 11-13, 15-17, Reports |
| Shenal | `Sales/` (the bill) | 14 |

Before you start, read **`client/src/HOW-TO-BUILD-A-PAGE.md`** and look at
`client/src/pages/Dashboard/` - it is a finished page to copy from.

**Golden rules**
1. Edit **only your own page folder**. 
2. Talk to the server only through `api` from `src/api.js`. Never `fetch`.
3. Field names exactly as in `docs/api.md`. The server calculates totals, stock, balances and statuses - not the page.
4. Colours only from `styles/theme.css` (`var(--primary)` ...). No `#hex` in page CSS.
5. Never commit `.env` and never commit `USE_MOCK = true`.

---

## 3. Git - how we work (so we never overwrite each other)

Everyone works on their **own branch**, never directly on `main`.

**Start (once):**
```
git checkout -b (use your own name)
```



## 4. Test data (from `database/seed.sql`)

- Login: `owner` / `admin123`
- Milk Powder (Anchor) 400g has stock **-3** (sold before purchase entered) -> must show red / Out of Stock
- Tea loose is **Low Stock**
- Bill **BILL-005** is cancelled -> must be ignored in all totals
- Kamal owes **310**, Nimal owes **5600**, Sunil has no purchases
- To start again with clean test data: `cd server` then `npm run db:reset`
