# API contract - Nandasiri Stores

This file is the agreement between the backend (leader) and the three UI
members. **The UI builds against these shapes with mock data first** and
switches to the real API when the endpoint is ready (`USE_MOCK` in
`client/src/api.js`).

**Changing an endpoint = edit this file first, then tell the team.**
If this file and a UI picture disagree, follow the UI document's text, then
tell the leader so this file can be fixed.

Version: draft 1. Test data comes from `database/seed.sql`.

---

## 0. Conventions

| Topic | Rule |
|---|---|
| Base URL | `http://localhost:5000/api` |
| Format | JSON in, JSON out. Field names are camelCase. |
| Login | Every route except `POST /auth/login` needs the header `Authorization: Bearer <token>`. No token or a bad token returns `401 { "error": "Not logged in" }`. |
| Money | JSON **numbers** with 2 decimals, e.g. `70` or `1250.5`. Never strings. (Server: `decimalNumbers: true` in the mysql2 pool.) |
| Quantity | JSON numbers, up to 3 decimals, e.g. `0.25`. |
| Dates | `"YYYY-MM-DD"`. Date and time: `"YYYY-MM-DD HH:mm:ss"`. |
| Errors | `400 { "error": "Amount Paid cannot be more than the total" }` for a rule that was broken, `404` for an unknown id, `409` when the action is not allowed in the current state. The UI shows `error` to the user as it is. |
| Lists | Plain arrays, newest first unless stated otherwise. |
| Calculated by the server, never by the UI | stock, balances, totals, statuses, profit, auto numbers. The UI may show a live preview while typing, but the saved values come from the server's answer. |

**Statuses** (always calculated, never stored)
- Purchase: `"Paid"`, `"Partially Paid"`, `"Not Paid"`
- Item: `"In Stock"`, `"Low Stock"` (stock below the alert), `"Out of Stock"` (stock 0 or below)
- Customer: `owes` is `true` when the outstanding balance is above 0.00. A balance of 0.00 means the customer owes nothing.

**Auto numbers:** `SUP-001`, `ITM-001`, `CUS-001`, `INV-001`, `BILL-001`. Nobody types these.

---

## 1. Auth (UI owner: Kumditha, shared login page)

### POST /auth/login
Sends: `{ "username": "owner", "password": "admin123" }`
Returns: `{ "token": "eyJ...", "user": { "id": 1, "username": "owner", "fullName": "Owner" } }`
Errors: `401 { "error": "Wrong username or password" }`

### GET /auth/me
Returns: `{ "id": 1, "username": "owner", "fullName": "Owner" }`

---

## 2. Dashboard (UI owner: Kumditha)

### GET /dashboard?from=2026-10-01&to=2026-10-28
`from` and `to` are the selected date or date range (a single date: both the same).

Returns:
```json
{
  "totalSales": 8250,
  "totalPurchases": 314900,
  "profit": 1245,
  "customerDue": 5910,
  "billCount": 4,
  "purchaseCount": 5,
  "purchaseUnpaid": 152400,
  "profitMargin": 15.1,
  "customersWhoOwe": 2,
  "noCostItems": [],
  "graph": [
    { "date": "2026-10-20", "sales": 840, "purchases": 0 },
    { "date": "2026-10-21", "sales": 910, "purchases": 0 }
  ],
  "lowStock": [
    { "id": 8, "code": "ITM-008", "name": "Tea (Zesta) loose", "unit": "kg", "stockQty": 10, "lowStockAlert": 12 },
    { "id": 10, "code": "ITM-010", "name": "Milk Powder (Anchor) 400g", "unit": "packet", "stockQty": -3, "lowStockAlert": 10 }
  ]
}
```
Rules:
- `totalSales`: sum of bill totals in the range, **cancelled bills excluded**.
- `totalPurchases`: sum of purchase totals in the range, cancelled purchases excluded.
- `profit` = for every item sold in the range, `(unitPrice - costPrice) x quantityBase`, added together. `costPrice` is the buying price **saved on the sale line when the sale was completed**.
- `customerDue`: total outstanding of all customers **right now**. It ignores `from` and `to`.
- `lowStock`: active items where `stockQty < lowStockAlert` **or** `stockQty <= 0`. It also ignores the date.
- `graph`: one entry per day in the range that has sales or purchases.
- Card explanations (shown under each card):
  - `billCount`: active bills in the range. `purchaseCount`: active purchases in the range.
  - `purchaseUnpaid`: what is still unpaid to suppliers for the purchases in the range.
  - `profitMargin`: `profit / totalSales x 100`, 1 decimal (`0` when there are no sales).
  - `customersWhoOwe`: customers with a balance above 0.00 right now (ignores the dates).
  - `noCostItems`: `[{ code, name }]` of items sold in the range with `costPrice` 0 (sold before any purchase was entered). Their whole selling price counts as profit, so the UI shows a warning.

