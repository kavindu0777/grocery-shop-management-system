import { Router } from 'express';
import { pool } from '../db.js';
import { AppError } from '../lib/errors.js';
import { readDateRange } from '../lib/dates.js';
import { toCents, fromCents } from '../lib/money.js';
import { ITEM_SELECT, LOW_STOCK_WHERE } from './items.js';

const router = Router();

const sum = (rows, key) => fromCents(rows.reduce((t, r) => t + toCents(r[key]), 0));
const col = (key, label) => ({ key, label });

// api.md section 8. The UI draws the table from columns + rows; PDF/Print happen in the browser.
const REPORTS = {
  sales: {
    title: 'Sales Report',
    ranged: true,
    columns: [col('date', 'Date'), col('billNo', 'Bill No'), col('customer', 'Customer'), col('itemCode', 'Item Code'),
      col('itemName', 'Item'), col('quantity', 'Quantity'), col('unit', 'Unit'), col('unitPrice', 'Unit Price'), col('total', 'Total')],
    async run({ from, toNext }) {
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(s.sale_date, '%Y-%m-%d') AS date, s.bill_no AS billNo, COALESCE(c.name, 'Walk-in') AS customer,
                i.code AS itemCode, i.name AS itemName, si.quantity_entered AS quantity, si.unit_entered AS unit,
                si.unit_price AS unitPrice, si.line_total AS total, s.id AS saleId
         FROM sale_items si
         JOIN sales s ON s.id = si.sale_id
         JOIN items i ON i.id = si.item_id
         LEFT JOIN customers c ON c.id = s.customer_id
         WHERE s.status = 'active' AND s.sale_date >= ? AND s.sale_date < ?
         ORDER BY s.sale_date, s.id, si.id`, [from, toNext]);
      const totals = { bills: new Set(rows.map((r) => r.saleId)).size, totalAmount: sum(rows, 'total') };
      return { rows: rows.map(({ saleId, ...r }) => r), totals };
    },
  },
  purchases: {
    title: 'Purchase Report',
    ranged: true,
    columns: [col('date', 'Date'), col('invoiceNo', 'Invoice No'), col('supplier', 'Supplier'), col('total', 'Total'),
      col('paid', 'Paid'), col('remaining', 'Remaining'), col('status', 'Status')],
    async run({ from, to }) {
      const [rows] = await pool.query(
        `SELECT DATE_FORMAT(purchase_date, '%Y-%m-%d') AS date, invoice_no AS invoiceNo, supplier_name AS supplier,
                total_amount AS total, paid_amount AS paid, remaining_amount AS remaining, payment_status AS status
         FROM v_purchase_summary WHERE record_status = 'active' AND purchase_date BETWEEN ? AND ?
         ORDER BY purchase_date, id`, [from, to]);
      return { rows, totals: { purchases: rows.length, total: sum(rows, 'total'), paid: sum(rows, 'paid'), remaining: sum(rows, 'remaining') } };
    },
  },
  suppliers: {
    title: 'Supplier Report',
    ranged: true,
    columns: [col('supplier', 'Supplier'), col('purchases', 'Purchases'), col('totalPurchased', 'Total Purchased'),
      col('paid', 'Paid'), col('remaining', 'Remaining')],
    async run({ from, to }) {
      const [rows] = await pool.query(
        `SELECT s.name AS supplier, COUNT(v.id) AS purchases,
                COALESCE(SUM(v.total_amount), 0) AS totalPurchased,
                COALESCE(SUM(v.paid_amount), 0) AS paid,
                COALESCE(SUM(v.remaining_amount), 0) AS remaining
         FROM suppliers s
         LEFT JOIN v_purchase_summary v
           ON v.supplier_id = s.id AND v.record_status = 'active' AND v.purchase_date BETWEEN ? AND ?
         WHERE s.is_active = 1 GROUP BY s.id, s.name ORDER BY s.code`, [from, to]);
      return { rows, totals: { totalPurchased: sum(rows, 'totalPurchased'), paid: sum(rows, 'paid'), remaining: sum(rows, 'remaining') } };
    },
  },
  stock: {
    title: 'Stock Report',
    ranged: false,
    columns: [col('code', 'Code'), col('name', 'Item'), col('supplier', 'Supplier'), col('unit', 'Unit'),
      col('stockQty', 'Stock'), col('status', 'Status')],
    async run() {
      const [rows] = await pool.query(`${ITEM_SELECT} WHERE i.is_active = 1 ORDER BY i.code`);
      return {
        rows: rows.map((r) => ({ code: r.code, name: r.name, supplier: r.supplier_name, unit: r.unit, stockQty: r.stock_qty, status: r.status })),
        totals: { items: rows.length },
      };
    },
  },
  'low-stock': {
    title: 'Low Stock Report',
    ranged: false,
    columns: [col('code', 'Code'), col('name', 'Item'), col('supplier', 'Supplier'), col('unit', 'Unit'),
      col('stockQty', 'Stock'), col('lowStockAlert', 'Low Stock Alert')],
    async run() {
      const [rows] = await pool.query(`${ITEM_SELECT} WHERE ${LOW_STOCK_WHERE} ORDER BY i.stock_qty`);
      return {
        rows: rows.map((r) => ({ code: r.code, name: r.name, supplier: r.supplier_name, unit: r.unit, stockQty: r.stock_qty, lowStockAlert: r.low_stock_alert })),
        totals: { items: rows.length },
      };
    },
  },
  'customer-due': {
    title: 'Customer Due Report',
    ranged: false,
    columns: [col('code', 'Code'), col('name', 'Customer'), col('phone', 'Phone'), col('outstanding', 'Outstanding'),
      col('lastPurchase', 'Last Purchase')],
    async run() {
      const [rows] = await pool.query(
        `SELECT b.code, b.name, b.phone, b.outstanding, DATE_FORMAT(b.last_purchase, '%Y-%m-%d') AS lastPurchase
         FROM v_customer_balances b JOIN customers c ON c.id = b.customer_id
         WHERE c.is_active = 1 AND b.outstanding > 0 ORDER BY b.outstanding DESC`);
      return { rows, totals: { customers: rows.length, outstanding: sum(rows, 'outstanding') } };
    },
  },
};

// GET /reports/:type?from=&to=
router.get('/:type', async (req, res) => {
  const report = REPORTS[req.params.type];
  if (!report) throw new AppError(404, `Unknown report. Use one of: ${Object.keys(REPORTS).join(', ')}`);
  const range = report.ranged ? readDateRange(req.query) : null; // "as of today" reports ignore dates
  const { rows, totals } = await report.run(range ?? {});
  res.json({
    title: report.title,
    asOfToday: !report.ranged,
    from: range?.from ?? null,
    to: range?.to ?? null,
    columns: report.columns,
    rows,
    totals,
  });
});

export default router;
