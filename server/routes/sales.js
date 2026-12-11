import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { nextNumber, peekNumber } from '../core/numbers.js';
import { changeStock, lockItems } from '../core/stock.js';
import { toBaseQuantity } from '../core/units.js';
import { AppError, notFound } from '../lib/errors.js';
import { toCents, fromCents, fromMilli, centsToStr, milliToStr, lineTotalCents } from '../lib/money.js';
import { todayColombo, addDays } from '../lib/dates.js';
import { id, money, qty, isoDate } from '../lib/validate.js';

const router = Router();

const saleSchema = z.object({
  customerId: id.nullish(),      // null = normal bill
  amountPaid: money.optional(),  // normal bill: must equal the total (defaults to it)
  items: z.array(z.object({
    itemId: id,
    quantity: qty,
    unit: z.enum(['kg', 'g', 'L', 'ml', 'pcs', 'bottle', 'packet']).optional(),
  })).min(1, 'Add at least one item to the bill'),
});

async function outstandingOf(db, customerId) {
  const [[b]] = await db.query('SELECT outstanding FROM v_customer_balances WHERE customer_id = ?', [customerId]);
  return b.outstanding;
}

async function getSale(db, saleId) {
  const [[s]] = await db.query(
    `SELECT s.*, c.code AS customer_code, c.name AS customer_name
     FROM sales s LEFT JOIN customers c ON c.id = s.customer_id WHERE s.id = ?`, [saleId]);
  if (!s) throw notFound('Bill');
  const [items] = await db.query(
    `SELECT si.*, i.code, i.name FROM sale_items si JOIN items i ON i.id = si.item_id
     WHERE si.sale_id = ? ORDER BY si.id`, [saleId]);
  return {
    id: s.id, billNo: s.bill_no, dateTime: s.sale_date, status: s.status,
    customer: s.customer_id ? { id: s.customer_id, code: s.customer_code, name: s.customer_name } : null,
    items: items.map((i) => ({
      itemId: i.item_id, code: i.code, name: i.name,
      quantityEntered: i.quantity_entered, unitEntered: i.unit_entered, quantityBase: i.quantity_base,
      unitPrice: i.unit_price, lineTotal: i.line_total,
    })),
    totalAmount: s.total_amount, amountPaid: s.amount_paid,
    balance: fromCents(toCents(s.total_amount) - toCents(s.amount_paid)),
  };
}

// GET /sales?date=YYYY-MM-DD   (Sales History; default today)
router.get('/', async (req, res) => {
  const date = req.query.date ? isoDate.parse(req.query.date) : todayColombo();
  const [rows] = await pool.query(
    `SELECT s.id, s.bill_no, DATE_FORMAT(s.sale_date, '%H:%i') AS time, s.total_amount, s.status,
            c.name AS customer_name,
            (SELECT COALESCE(SUM(si.quantity_base), 0) FROM sale_items si WHERE si.sale_id = s.id) AS quantity
     FROM sales s LEFT JOIN customers c ON c.id = s.customer_id
     WHERE s.sale_date >= ? AND s.sale_date < ? ORDER BY s.sale_date DESC, s.id DESC`,
    [date, addDays(date, 1)]);

  const bills = rows.map((r) => ({
    id: r.id, billNo: r.bill_no, time: r.time, customerName: r.customer_name,
    quantity: Number(r.quantity), totalAmount: r.total_amount, status: r.status,
  }));
  const active = bills.filter((b) => b.status === 'active'); // cancelled: listed, not counted
  res.json({
    bills,
    summary: {
      bills: active.length,
      quantity: fromMilli(active.reduce((t, b) => t + Math.round(b.quantity * 1000), 0)),
      totalAmount: fromCents(active.reduce((t, b) => t + toCents(b.totalAmount), 0)),
    },
  });
});

// GET /sales/next-bill   (preview; must be above /:id)
router.get('/next-bill', async (_req, res) => {
  res.json({ billNo: await peekNumber(pool, 'S') });
});

