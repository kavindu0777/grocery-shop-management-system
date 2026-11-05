import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { nextNumber, peekNumber } from '../core/numbers.js';
import { changeStock, lockItems } from '../core/stock.js';
import { checkWhole } from '../core/units.js';
import { AppError, notFound } from '../lib/errors.js';
import { toCents, toMilli, fromMilli, centsToStr, lineTotalCents } from '../lib/money.js';
import { todayColombo } from '../lib/dates.js';
import { id, money, qty, isoDate, optionalText } from '../lib/validate.js';

const router = Router();

const createSchema = z.object({
  supplierId: id,
  purchaseDate: isoDate.optional(),
  notes: optionalText,
  amountPaid: money.default(0),
  items: z.array(z.object({
    itemId: id,
    quantity: qty,
    unitPrice: money,              // buying price (pre-filled from inventory, editable)
    sellingPrice: money.optional(),
  })).min(1, 'Add at least one item'),
});

const paymentSchema = z.object({
  amount: money.refine((v) => v > 0, 'Amount must be more than 0'),
  paymentDate: isoDate.optional(),
});

const LIST_SELECT = `
  SELECT v.*, (SELECT COUNT(*) FROM purchase_items pi WHERE pi.purchase_id = v.id) AS item_count
  FROM v_purchase_summary v`;

const listToApi = (r) => ({
  id: r.id, invoiceNo: r.invoice_no, supplierId: r.supplier_id, supplierName: r.supplier_name,
  purchaseDate: r.purchase_date, itemCount: r.item_count, totalAmount: r.total_amount,
  paidAmount: r.paid_amount, remainingAmount: r.remaining_amount, status: r.payment_status,
  recordStatus: r.record_status,
});

async function getPurchase(db, purchaseId) {
  const [[p]] = await db.query(
    'SELECT v.*, p.notes FROM v_purchase_summary v JOIN purchases p ON p.id = v.id WHERE v.id = ?', [purchaseId]);
  if (!p) throw notFound('Purchase');
  const [items] = await db.query(
    `SELECT pi.item_id, i.code, i.name, i.unit, pi.quantity, pi.unit_price, pi.line_total
     FROM purchase_items pi JOIN items i ON i.id = pi.item_id WHERE pi.purchase_id = ? ORDER BY pi.id`, [purchaseId]);
  const [payments] = await db.query(
    'SELECT id, payment_date, amount FROM supplier_payments WHERE purchase_id = ? ORDER BY payment_date, id', [purchaseId]);
  return {
    id: p.id, invoiceNo: p.invoice_no, supplierId: p.supplier_id, supplierName: p.supplier_name,
    purchaseDate: p.purchase_date, notes: p.notes, recordStatus: p.record_status, status: p.payment_status,
    totalAmount: p.total_amount, paidAmount: p.paid_amount, remainingAmount: p.remaining_amount,
    items: items.map((i) => ({
      itemId: i.item_id, code: i.code, name: i.name, unit: i.unit,
      quantity: i.quantity, unitPrice: i.unit_price, lineTotal: i.line_total,
    })),
    payments: payments.map((x) => ({ id: x.id, paymentDate: x.payment_date, amount: x.amount })),
  };
}

// GET /purchases?from=&to=&supplierId=&search=
router.get('/', async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.from) { where.push('v.purchase_date >= ?'); params.push(isoDate.parse(req.query.from)); }
  if (req.query.to) { where.push('v.purchase_date <= ?'); params.push(isoDate.parse(req.query.to)); }
  if (req.query.supplierId) { where.push('v.supplier_id = ?'); params.push(id.parse(req.query.supplierId)); }
  if (req.query.search) { where.push('v.invoice_no LIKE ?'); params.push(`%${req.query.search}%`); }
  const [rows] = await pool.query(
    `${LIST_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY v.purchase_date DESC, v.id DESC`,
    params);
  res.json(rows.map(listToApi));
});

// GET /purchases/next-invoice   (preview; must be above /:id)
router.get('/next-invoice', async (_req, res) => {
  res.json({ invoiceNo: await peekNumber(pool, 'INV') });
});

// GET /purchases/:id   (Purchase Details popup)
router.get('/:id', async (req, res) => {
  res.json(await getPurchase(pool, id.parse(req.params.id)));
});

