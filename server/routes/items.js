import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { nextNumber } from '../core/numbers.js';
import { AppError, notFound } from '../lib/errors.js';
import { id, money } from '../lib/validate.js';

const router = Router();

// Status is calculated, never stored.
export const ITEM_SELECT = `
  SELECT i.*, s.name AS supplier_name,
    CASE
      WHEN i.stock_qty <= 0 THEN 'Out of Stock'
      WHEN i.stock_qty < i.low_stock_alert THEN 'Low Stock'
      ELSE 'In Stock'
    END AS status
  FROM items i
  JOIN suppliers s ON s.id = i.supplier_id`;

export const LOW_STOCK_WHERE = 'i.is_active = 1 AND (i.stock_qty < i.low_stock_alert OR i.stock_qty <= 0)';

export const itemToApi = (r) => ({
  id: r.id, code: r.code, name: r.name, supplierId: r.supplier_id, supplierName: r.supplier_name,
  unit: r.unit, buyingPrice: r.buying_price, sellingPrice: r.selling_price,
  stockQty: r.stock_qty, lowStockAlert: r.low_stock_alert, status: r.status,
});

const STATUS = { in: 'In Stock', low: 'Low Stock', out: 'Out of Stock' };

const createSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required').max(150),
  unit: z.enum(['kg', 'L', 'pcs', 'bottle', 'packet'], { message: 'Choose a unit: kg, L, pcs, bottle or packet' }),
  lowStockAlert: z.coerce.number().nonnegative().default(0),
  supplierId: id,
});

// Edit Item: ONLY these two. strict() -> 400 if name/unit/stock/... is sent.
const editSchema = z.object({
  sellingPrice: money.optional(),
  lowStockAlert: z.coerce.number().nonnegative().optional(),
}).strict();

async function getItem(db, itemId) {
  const [[row]] = await db.query(`${ITEM_SELECT} WHERE i.id = ?`, [itemId]);
  if (!row) throw notFound('Item');
  return itemToApi(row);
}

// GET /items?search=&supplierId=&status=in|low|out
router.get('/', async (req, res) => {
  const where = ['i.is_active = 1'];
  const params = [];
  if (req.query.search) {
    where.push('(i.name LIKE ? OR i.code LIKE ?)');
    params.push(`%${req.query.search}%`, `%${req.query.search}%`);
  }
  if (req.query.supplierId) {
    where.push('i.supplier_id = ?');
    params.push(id.parse(req.query.supplierId));
  }
  let sql = `${ITEM_SELECT} WHERE ${where.join(' AND ')}`;
  if (req.query.status) {
    const status = z.enum(['in', 'low', 'out']).parse(req.query.status);
    sql = `SELECT * FROM (${sql}) t WHERE t.status = ?`;
    params.push(STATUS[status]);
  }
  const [rows] = await pool.query(`${sql} ORDER BY id DESC`, params);
  res.json(rows.map(itemToApi));
});

router.get('/:id', async (req, res) => {
  res.json(await getItem(pool, id.parse(req.params.id)));
});

// POST /items   (Add New Item, opened from Add New Purchase)
router.post('/', async (req, res) => {
  const body = createSchema.parse(req.body);
  const newId = await withTransaction(async (conn) => {
    const [[sup]] = await conn.query('SELECT id FROM suppliers WHERE id = ? AND is_active = 1', [body.supplierId]);
    if (!sup) throw notFound('Supplier');
    const code = await nextNumber(conn, 'ITM');
    const [r] = await conn.query(
      'INSERT INTO items (code, name, supplier_id, unit, low_stock_alert) VALUES (?, ?, ?, ?, ?)',
      [code, body.name, body.supplierId, body.unit, body.lowStockAlert],
    );
    return r.insertId;
  });
  res.status(201).json(await getItem(pool, newId));
});

// PUT /items/:id   (Edit Item)
router.put('/:id', async (req, res) => {
  const itemId = id.parse(req.params.id);
  const body = editSchema.parse(req.body);
  const sets = [];
  const params = [];
  if (body.sellingPrice !== undefined) { sets.push('selling_price = ?'); params.push(body.sellingPrice); }
  if (body.lowStockAlert !== undefined) { sets.push('low_stock_alert = ?'); params.push(body.lowStockAlert); }
  if (!sets.length) throw new AppError(400, 'Nothing to update');
  const [r] = await pool.query(`UPDATE items SET ${sets.join(', ')} WHERE id = ?`, [...params, itemId]);
  if (!r.affectedRows) throw notFound('Item');
  res.json(await getItem(pool, itemId));
});

export default router;