// GET /sales/:id   (open / print a bill)
router.get('/:id', async (req, res) => {
  res.json(await getSale(pool, id.parse(req.params.id)));
});

// POST /sales   (Complete Sale) - bill, lines, stock, balance in ONE transaction
router.post('/', async (req, res) => {
  const body = saleSchema.parse(req.body);

  const saleId = await withTransaction(async (conn) => {
    if (body.customerId) {
      // Locks the customer so a sale and a payment can't clash on the balance
      const [[c]] = await conn.query('SELECT id FROM customers WHERE id = ? AND is_active = 1 FOR UPDATE', [body.customerId]);
      if (!c) throw notFound('Customer');
    }

    const items = await lockItems(conn, body.items.map((l) => l.itemId));
    let totalCents = 0;
    const lines = body.items.map((l) => {
      const item = items.get(l.itemId);
      if (!item || !item.is_active) throw notFound(`Item ${l.itemId}`);
      const q = toBaseQuantity(item, l.quantity, l.unit);         // 250 g -> 0.25 kg
      const lineCents = lineTotalCents(toCents(item.selling_price), q.baseMilli);
      totalCents += lineCents;
      return { itemId: item.id, ...q, lineCents, unitPrice: item.selling_price, costPrice: item.buying_price };
    });

    const paidCents = body.amountPaid === undefined
      ? (body.customerId ? 0 : totalCents)
      : toCents(body.amountPaid);
    if (paidCents > totalCents) throw new AppError(400, 'Amount Paid cannot be more than the total');
    if (!body.customerId && paidCents !== totalCents) {
      throw new AppError(400, 'A normal bill must be paid in full. Select a customer to sell on credit');
    }

    const billNo = await nextNumber(conn, 'S');
    const [r] = await conn.query(
      'INSERT INTO sales (bill_no, customer_id, sale_date, total_amount, amount_paid) VALUES (?, ?, NOW(), ?, ?)',
      [billNo, body.customerId ?? null, centsToStr(totalCents), centsToStr(paidCents)]);
    const sid = r.insertId;

    for (const l of lines) {
      await conn.query(
        `INSERT INTO sale_items
           (sale_id, item_id, quantity_entered, unit_entered, quantity_base, unit_price, cost_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sid, l.itemId, milliToStr(l.enteredMilli), l.unit, milliToStr(l.baseMilli), l.unitPrice, l.costPrice, centsToStr(l.lineCents)]);
      await changeStock(conn, l.itemId, -fromMilli(l.baseMilli), 'sale', sid); // may go below 0
    }
    return sid;
  });

  const s = await getSale(pool, saleId);
  res.status(201).json({
    id: s.id, billNo: s.billNo, totalAmount: s.totalAmount, amountPaid: s.amountPaid, balance: s.balance,
    customerOutstanding: s.customer ? await outstandingOf(pool, s.customer.id) : null,
  });
});

// PUT /sales/:id   (Edit Bill) - same body as POST. Keeps the bill number and date.
// In ONE transaction: put the old lines' stock back, save the new lines, take their stock out.
// Items that were already on the bill keep the price they were sold at; new items use today's price.
router.put('/:id', async (req, res) => {
  const saleId = id.parse(req.params.id);
  const body = saleSchema.parse(req.body);

  await withTransaction(async (conn) => {
    const [[s]] = await conn.query('SELECT id, status, customer_id FROM sales WHERE id = ? FOR UPDATE', [saleId]);
    if (!s) throw notFound('Bill');
    if (s.status === 'cancelled') throw new AppError(409, 'A cancelled bill cannot be edited');

    // lock the old and the new customer (in id order) so payments can't clash
    const customerIds = [...new Set([s.customer_id, body.customerId].filter(Boolean))].sort((a, b) => a - b);
    for (const cid of customerIds) {
      const [[c]] = await conn.query('SELECT id, is_active FROM customers WHERE id = ? FOR UPDATE', [cid]);
      if (!c || (cid === body.customerId && !c.is_active)) throw notFound('Customer');
    }

    const [oldLines] = await conn.query(
      'SELECT item_id, quantity_base, unit_price, cost_price FROM sale_items WHERE sale_id = ?', [saleId]);
    const oldPrice = new Map(oldLines.map((l) => [l.item_id, l]));
    const items = await lockItems(conn, [...oldLines.map((l) => l.item_id), ...body.items.map((l) => l.itemId)]);

    let totalCents = 0;
    const lines = body.items.map((l) => {
      const item = items.get(l.itemId);
      const old = oldPrice.get(l.itemId);
      if (!item || (!item.is_active && !old)) throw notFound(`Item ${l.itemId}`);
      const q = toBaseQuantity(item, l.quantity, l.unit);
      const unitPrice = old ? old.unit_price : item.selling_price;
      const lineCents = lineTotalCents(toCents(unitPrice), q.baseMilli);
      totalCents += lineCents;
      return { itemId: item.id, ...q, lineCents, unitPrice, costPrice: old ? old.cost_price : item.buying_price };
    });

    const paidCents = body.amountPaid === undefined
      ? (body.customerId ? 0 : totalCents)
      : toCents(body.amountPaid);
    if (paidCents > totalCents) throw new AppError(400, 'Amount Paid cannot be more than the total');
    if (!body.customerId && paidCents !== totalCents) {
      throw new AppError(400, 'A normal bill must be paid in full. Select a customer to sell on credit');
    }

    // 1. old lines: stock back in
    for (const l of oldLines) await changeStock(conn, l.item_id, l.quantity_base, 'sale_cancel', saleId);
    await conn.query('DELETE FROM sale_items WHERE sale_id = ?', [saleId]);

    // 2. new lines: saved and stock out
    for (const l of lines) {
      await conn.query(
        `INSERT INTO sale_items
           (sale_id, item_id, quantity_entered, unit_entered, quantity_base, unit_price, cost_price, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [saleId, l.itemId, milliToStr(l.enteredMilli), l.unit, milliToStr(l.baseMilli), l.unitPrice, l.costPrice, centsToStr(l.lineCents)]);
      await changeStock(conn, l.itemId, -fromMilli(l.baseMilli), 'sale', saleId);
    }

    // 3. bill totals (bill_no and sale_date stay the same)
    await conn.query('UPDATE sales SET customer_id = ?, total_amount = ?, amount_paid = ? WHERE id = ?',
      [body.customerId ?? null, centsToStr(totalCents), centsToStr(paidCents), saleId]);
  });

  const s = await getSale(pool, saleId);
  res.json({
    id: s.id, billNo: s.billNo, totalAmount: s.totalAmount, amountPaid: s.amountPaid, balance: s.balance,
    customerOutstanding: s.customer ? await outstandingOf(pool, s.customer.id) : null,
  });
});

// POST /sales/:id/cancel   (Cancel Bill)
// api.md open question 3 - default: allowed even if the balance goes below 0.
router.post('/:id/cancel', async (req, res) => {
  const saleId = id.parse(req.params.id);

  await withTransaction(async (conn) => {
    const [[s]] = await conn.query('SELECT id, status, customer_id FROM sales WHERE id = ? FOR UPDATE', [saleId]);
    if (!s) throw notFound('Bill');
    if (s.status === 'cancelled') throw new AppError(409, 'This bill is already cancelled');
    if (s.customer_id) await conn.query('SELECT id FROM customers WHERE id = ? FOR UPDATE', [s.customer_id]);

    const [lines] = await conn.query('SELECT item_id, quantity_base FROM sale_items WHERE sale_id = ?', [saleId]);
    await lockItems(conn, lines.map((l) => l.item_id));
    for (const l of lines) await changeStock(conn, l.item_id, l.quantity_base, 'sale_cancel', saleId);
    // v_customer_balances counts only active bills -> the unpaid part leaves the balance
    await conn.query("UPDATE sales SET status = 'cancelled' WHERE id = ?", [saleId]);
  });

  res.json(await getSale(pool, saleId));
});

export default router;