// POST /purchases   (Save Purchase) - one transaction
router.post('/', async (req, res) => {
  const body = createSchema.parse(req.body);
  const purchaseDate = body.purchaseDate ?? todayColombo();
  if (new Set(body.items.map((l) => l.itemId)).size !== body.items.length) {
    throw new AppError(400, 'Each item can be added only once in a purchase');
  }

  const purchaseId = await withTransaction(async (conn) => {
    const [[sup]] = await conn.query('SELECT id FROM suppliers WHERE id = ? AND is_active = 1', [body.supplierId]);
    if (!sup) throw notFound('Supplier');

    const items = await lockItems(conn, body.items.map((l) => l.itemId));
    let totalCents = 0;
    const lines = body.items.map((l) => {
      const item = items.get(l.itemId);
      if (!item) throw notFound(`Item ${l.itemId}`);
      const qtyMilli = toMilli(l.quantity);
      checkWhole(item.unit, qtyMilli);
      const priceCents = toCents(l.unitPrice);
      const lineCents = lineTotalCents(priceCents, qtyMilli);
      totalCents += lineCents;
      return { ...l, qtyMilli, priceCents, lineCents };
    });

    const paidCents = toCents(body.amountPaid);
    if (paidCents > totalCents) throw new AppError(400, 'Amount Paid cannot be more than the total');

    const invoiceNo = await nextNumber(conn, 'INV');
    const [r] = await conn.query(
      'INSERT INTO purchases (invoice_no, supplier_id, purchase_date, total_amount, notes) VALUES (?, ?, ?, ?, ?)',
      [invoiceNo, body.supplierId, purchaseDate, centsToStr(totalCents), body.notes ?? null]);
    const pid = r.insertId;

    for (const l of lines) {
      await conn.query(
        'INSERT INTO purchase_items (purchase_id, item_id, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?)',
        [pid, l.itemId, fromMilli(l.qtyMilli), centsToStr(l.priceCents), centsToStr(l.lineCents)]);
      await changeStock(conn, l.itemId, fromMilli(l.qtyMilli), 'purchase', pid);
      await conn.query(
        'UPDATE items SET buying_price = ?, selling_price = COALESCE(?, selling_price) WHERE id = ?',
        [centsToStr(l.priceCents), l.sellingPrice ?? null, l.itemId]);
    }

    if (paidCents > 0) { // first payment, dated purchaseDate
      await conn.query('INSERT INTO supplier_payments (purchase_id, amount, payment_date) VALUES (?, ?, ?)',
        [pid, centsToStr(paidCents), purchaseDate]);
    }
    return pid;
  });

  const p = await getPurchase(pool, purchaseId);
  res.status(201).json({
    id: p.id, invoiceNo: p.invoiceNo, totalAmount: p.totalAmount,
    paidAmount: p.paidAmount, remainingAmount: p.remainingAmount, status: p.status,
  });
});

// POST /purchases/:id/payments   (Settle Payment)
router.post('/:id/payments', async (req, res) => {
  const purchaseId = id.parse(req.params.id);
  const body = paymentSchema.parse(req.body);

  await withTransaction(async (conn) => {
    const [[p]] = await conn.query('SELECT id, status FROM purchases WHERE id = ? FOR UPDATE', [purchaseId]);
    if (!p) throw notFound('Purchase');
    if (p.status === 'cancelled') throw new AppError(409, 'A cancelled purchase cannot be paid');
    const [[v]] = await conn.query('SELECT remaining_amount FROM v_purchase_summary WHERE id = ?', [purchaseId]);
    if (toCents(body.amount) > toCents(v.remaining_amount)) {
      throw new AppError(400, `Payment cannot be more than the remaining amount (${v.remaining_amount})`);
    }
    await conn.query('INSERT INTO supplier_payments (purchase_id, amount, payment_date) VALUES (?, ?, ?)',
      [purchaseId, body.amount, body.paymentDate ?? todayColombo()]);
  });

  res.status(201).json(await getPurchase(pool, purchaseId));
});

// POST /purchases/:id/cancel   (only if no payment recorded)
router.post('/:id/cancel', async (req, res) => {
  const purchaseId = id.parse(req.params.id);

  await withTransaction(async (conn) => {
    const [[p]] = await conn.query('SELECT id, status FROM purchases WHERE id = ? FOR UPDATE', [purchaseId]);
    if (!p) throw notFound('Purchase');
    if (p.status === 'cancelled') throw new AppError(409, 'This purchase is already cancelled');
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM supplier_payments WHERE purchase_id = ?', [purchaseId]);
    if (n > 0) throw new AppError(409, 'Cannot cancel: a payment has already been recorded for this purchase');

    const [lines] = await conn.query('SELECT item_id, quantity FROM purchase_items WHERE purchase_id = ?', [purchaseId]);
    await lockItems(conn, lines.map((l) => l.item_id));
    for (const l of lines) await changeStock(conn, l.item_id, -l.quantity, 'purchase_cancel', purchaseId);
    await conn.query("UPDATE purchases SET status = 'cancelled' WHERE id = ?", [purchaseId]);
  });

  res.json(await getPurchase(pool, purchaseId));
});

export default router;