---

## 3. Suppliers (UI owner: Gayan)

### GET /suppliers?search=prima
Returns:
```json
[ { "id": 2, "code": "SUP-002", "name": "Prima Lanka", "contactPerson": "Ms. Fernando",
    "phone": "0712345678", "outstanding": 0 } ]
```
`outstanding` = what the shop still owes this supplier (not in the current picture, the UI may ignore it).

### POST /suppliers
Sends: `{ "name": "Maliban Lanka", "contactPerson": "Mr. Dias", "phone": "0771234567" }`
Returns: the new supplier (same shape as above, with the generated `code`).
Rules: `name` and `phone` required; `name` must be unique (`400` otherwise).

### PUT /suppliers/:id
Sends: `{ "name": "Maliban Lanka", "contactPerson": "Mr. Dias", "phone": "0771234567" }` (same as POST)
Returns: the updated supplier.
Rules: same as POST. The `code` (SUP-001) never changes. `404` if the supplier does not exist.

---

## 4. Items / Inventory (UI owner: Gayan)

Item rules (from the UI document):
- Each item has **one unit** (`kg`, `L`, `pcs`, `bottle`, `packet`), chosen when the item is added and never changed.
- Each item has a **main supplier**, set when it is first added from a purchase.
- The same product sold packed **and** loose is **two items**.
- Stock changes only when a purchase is saved or a sale is completed, never by editing an item. Stock can go **below 0**.

### GET /items?search=rice&supplierId=1&status=low
`search`: name or item code. `supplierId`: main supplier. `status`: `in`, `low` or `out`. All optional.
Returns:
```json
[ { "id": 1, "code": "ITM-001", "name": "Rice (Lanka)", "supplierId": 1, "supplierName": "Lanka Distributors",
    "unit": "kg", "buyingPrice": 240, "sellingPrice": 280, "stockQty": 197.75,
    "lowStockAlert": 50, "status": "In Stock" } ]
```
(Used by Inventory, the Add Purchase dropdown, and the Sales search. The dropdown in Add Purchase shows **all** items.)

### POST /items   (Add New Item, opened from Add New Purchase)
Sends: `{ "name": "Salt (Lanka)", "unit": "kg", "lowStockAlert": 10, "supplierId": 1 }`
`supplierId` is the supplier selected in the purchase.
Returns: the new item (`code` generated, `stockQty` 0, prices 0).
Rules: `name` unique; `unit` required and one of the five units.

### PUT /items/:id   (Edit Item)
Sends: `{ "sellingPrice": 290, "lowStockAlert": 60 }`
Returns: the updated item.
Rules: **only** these two fields. Name, supplier, unit and stock cannot be edited (`400` if sent).

---

## 5. Purchases (UI owner: Gayan)

### GET /purchases?from=2026-10-01&to=2026-10-31&supplierId=1&search=INV-00
`search` matches the invoice number. All filters optional.
Returns:
```json
[ { "id": 1, "invoiceNo": "INV-001", "supplierId": 1, "supplierName": "Lanka Distributors",
    "purchaseDate": "2026-10-01", "itemCount": 3, "totalAmount": 104000,
    "paidAmount": 80000, "remainingAmount": 24000, "status": "Partially Paid",
    "recordStatus": "active" } ]
```
`recordStatus` is `"active"` or `"cancelled"`. Cancelled purchases are shown greyed out.

