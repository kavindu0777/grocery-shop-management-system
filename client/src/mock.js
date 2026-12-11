// Fake server answers (shapes = docs/api.md, numbers = database/seed.sql).
// Used only when USE_MOCK = true in api.js. Saves are kept in memory until refresh.
// The REAL rules (stock, balances, statuses) live on the server - don't copy them here.
import { ApiError } from './api';

const today = () => new Date().toISOString().slice(0, 10);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const db = {
  user: { id: 1, username: 'owner', fullName: 'Owner' },
  suppliers: [
    { id: 1, code: 'SUP-001', name: 'Lanka Distributors', contactPerson: 'Mr. Perera', phone: '0771234567', outstanding: 24000 },
    { id: 2, code: 'SUP-002', name: 'Prima Lanka', contactPerson: 'Ms. Fernando', phone: '0712345678', outstanding: 0 },
    { id: 3, code: 'SUP-003', name: 'Fortune Lanka', contactPerson: 'Mr. Silva', phone: '0753456789', outstanding: 16400 },
    { id: 4, code: 'SUP-004', name: 'Zesta Lanka', contactPerson: 'Mr. Jayawardena', phone: '0764567890', outstanding: 112000 },
  ],
  items: [
    { id: 1, code: 'ITM-001', name: 'Rice (Lanka)', supplierId: 1, supplierName: 'Lanka Distributors', unit: 'kg', buyingPrice: 240, sellingPrice: 280, stockQty: 197.75, lowStockAlert: 50, status: 'In Stock' },
    { id: 4, code: 'ITM-004', name: 'Noodles (Prima) 80g', supplierId: 2, supplierName: 'Prima Lanka', unit: 'pcs', buyingPrice: 70, sellingPrice: 90, stockQty: 290, lowStockAlert: 50, status: 'In Stock' },
    { id: 6, code: 'ITM-006', name: 'Coconut Oil (Lanka)', supplierId: 1, supplierName: 'Lanka Distributors', unit: 'L', buyingPrice: 600, sellingPrice: 700, stockQty: 39.5, lowStockAlert: 10, status: 'In Stock' },
    { id: 8, code: 'ITM-008', name: 'Tea (Zesta) loose', supplierId: 4, supplierName: 'Zesta Lanka', unit: 'kg', buyingPrice: 5200, sellingPrice: 6000, stockQty: 10, lowStockAlert: 12, status: 'Low Stock' },
    { id: 10, code: 'ITM-010', name: 'Milk Powder (Anchor) 400g', supplierId: 4, supplierName: 'Zesta Lanka', unit: 'packet', buyingPrice: 950, sellingPrice: 1100, stockQty: -3, lowStockAlert: 10, status: 'Out of Stock' },
  ],
  purchases: [
    { id: 1, invoiceNo: 'INV-001', supplierId: 1, supplierName: 'Lanka Distributors', purchaseDate: '2026-10-01', itemCount: 3, totalAmount: 104000, paidAmount: 80000, remainingAmount: 24000, status: 'Partially Paid', recordStatus: 'active' },
    { id: 3, invoiceNo: 'INV-003', supplierId: 4, supplierName: 'Zesta Lanka', purchaseDate: '2026-10-10', itemCount: 2, totalAmount: 112000, paidAmount: 0, remainingAmount: 112000, status: 'Not Paid', recordStatus: 'active' },
  ],
  customers: [
    { id: 1, code: 'CUS-001', name: 'Kamal Perera', phone: '0771112233', address: 'No 12, Main Street, Kandy', outstanding: 310, owes: true, lastPurchase: '2026-10-21' },
    { id: 2, code: 'CUS-002', name: 'Nimal Fernando', phone: '0712223344', address: 'No 5, Temple Road, Matale', outstanding: 5600, owes: true, lastPurchase: '2026-10-22' },
    { id: 4, code: 'CUS-004', name: 'Sunil Jayasinghe', phone: '0764445566', address: 'No 21, Hill Street, Peradeniya', outstanding: 0, owes: false, lastPurchase: null },
  ],
  bills: [
    { id: 3, billNo: 'BILL-003', time: '11:00', customerName: 'Nimal Fernando', quantity: 10.5, totalAmount: 5600, status: 'active' },
    { id: 4, billNo: 'BILL-004', time: '12:00', customerName: 'Ishara Silva', quantity: 10, totalAmount: 900, status: 'active' },
  ],
};

let nextId = 100;
const notFound = () => { throw new ApiError('Not found', 404); };
const like = (v, s) => !s || String(v).toLowerCase().includes(String(s).toLowerCase());

