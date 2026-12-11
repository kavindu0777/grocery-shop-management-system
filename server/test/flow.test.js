// Checks the server against docs/api.md, using database/schema.sql + seed.sql.
// Wipes and reloads "<DB_NAME>_test" - never your real database.   npm test
import 'dotenv/config';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

process.env.DB_NAME = `${process.env.DB_NAME ?? 'nandasiri_store'}_test`;
process.env.JWT_SECRET ??= 'test-secret';
execFileSync('node', ['scripts/db-reset.js'], { env: process.env, stdio: 'ignore' });

const { createApp } = await import('../app.js');
const { pool } = await import('../db.js');

let server, base, token;
const api = async (method, path, body) => {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
};
const item = async (id) => (await api('GET', `/items/${id}`)).body;

before(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(async () => { server.close(); await pool.end(); });

test('1. auth', async () => {
  assert.deepEqual(await api('GET', '/items'), { status: 401, body: { error: 'Not logged in' } });
  assert.deepEqual((await api('POST', '/auth/login', { username: 'owner', password: 'x' })).body, { error: 'Wrong username or password' });
  const r = await api('POST', '/auth/login', { username: 'owner', password: 'admin123' });
  assert.deepEqual(r.body.user, { id: 1, username: 'owner', fullName: 'Owner' });
  token = r.body.token;
  assert.deepEqual((await api('GET', '/auth/me')).body, { id: 1, username: 'owner', fullName: 'Owner' });
});

test('2. dashboard (api.md example values)', async () => {
  const d = (await api('GET', '/dashboard?from=2026-10-01&to=2026-10-28')).body;
  assert.equal(d.totalSales, 8250);
  assert.equal(d.totalPurchases, 314900);
  assert.equal(d.profit, 1245);
  assert.equal(d.customerDue, 5910);
  // explanation lines under the four cards
  assert.equal(d.billCount, 4);              // BILL-001..004 (BILL-005 cancelled)
  assert.equal(d.purchaseCount, 5);
  assert.equal(d.purchaseUnpaid, 152400);    // 24000 + 16400 + 112000
  assert.equal(d.profitMargin, 15.1);        // 1245 / 8250
  assert.equal(d.customersWhoOwe, 2);
  assert.deepEqual(d.noCostItems, []);
  assert.deepEqual(d.graph.find((g) => g.date === '2026-10-20'), { date: '2026-10-20', sales: 840, purchases: 0 });
  assert.ok(!d.graph.some((g) => g.date === '2026-10-23'), 'only cancelled BILL-005 that day -> no entry');
  assert.deepEqual(d.lowStock.find((i) => i.id === 8), { id: 8, code: 'ITM-008', name: 'Tea (Zesta) loose', unit: 'kg', stockQty: 10, lowStockAlert: 12 });
  assert.deepEqual(d.lowStock.find((i) => i.id === 10), { id: 10, code: 'ITM-010', name: 'Milk Powder (Anchor) 400g', unit: 'packet', stockQty: -3, lowStockAlert: 10 });
});

test('3. suppliers', async () => {
  assert.deepEqual((await api('GET', '/suppliers?search=prima')).body, [
    { id: 2, code: 'SUP-002', name: 'Prima Lanka', contactPerson: 'Ms. Fernando', phone: '0712345678', outstanding: 0 },
  ]);
  const s = await api('POST', '/suppliers', { name: 'Maliban Lanka', contactPerson: 'Mr. Dias', phone: '0771234567' });
  assert.equal(s.status, 201);
  assert.equal(s.body.code, 'SUP-007');
  assert.equal((await api('POST', '/suppliers', { name: 'Maliban Lanka', phone: '1' })).status, 400, 'unique name');
  assert.equal((await api('POST', '/suppliers', { name: 'X' })).status, 400, 'phone required');
});

test('4. items', async () => {
  assert.deepEqual((await api('GET', '/items?search=ITM-001')).body[0], {
    id: 1, code: 'ITM-001', name: 'Rice (Lanka)', supplierId: 1, supplierName: 'Lanka Distributors',
    unit: 'kg', buyingPrice: 240, sellingPrice: 280, stockQty: 197.75, lowStockAlert: 50, status: 'In Stock',
  });
  assert.deepEqual((await api('GET', '/items?status=low')).body.map((i) => i.code), ['ITM-008']);
  assert.deepEqual((await api('GET', '/items?status=out')).body.map((i) => i.code), ['ITM-010']);
  assert.equal((await api('GET', '/items?search=tea&supplierId=4')).body.length, 2);

  const n = await api('POST', '/items', { name: 'Salt (Lanka)', unit: 'kg', lowStockAlert: 10, supplierId: 1 });
  assert.equal(n.body.code, 'ITM-011');
  assert.equal(n.body.stockQty, 0);
  assert.equal(n.body.status, 'Out of Stock');
  assert.equal((await api('POST', '/items', { name: 'Salt (Lanka)', unit: 'kg', supplierId: 1 })).status, 400, 'unique');
  assert.equal((await api('POST', '/items', { name: 'Y', unit: 'box', supplierId: 1 })).status, 400, 'bad unit');

  const e = await api('PUT', '/items/4', { sellingPrice: 95, lowStockAlert: 60 });
  assert.equal(e.body.sellingPrice, 95);
  assert.equal(e.body.lowStockAlert, 60);
  for (const bad of [{ name: 'x' }, { stockQty: 999 }, { unit: 'kg' }, { supplierId: 2 }]) {
    assert.equal((await api('PUT', '/items/4', bad)).status, 400, JSON.stringify(bad));
  }
  await api('PUT', '/items/4', { sellingPrice: 90, lowStockAlert: 50 }); // put back
});

test('5. purchases', async () => {
  const inv1 = (await api('GET', '/purchases?search=INV-001')).body;
  assert.deepEqual(inv1, [{
    id: 1, invoiceNo: 'INV-001', supplierId: 1, supplierName: 'Lanka Distributors', purchaseDate: '2026-10-01',
    itemCount: 3, totalAmount: 104000, paidAmount: 80000, remainingAmount: 24000, status: 'Partially Paid', recordStatus: 'active',
  }]);
  assert.equal((await api('GET', '/purchases?from=2026-10-12&to=2026-10-12')).body.length, 2);
  assert.equal((await api('GET', '/purchases?supplierId=4')).body[0].status, 'Not Paid');

  const d = (await api('GET', '/purchases/1')).body;
  assert.equal(d.notes, 'Monthly stock');
  assert.deepEqual(d.items[0], { itemId: 1, code: 'ITM-001', name: 'Rice (Lanka)', unit: 'kg', quantity: 200, unitPrice: 240, lineTotal: 48000 });
  assert.deepEqual(d.payments, [{ id: 1, paymentDate: '2026-10-01', amount: 60000 }, { id: 2, paymentDate: '2026-10-15', amount: 20000 }]);

  assert.deepEqual((await api('GET', '/purchases/next-invoice')).body, { invoiceNo: 'INV-006' });

  const p = await api('POST', '/purchases', {
    supplierId: 1, purchaseDate: '2026-10-28', notes: 'Monthly stock', amountPaid: 5000,
    items: [{ itemId: 1, quantity: 50, unitPrice: 240, sellingPrice: 280 }],
  });
  assert.equal(p.status, 201);
  assert.deepEqual(p.body, { id: 6, invoiceNo: 'INV-006', totalAmount: 12000, paidAmount: 5000, remainingAmount: 7000, status: 'Partially Paid' });
  assert.equal((await item(1)).stockQty, 247.75);

  const err = (b) => api('POST', '/purchases', { supplierId: 1, ...b });
  assert.equal((await err({ items: [] })).status, 400);
  assert.equal((await err({ items: [{ itemId: 2, quantity: 1, unitPrice: 1 }, { itemId: 2, quantity: 1, unitPrice: 1 }] })).status, 400, 'item twice');
  assert.deepEqual((await err({ amountPaid: 999, items: [{ itemId: 2, quantity: 1, unitPrice: 1 }] })).body, { error: 'Amount Paid cannot be more than the total' });
  assert.equal((await err({ items: [{ itemId: 4, quantity: 1.5, unitPrice: 70 }] })).status, 400, 'pcs whole');

  assert.equal((await api('POST', '/purchases/6/payments', { amount: 7001 })).status, 400);
  const paid = await api('POST', '/purchases/6/payments', { amount: 7000, paymentDate: '2026-10-29' });
  assert.equal(paid.body.status, 'Paid');
  assert.equal(paid.body.payments.length, 2);
  assert.equal((await api('POST', '/purchases/6/cancel')).status, 409, 'has payments');

  // INV-003 has no payment -> can be cancelled; stock goes down
  const tea = (await item(8)).stockQty;
  const c = await api('POST', '/purchases/3/cancel');
  assert.equal(c.body.recordStatus, 'cancelled');
  assert.equal((await item(8)).stockQty, tea - 10);
  assert.equal((await api('POST', '/purchases/3/payments', { amount: 1 })).status, 409, 'cancelled cannot be paid');
  assert.equal((await api('GET', '/dashboard?from=2026-10-01&to=2026-10-28')).body.totalPurchases, 314900 + 12000 - 112000); // + INV-006, - cancelled INV-003
});

test('6. customers', async () => {
  const r = (await api('GET', '/customers?search=nimal')).body;
  assert.deepEqual(r.cards, { creditCustomers: 4, customersWhoOwe: 2, totalOutstanding: 5910 }, 'cards ignore filter');
  assert.deepEqual(r.customers, [{
    id: 2, code: 'CUS-002', name: 'Nimal Fernando', phone: '0712223344', address: 'No 5, Temple Road, Matale',
    outstanding: 5600, owes: true, lastPurchase: '2026-10-22',
  }]);
  assert.equal((await api('GET', '/customers?owes=true')).body.customers.length, 2);
  assert.equal((await api('GET', '/customers?search=sunil')).body.customers[0].lastPurchase, null);

  assert.deepEqual((await api('GET', '/customers/1')).body, {
    id: 1, code: 'CUS-001', name: 'Kamal Perera', phone: '0771112233', address: 'No 12, Main Street, Kandy', outstanding: 310,
    creditBills: [{ billNo: 'BILL-002', date: '2026-10-21', billTotal: 910, paidAtSale: 400, creditAmount: 510 }],
    payments: [{ id: 1, paymentDate: '2026-10-25', amount: 200 }],
  });

  const n = await api('POST', '/customers', { name: 'Ruwan Silva', phone: '0771112233', address: 'No 3, Lake Road' });
  assert.equal(n.body.code, 'CUS-005');
  assert.equal(n.body.outstanding, 0);
  assert.equal(n.body.owes, false);
  assert.equal((await api('POST', '/customers', { name: 'No phone' })).status, 400);
});

test('7. sales (api.md example)', async () => {
  assert.deepEqual((await api('GET', '/sales/next-bill')).body, { billNo: 'BILL-006' });
  const s = await api('POST', '/sales', {
    customerId: 1, amountPaid: 400,
    items: [{ itemId: 1, quantity: 250, unit: 'g' }, { itemId: 5, quantity: 1, unit: 'bottle' }],
  });
  assert.equal(s.status, 201);
  assert.deepEqual(s.body, { id: 6, billNo: 'BILL-006', totalAmount: 550, amountPaid: 400, balance: 150, customerOutstanding: 460 });

  const normal = await api('POST', '/sales', { customerId: null, amountPaid: 280, items: [{ itemId: 1, quantity: 1, unit: 'kg' }] });
  assert.equal(normal.body.customerOutstanding, null);

  const bad = (b) => api('POST', '/sales', b);
  assert.equal((await bad({ customerId: null, amountPaid: 100, items: [{ itemId: 1, quantity: 1 }] })).status, 400, 'normal bill must be full');
  assert.equal((await bad({ customerId: 1, amountPaid: 9999, items: [{ itemId: 1, quantity: 1 }] })).status, 400);
  assert.equal((await bad({ items: [{ itemId: 4, quantity: 1, unit: 'g' }] })).status, 400, 'pcs in g');
  assert.equal((await bad({ items: [{ itemId: 1, quantity: 1, unit: 'ml' }] })).status, 400, 'kg in ml');
  assert.equal((await bad({ items: [] })).status, 400);

  // Out-of-stock sale allowed
  await bad({ customerId: null, items: [{ itemId: 10, quantity: 2 }] });
  assert.equal((await item(10)).stockQty, -5);
});

test('8. sales history + bill', async () => {
  const h = (await api('GET', '/sales?date=2026-10-22')).body;
  assert.equal(h.bills.length, 2);
  assert.deepEqual(h.bills.find((b) => b.billNo === 'BILL-003'),
    { id: 3, billNo: 'BILL-003', time: '11:00', customerName: 'Nimal Fernando', quantity: 10.5, totalAmount: 5600, status: 'active' });
  assert.deepEqual(h.summary, { bills: 2, quantity: 20.5, totalAmount: 6500 });

  const c = (await api('GET', '/sales?date=2026-10-23')).body;
  assert.equal(c.bills[0].status, 'cancelled');
  assert.deepEqual(c.summary, { bills: 0, quantity: 0, totalAmount: 0 });

  const b = (await api('GET', '/sales/2')).body;
  assert.equal(b.dateTime, '2026-10-21 10:30:00');
  assert.deepEqual(b.customer, { id: 1, code: 'CUS-001', name: 'Kamal Perera' });
  assert.equal(b.items[0].quantityEntered, 250);
  assert.equal(b.items[0].unitEntered, 'g');
  assert.equal(b.items[0].lineTotal, 70);
  assert.equal(b.balance, 510);
  assert.equal((await api('GET', '/sales/1')).body.customer, null);
});

test('9. cancel bill', async () => {
  const rice = (await item(1)).stockQty;
  const c = await api('POST', '/sales/6/cancel');
  assert.equal(c.body.status, 'cancelled');
  assert.equal((await item(1)).stockQty, rice + 0.25);
  assert.equal((await api('GET', '/customers/1')).body.outstanding, 310, 'credit 150 removed');
  assert.equal((await api('POST', '/sales/6/cancel')).status, 409);
});

test('10. record payment', async () => {
  assert.equal((await api('POST', '/customers/1/payments', { amount: 311 })).status, 400);
  assert.equal((await api('POST', '/customers/1/payments', { amount: 0 })).status, 400);
  const p = await api('POST', '/customers/1/payments', { amount: 310, paymentDate: '2026-10-28' });
  assert.equal(p.body.outstanding, 0);
  assert.equal(p.body.payments[0].amount, 310);

  // Two at the same moment cannot overpay
  const [a, b] = await Promise.all([
    api('POST', '/customers/2/payments', { amount: 5600 }),
    api('POST', '/customers/2/payments', { amount: 5600 }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 400]);
});

test('11. stock_qty == sum of stock_movements for every item', async () => {
  const [bad] = await pool.query(
    `SELECT i.code FROM items i LEFT JOIN stock_movements m ON m.item_id = i.id
     GROUP BY i.id, i.code, i.stock_qty HAVING i.stock_qty <> COALESCE(SUM(m.change_qty), 0)`);
  assert.deepEqual(bad, []);
});

test('12. reports', async () => {
  const s = (await api('GET', '/reports/sales?from=2026-10-20&to=2026-10-25')).body;
  assert.equal(s.title, 'Sales Report');
  assert.equal(s.asOfToday, false);
  assert.deepEqual(s.columns.map((c) => c.key), ['date', 'billNo', 'customer', 'itemCode', 'itemName', 'quantity', 'unit', 'unitPrice', 'total']);
  assert.equal(s.rows.length, 10);   // item lines of BILL-001..BILL-004
  assert.deepEqual(s.totals, { bills: 4, totalAmount: 8250 });

  const keys = {
    purchases: ['date', 'invoiceNo', 'supplier', 'total', 'paid', 'remaining', 'status'],
    suppliers: ['supplier', 'purchases', 'totalPurchased', 'paid', 'remaining'],
    stock: ['code', 'name', 'supplier', 'unit', 'stockQty', 'status'],
    'low-stock': ['code', 'name', 'supplier', 'unit', 'stockQty', 'lowStockAlert'],
    'customer-due': ['code', 'name', 'phone', 'outstanding', 'lastPurchase'],
  };
  for (const [type, cols] of Object.entries(keys)) {
    const r = (await api('GET', `/reports/${type}?from=2026-10-01&to=2026-10-31`)).body;
    assert.deepEqual(r.columns.map((c) => c.key), cols, type);
    if (r.rows.length) assert.deepEqual(Object.keys(r.rows[0]), cols, `${type} rows`);
  }
  const stock = (await api('GET', '/reports/stock?from=2026-10-01&to=2026-10-31')).body;
  assert.equal(stock.asOfToday, true);
  assert.equal(stock.from, null);
  assert.equal((await api('GET', '/reports/nope')).status, 404);
});

test('13. dashboard warns about items sold with no buying price', async () => {
  const it = (await api('POST', '/items', { name: 'Test Soap', unit: 'pcs', lowStockAlert: 1, supplierId: 1 })).body;
  await api('PUT', `/items/${it.id}`, { sellingPrice: 150, lowStockAlert: 1 });   // price set, never purchased
  const sale = await api('POST', '/sales', { customerId: null, amountPaid: 150, items: [{ itemId: it.id, quantity: 1, unit: 'pcs' }] });
  assert.equal(sale.status, 201);
  const d = (await api('GET', '/dashboard')).body;   // default = today
  assert.deepEqual(d.noCostItems, [{ code: it.code, name: 'Test Soap' }]);
});

test('14. edit supplier', async () => {
  const r = await api('PUT', '/suppliers/1', { name: 'Lanka Distributors (Pvt) Ltd', contactPerson: 'Mr. K. Perera', phone: '0771112223' });
  assert.equal(r.status, 200);
  assert.equal(r.body.code, 'SUP-001');                     // code never changes
  assert.equal(r.body.name, 'Lanka Distributors (Pvt) Ltd');
  assert.equal(r.body.contactPerson, 'Mr. K. Perera');
  assert.equal(r.body.phone, '0771112223');
  const dup = await api('PUT', '/suppliers/1', { name: 'Prima Lanka', phone: '0771112223' });   // name taken
  assert.equal(dup.status, 400);
  assert.match(dup.body.error, /supplier/i);
  assert.equal((await api('PUT', '/suppliers/1', { name: '', phone: '077' })).status, 400);
  assert.equal((await api('PUT', '/suppliers/9999', { name: 'Nobody', phone: '077' })).status, 404);
});

test('15. edit bill: same number, stock moves back and out, old price kept', async () => {
  const stock = async (itemId) => Number((await pool.query('SELECT stock_qty FROM items WHERE id = ?', [itemId]))[0][0].stock_qty);
  const rice0 = await stock(1), biscuit0 = await stock(9);

  const s = await api('POST', '/sales', { customerId: null, amountPaid: 560, items: [{ itemId: 1, quantity: 2, unit: 'kg' }] });
  assert.equal(s.status, 201);
  assert.equal(await stock(1), rice0 - 2);

  // price of rice changes after the sale: the edited bill must keep 280
  await pool.query('UPDATE items SET selling_price = 300 WHERE id = 1');
  const e = await api('PUT', `/sales/${s.body.id}`, {
    customerId: null, amountPaid: 640,
    items: [{ itemId: 1, quantity: 1.5, unit: 'kg' }, { itemId: 9, quantity: 2, unit: 'packet' }],
  });
  await pool.query('UPDATE items SET selling_price = 280 WHERE id = 1');
  assert.equal(e.status, 200);
  assert.equal(e.body.billNo, s.body.billNo);               // same bill number
  assert.equal(e.body.totalAmount, 640);                   // 1.5 x 280 + 2 x 110
  assert.equal(await stock(1), rice0 - 1.5);
  assert.equal(await stock(9), biscuit0 - 2);

  // stock movements still add up to the stock
  const [[bad]] = await pool.query(
    `SELECT COUNT(*) AS n FROM items i
     WHERE i.stock_qty <> (SELECT COALESCE(SUM(change_qty), 0) FROM stock_movements m WHERE m.item_id = i.id)`);
  assert.equal(bad.n, 0);

  const wrongPaid = await api('PUT', `/sales/${s.body.id}`, { customerId: null, amountPaid: 100, items: [{ itemId: 1, quantity: 1, unit: 'kg' }] });
  assert.equal(wrongPaid.status, 400);

  await api('POST', `/sales/${s.body.id}/cancel`);
  const afterCancel = await api('PUT', `/sales/${s.body.id}`, { customerId: null, items: [{ itemId: 1, quantity: 1, unit: 'kg' }] });
  assert.equal(afterCancel.status, 409);
  assert.equal(await stock(1), rice0);                        // everything back after cancel
  assert.equal(await stock(9), biscuit0);
});