### GET /purchases/next-invoice
Returns: `{ "invoiceNo": "INV-006" }`. Only a preview for the Add New Purchase popup; the real number is given when the purchase is saved.

### POST /purchases   (Save Purchase)
Sends:
```json
{ "supplierId": 1, "purchaseDate": "2026-10-28", "notes": "Monthly stock", "amountPaid": 5000,
  "items": [ { "itemId": 1, "quantity": 50, "unitPrice": 240, "sellingPrice": 280 } ] }
```
Returns: `{ "id": 6, "invoiceNo": "INV-006", "totalAmount": 12000, "paidAmount": 5000, "remainingAmount": 7000, "status": "Partially Paid" }`
Rules:
- At least one item; `quantity` > 0; no item twice in one purchase.
- Line total = `quantity x unitPrice` (2 decimals); total = sum of lines. The server calculates both.
- `0 <= amountPaid <= total`. If `amountPaid` > 0 it is saved as the first payment (dated `purchaseDate`).
- Stock of each item goes **up** by `quantity`. The item's buying price and selling price are updated to `unitPrice` and `sellingPrice`.
- `purchaseDate` defaults to today in the UI and can be changed.
- All of it is saved in **one transaction**.

### GET /purchases/:id   (Purchase Details popup)
Returns:
```json
{ "id": 1, "invoiceNo": "INV-001", "supplierName": "Lanka Distributors", "purchaseDate": "2026-10-01",
  "notes": "Monthly stock", "recordStatus": "active", "status": "Partially Paid",
  "totalAmount": 104000, "paidAmount": 80000, "remainingAmount": 24000,
  "items": [ { "itemId": 1, "code": "ITM-001", "name": "Rice (Lanka)", "unit": "kg",
               "quantity": 200, "unitPrice": 240, "lineTotal": 48000 } ],
  "payments": [ { "id": 1, "paymentDate": "2026-10-01", "amount": 60000 },
                { "id": 2, "paymentDate": "2026-10-15", "amount": 20000 } ] }
```

### POST /purchases/:id/payments   (Settle Payment)
Sends: `{ "amount": 24000, "paymentDate": "2026-10-28" }` (`paymentDate` optional, default today)
Returns: the same shape as `GET /purchases/:id`.
Rules: `amount` > 0 and **not more than** `remainingAmount`; a cancelled purchase cannot be paid (`409`).

### POST /purchases/:id/cancel   (Cancel Purchase, the "⋮" menu)
Sends: nothing.
Returns: the same shape as `GET /purchases/:id` with `recordStatus: "cancelled"`.
Rules: allowed **only if no payment has been recorded** (`409` otherwise). Stock of each item goes **down** by what the purchase added (it may go below 0). A cancelled purchase is ignored in totals, balances and reports.

---

## 6. Customers (UI owner: Kumditha)

### GET /customers?search=nimal&owes=true
`owes=true` shows only customers with a balance above 0. Both filters optional.
Returns:
```json
{ "cards": { "creditCustomers": 4, "customersWhoOwe": 2, "totalOutstanding": 5910 },
  "customers": [ { "id": 2, "code": "CUS-002", "name": "Nimal Fernando", "phone": "0712223344",
                   "address": "No 5, Temple Road, Matale", "outstanding": 5600,
                   "owes": true, "lastPurchase": "2026-10-22" } ] }
```
`lastPurchase` is `null` for a customer with no purchases (show "-"). The cards always count **all** customers, not just the filtered ones.

### POST /customers   (Add New Customer, used by the Customers page AND the Sales page)
Sends: `{ "name": "Ruwan Silva", "phone": "0771112233", "address": "No 3, Lake Road" }`
Returns: the new customer (same shape as a row above, `outstanding` 0).
Rules: `name` and `phone` required. A new customer appears on the Customers page with 0.00.

### GET /customers/:id   (Customer Details popup)
Returns:
```json
{ "id": 1, "code": "CUS-001", "name": "Kamal Perera", "phone": "0771112233", "address": "No 12, Main Street, Kandy",
  "outstanding": 310,
  "creditBills": [ { "billNo": "BILL-002", "date": "2026-10-21", "billTotal": 910, "paidAtSale": 400, "creditAmount": 510 } ],
  "payments": [ { "id": 1, "paymentDate": "2026-10-25", "amount": 200 } ] }
```
`creditBills` lists active bills where part of the amount was left unpaid. The UI shows credit bills and payments together, newest first.