const routes = [
  ['POST', /^\/auth\/login$/, (_m, { body }) => {
    if (body.username !== 'owner' || body.password !== 'admin123') throw new ApiError('Wrong username or password', 401);
    return { token: 'mock-token', user: db.user };
  }],
  ['GET', /^\/auth\/me$/, () => db.user],

  ['GET', /^\/dashboard$/, () => ({
    totalSales: 8250, totalPurchases: 314900, profit: 1245, customerDue: 5910,
    graph: [
      { date: '2026-10-20', sales: 840, purchases: 0 },
      { date: '2026-10-21', sales: 910, purchases: 0 },
      { date: '2026-10-22', sales: 6500, purchases: 0 },
    ],
    lowStock: db.items.filter((i) => i.status !== 'In Stock')
      .map(({ id, code, name, unit, stockQty, lowStockAlert }) => ({ id, code, name, unit, stockQty, lowStockAlert })),
  })],

  ['GET', /^\/suppliers$/, (_m, { query }) => db.suppliers.filter((s) => like(s.name, query?.search))],
  ['POST', /^\/suppliers$/, (_m, { body }) => {
    const s = { id: ++nextId, code: `SUP-${String(db.suppliers.length + 1).padStart(3, '0')}`, outstanding: 0, ...body };
    db.suppliers.unshift(s);
    return s;
  }],
  ['PUT', /^\/suppliers\/(\d+)$/, ([, id], { body }) => Object.assign(db.suppliers.find((s) => s.id === Number(id)) ?? notFound(), body)],

  ['GET', /^\/items$/, (_m, { query = {} }) => {
    const status = { in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' }[query.status];
    return db.items.filter((i) => (like(i.name, query.search) || like(i.code, query.search))
      && (!query.supplierId || i.supplierId === Number(query.supplierId))
      && (!status || i.status === status));
  }],
  ['GET', /^\/items\/(\d+)$/, ([, id]) => db.items.find((i) => i.id === Number(id)) ?? notFound()],
  ['POST', /^\/items$/, (_m, { body }) => {
    const sup = db.suppliers.find((s) => s.id === body.supplierId);
    const i = { id: ++nextId, code: `ITM-0${nextId}`, supplierName: sup?.name, buyingPrice: 0, sellingPrice: 0, stockQty: 0, status: 'Out of Stock', ...body };
    db.items.unshift(i);
    return i;
  }],
  ['PUT', /^\/items\/(\d+)$/, ([, id], { body }) => Object.assign(db.items.find((i) => i.id === Number(id)) ?? notFound(), body)],

  ['GET', /^\/purchases$/, () => db.purchases],
  ['GET', /^\/purchases\/next-invoice$/, () => ({ invoiceNo: 'INV-006' })],
  ['GET', /^\/purchases\/(\d+)$/, ([, id]) => {
    const p = db.purchases.find((x) => x.id === Number(id)) ?? notFound();
    return { ...p, notes: null, items: [{ itemId: 1, code: 'ITM-001', name: 'Rice (Lanka)', unit: 'kg', quantity: 200, unitPrice: 240, lineTotal: 48000 }],
      payments: p.paidAmount ? [{ id: 1, paymentDate: p.purchaseDate, amount: p.paidAmount }] : [] };
  }],
  ['POST', /^\/purchases$/, (_m, { body }) => {
    const total = body.items.reduce((t, l) => t + l.quantity * l.unitPrice, 0);
    const paid = body.amountPaid ?? 0;
    return { id: ++nextId, invoiceNo: 'INV-006', totalAmount: total, paidAmount: paid, remainingAmount: total - paid,
      status: paid === 0 ? 'Not Paid' : paid >= total ? 'Paid' : 'Partially Paid' };
  }],

  ['GET', /^\/customers$/, () => ({ cards: { creditCustomers: 4, customersWhoOwe: 2, totalOutstanding: 5910 }, customers: db.customers })],
  ['GET', /^\/customers\/(\d+)$/, ([, id]) => ({
    ...(db.customers.find((c) => c.id === Number(id)) ?? notFound()),
    creditBills: [{ billNo: 'BILL-002', date: '2026-10-21', billTotal: 910, paidAtSale: 400, creditAmount: 510 }],
    payments: [{ id: 1, paymentDate: '2026-10-25', amount: 200 }],
  })],
  ['POST', /^\/customers$/, (_m, { body }) => {
    const c = { id: ++nextId, code: `CUS-00${db.customers.length + 1}`, outstanding: 0, owes: false, lastPurchase: null, ...body };
    db.customers.unshift(c);
    return c;
  }],

  ['GET', /^\/sales\/next-bill$/, () => ({ billNo: 'BILL-006' })],
  ['GET', /^\/sales$/, () => ({ bills: db.bills, summary: { bills: 2, quantity: 20.5, totalAmount: 6500 } })],
  ['GET', /^\/sales\/(\d+)$/, ([, id]) => ({
    id: Number(id), billNo: 'BILL-002', dateTime: '2026-10-21 10:30:00', status: 'active',
    customer: { id: 1, code: 'CUS-001', name: 'Kamal Perera' },
    items: [{ itemId: 1, name: 'Rice (Lanka)', quantityEntered: 250, unitEntered: 'g', unitPrice: 280, lineTotal: 70 }],
    totalAmount: 910, amountPaid: 400, balance: 510,
  })],
  ['POST', /^\/sales$/, () => ({ id: ++nextId, billNo: 'BILL-006', totalAmount: 550, amountPaid: 400, balance: 150, customerOutstanding: 460 })],
  ['PUT', /^\/sales\/(\d+)$/, ([, id]) => ({ id: Number(id), billNo: 'BILL-002', totalAmount: 550, amountPaid: 400, balance: 150, customerOutstanding: 460 })],

  ['GET', /^\/reports\/([\w-]+)$/, ([, type]) => ({
    title: `${type} report (mock)`, asOfToday: ['stock', 'low-stock', 'customer-due'].includes(type), from: today(), to: today(),
    columns: [{ key: 'code', label: 'Code' }, { key: 'name', label: 'Name' }],
    rows: db.items.map(({ code, name }) => ({ code, name })), totals: {},
  })],
];

export async function mockRequest(method, path, opts) {
  await wait(150); // feels like a real network
  for (const [m, pattern, handler] of routes) {
    const match = m === method && path.match(pattern);
    if (match) return structuredClone(handler(match, opts));
  }
  throw new ApiError(`Mock has no answer for ${method} ${path} - add it to mock.js`, 404);
}
