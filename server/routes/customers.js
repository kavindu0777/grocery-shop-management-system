import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { nextNumber } from '../core/numbers.js';
import { AppError, notFound } from '../lib/errors.js';
import { toCents } from '../lib/money.js';
import { todayColombo } from '../lib/dates.js';
import { id, money, isoDate, optionalText } from '../lib/validate.js';

const router = Router();

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(100),
  phone: z.string().trim().min(1, 'Phone number is required').max(20),
  address: optionalText,
});

const paymentSchema = z.object({
  amount: money.refine((v) => v > 0, 'Amount must be more than 0'),
  paymentDate: isoDate.optional(),
});

const SELECT = `
  SELECT c.id, c.code, c.name, c.phone, c.address, b.outstanding, b.last_purchase
  FROM customers c JOIN v_customer_balances b ON b.customer_id = c.id`;

const rowToApi = (r) => ({
  id: r.id, code: r.code, name: r.name, phone: r.phone, address: r.address,
  outstanding: r.outstanding, owes: r.outstanding > 0,
  lastPurchase: r.last_purchase ? r.last_purchase.slice(0, 10) : null,
});

async function getCustomer(db, customerId) {
  const [[c]] = await db.query(`${SELECT} WHERE c.id = ?`, [customerId]);
  if (!c) throw notFound('Customer');
  const [bills] = await db.query(
    `SELECT bill_no, DATE_FORMAT(sale_date, '%Y-%m-%d') AS date, total_amount, amount_paid
     FROM sales WHERE customer_id = ? AND status = 'active' AND total_amount > amount_paid
     ORDER BY sale_date DESC, id DESC`, [customerId]);
  const [payments] = await db.query(
    'SELECT id, payment_date, amount FROM customer_payments WHERE customer_id = ? ORDER BY payment_date DESC, id DESC',
    [customerId]);
  return {
    id: c.id, code: c.code, name: c.name, phone: c.phone, address: c.address, outstanding: c.outstanding,
    creditBills: bills.map((b) => ({
      billNo: b.bill_no, date: b.date, billTotal: b.total_amount, paidAtSale: b.amount_paid,
      creditAmount: (toCents(b.total_amount) - toCents(b.amount_paid)) / 100,
    })),
    payments: payments.map((p) => ({ id: p.id, paymentDate: p.payment_date, amount: p.amount })),
  };
}

// GET /customers?search=&owes=true
router.get('/', async (req, res) => {
  const where = ['c.is_active = 1'];
  const params = [];
  if (req.query.search) {
    where.push('(c.name LIKE ? OR c.phone LIKE ? OR c.code LIKE ?)');
    params.push(...Array(3).fill(`%${req.query.search}%`));
  }
  if (req.query.owes === 'true') where.push('b.outstanding > 0');
  const [rows] = await pool.query(`${SELECT} WHERE ${where.join(' AND ')} ORDER BY c.id DESC`, params);

  // Cards always count ALL customers, not just the filtered ones
  const [[cards]] = await pool.query(
    `SELECT COUNT(*) AS creditCustomers,
            COALESCE(SUM(b.outstanding > 0), 0) AS customersWhoOwe,
            COALESCE(SUM(GREATEST(b.outstanding, 0)), 0) AS totalOutstanding
     FROM customers c JOIN v_customer_balances b ON b.customer_id = c.id WHERE c.is_active = 1`);

  res.json({
    cards: {
      creditCustomers: Number(cards.creditCustomers),
      customersWhoOwe: Number(cards.customersWhoOwe),
      totalOutstanding: Number(cards.totalOutstanding),
    },
    customers: rows.map(rowToApi),
  });
});

// GET /customers/:id   (Customer Details popup)
router.get('/:id', async (req, res) => {
  res.json(await getCustomer(pool, id.parse(req.params.id)));
});

// POST /customers   (Customers page AND Sales page)
router.post('/', async (req, res) => {
  const body = customerSchema.parse(req.body);
  const newId = await withTransaction(async (conn) => {
    const code = await nextNumber(conn, 'CUS');
    const [r] = await conn.query('INSERT INTO customers (code, name, phone, address) VALUES (?, ?, ?, ?)',
      [code, body.name, body.phone, body.address ?? null]);
    return r.insertId;
  });
  const [[row]] = await pool.query(`${SELECT} WHERE c.id = ?`, [newId]);
  res.status(201).json(rowToApi(row));
});

// POST /customers/:id/payments   (Record Payment) - running balance, not tied to one bill
router.post('/:id/payments', async (req, res) => {
  const customerId = id.parse(req.params.id);
  const body = paymentSchema.parse(req.body);

  await withTransaction(async (conn) => {
    const [[c]] = await conn.query('SELECT id FROM customers WHERE id = ? FOR UPDATE', [customerId]);
    if (!c) throw notFound('Customer');
    const [[b]] = await conn.query('SELECT outstanding FROM v_customer_balances WHERE customer_id = ?', [customerId]);
    if (toCents(body.amount) > toCents(b.outstanding)) {
      throw new AppError(400, `Payment cannot be more than the outstanding balance (${b.outstanding})`);
    }
    await conn.query('INSERT INTO customer_payments (customer_id, amount, payment_date) VALUES (?, ?, ?)',
      [customerId, body.amount, body.paymentDate ?? todayColombo()]);
  });

  res.status(201).json(await getCustomer(pool, customerId));
});

export default router;