### POST /customers/:id/payments   (Record Payment)
Sends: `{ "amount": 310, "paymentDate": "2026-10-28" }` (`paymentDate` optional, default today)
Returns: the same shape as `GET /customers/:id`.
Rules: `amount` > 0 and **not more than** the current `outstanding` (`400`). Credit is a **running balance**, not matched to one bill.

---

## 7. Sales (UI owners: Shenal for the bill, Kumditha for the credit part)

How quantity and units work:
- An item counted in **kg** can be sold in `kg` or `g`; an item counted in **L** in `L` or `ml`. Other units have no choice.
- The server converts: `quantityBase = quantity / 1000` for `g` and `ml`, otherwise `quantityBase = quantity`. Stock goes down by `quantityBase`, in the item's own unit.
- The unit price is always **per item unit** (per kg, per L, per packet).
- Example: Rice, 280 per kg, sold as 250 g -> `quantityBase` 0.25 -> line total 70.00, stock down 0.25 kg.

### GET /sales/next-bill
Returns: `{ "billNo": "BILL-006" }` (preview only).

### POST /sales   (Complete Sale)
Sends:
```json
{ "customerId": 1, "amountPaid": 400,
  "items": [ { "itemId": 1, "quantity": 250, "unit": "g" },
             { "itemId": 5, "quantity": 1, "unit": "bottle" } ] }
```
For a normal bill, send `"customerId": null` and `amountPaid` equal to the total.
Returns:
```json
{ "id": 6, "billNo": "BILL-006", "totalAmount": 550, "amountPaid": 400, "balance": 150, "customerOutstanding": 460 }
```
`customerOutstanding` is the customer's total balance after this sale (`null` for a normal bill).
Rules:
- At least one item; `quantity` > 0; `unit` must be allowed for that item (`400` otherwise).
- The server takes the item's **current selling price** and saves the item's **current buying price as `costPrice`** on the sale line (needed for profit).
- With no customer: `amountPaid` must equal the total. With a customer: `0 <= amountPaid <= total`; the unpaid part is added to the customer's balance.
- A sale is **allowed when stock is 0 or below**; stock simply goes negative until the purchase is entered. No warning is needed from the server.
- Saved in **one transaction**: bill, lines, stock, balance.
- Clear Bill (empty the screen) is **UI only**. Nothing is sent to the server.

### GET /sales?date=2026-10-22   (Sales History, right side)
Returns:
```json
{ "bills": [ { "id": 3, "billNo": "BILL-003", "time": "11:00", "quantity": 10.5, "totalAmount": 5600, "status": "active" } ],
  "summary": { "bills": 1, "quantity": 10.5, "totalAmount": 5600 } }
```
Cancelled bills are listed with `status: "cancelled"` but **not counted** in `summary`.

### GET /sales/:id   (open a bill, print a bill)
Returns:
```json
{ "id": 2, "billNo": "BILL-002", "dateTime": "2026-10-21 10:30:00", "status": "active",
  "customer": { "id": 1, "code": "CUS-001", "name": "Kamal Perera" },
  "items": [ { "itemId": 1, "name": "Rice (Lanka)", "quantityEntered": 250, "unitEntered": "g",
               "unitPrice": 280, "lineTotal": 70 } ],
  "totalAmount": 910, "amountPaid": 400, "balance": 510 }
```
`customer` is `null` for a normal bill. Print Bill is done in the browser from this data.

### PUT /sales/:id   (Edit Bill)
Sends: the same body as `POST /sales` (`customerId`, `amountPaid`, `items`).
Returns: `{ id, billNo, totalAmount, amountPaid, balance, customerOutstanding }`, the same as POST.
Rules:
- The **bill number and date do not change**.
- In one transaction: the old lines' stock goes back in (stock movement `sale_cancel`), the new lines are saved, and their stock goes out (`sale`).
- Items that were already on the bill keep the **price they were sold at**. New items use today's selling price.
- Same payment rules as POST: a normal bill must be paid in full, and Amount Paid cannot be more than the total.
- `409` if the bill is cancelled. `404` if it does not exist.

### POST /sales/:id/cancel   (Cancel Bill)
Sends: nothing.
Returns: the same shape as `GET /sales/:id` with `status: "cancelled"`.
Rules: stock of every line goes **back up** by `quantityBase`; the bill's unpaid part is removed from the customer's balance; a bill that is already cancelled gives `409`.

---

## 8. Reports (UI owner: Kumditha)

### GET /reports/:type?from=2026-10-01&to=2026-10-31
`type` is one of `sales`, `purchases`, `stock`, `low-stock`, `customer-due`, `suppliers`.

Returns:
```json
{ "title": "Sales Report", "asOfToday": false, "from": "2026-10-01", "to": "2026-10-31",
  "columns": [ { "key": "date", "label": "Date" }, { "key": "billNo", "label": "Bill No" } ],
  "rows": [ { "date": "2026-10-20", "billNo": "BILL-001" } ],
  "totals": { "bills": 4, "totalAmount": 8250 } }
```
The UI draws the table from `columns` and `rows`. **Export (PDF) and Print are done in the browser** from this data; no extra endpoint.

| type | Uses the date range? | Row = | Columns (key) |
|---|---|---|---|
| `sales` | Yes | one item line on a bill | `date`, `billNo`, `customer`, `itemCode`, `itemName`, `quantity`, `unit`, `unitPrice`, `total` |
| `purchases` | Yes | one purchase | `date`, `invoiceNo`, `supplier`, `total`, `paid`, `remaining`, `status` |
| `suppliers` | Yes | one supplier | `supplier`, `purchases`, `totalPurchased`, `paid`, `remaining` |
| `stock` | **No - as of today** | one item | `code`, `name`, `supplier`, `unit`, `stockQty`, `status` |
| `low-stock` | **No - as of today** | one low or out-of-stock item | `code`, `name`, `supplier`, `unit`, `stockQty`, `lowStockAlert` |
| `customer-due` | **No - as of today** | one customer with a balance above 0 | `code`, `name`, `phone`, `outstanding`, `lastPurchase` |

For the three "as of today" reports the response has `"asOfToday": true`, `from` and `to` are ignored, and the UI disables the date picker and shows "As of today".

---

## 9. Rules for the server (leader)

All stock and balance changes go through **`server/core/`**. Nobody else writes their own.

| Function | Does |
|---|---|
| `nextNumber(conn, 'INV')` | Reads and increases `number_sequences` (with `FOR UPDATE`) and returns `INV-006`. Called inside the same transaction as the record. |
| `changeStock(conn, itemId, qty, reason, refId)` | Changes `items.stock_qty` and writes a `stock_movements` row. `qty` is positive to add, negative to remove, in the item's own unit. |
| `toBaseQuantity(item, quantity, unit)` | Validates the unit for the item and converts g -> kg, ml -> L. |

Every route that changes data follows one pattern: `BEGIN` -> check rules -> write -> `COMMIT`, and `ROLLBACK` on any error.

---

## 10. Open questions (not decided in the UI document)

Defaults are used until the team decides. Tell the leader if you change one.

1. **Can the cashier change the price on a bill?** The picture shows the price in a box. This contract uses the item's selling price and does not accept a price from the UI. If editing is wanted, add an optional `unitPrice` per line in `POST /sales`.
2. **What does "Quantity" mean in Sales History?** Bills can mix kg, g and packets. This contract returns the sum of `quantityBase` as a plain number.
3. **Cancel Bill after the customer paid it back.** If a credit bill is cancelled after the customer has paid some of that debt through Record Payment, the customer's balance could drop below 0. Default here: allowed. Option: block the cancel (`409`) when the balance would go below 0.00.
4. **Edit and Inactive.** Suppliers can be edited (`PUT /suppliers/:id`). Customers have no edit yet, and nothing can be deleted or made inactive. The database has `isActive` ready for later.
5. **Stock Adjust.** There is no way to remove damaged, expired or lost stock. It can be added later as a new `reason` in `stock_movements`.
6. **Supplier's own bill number.** Only the system's `INV-` number is saved.
