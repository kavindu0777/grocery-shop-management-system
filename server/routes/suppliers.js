import { Router } from 'express';
import { z } from 'zod';
import { pool, withTransaction } from '../db.js';
import { nextNumber } from '../core/numbers.js';
import { optionalText } from '../lib/validate.js';
import { notFound } from '../lib/errors.js';

const router = Router();

const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Supplier name is required').max(100),
  contactPerson: optionalText,
  phone: z.string().trim().min(1, 'Phone number is required').max(20),
});

const SELECT = `
  SELECT s.id, s.code, s.name, s.contact_person, s.phone, b.outstanding
  FROM suppliers s JOIN v_supplier_balances b ON b.supplier_id = s.id`;

const toApi = (r) => ({
  id: r.id, code: r.code, name: r.name, contactPerson: r.contact_person, phone: r.phone, outstanding: r.outstanding,
});

// GET /suppliers?search=
router.get('/', async (req, res) => {
  const search = req.query.search ? `%${req.query.search}%` : null;
  const [rows] = await pool.query(
    `${SELECT} WHERE s.is_active = 1 ${search ? 'AND (s.name LIKE ? OR s.code LIKE ?)' : ''} ORDER BY s.id DESC`,
    search ? [search, search] : [],
  );
  res.json(rows.map(toApi));
});

// POST /suppliers   (Add New Supplier)
router.post('/', async (req, res) => {
  const body = supplierSchema.parse(req.body);
  const id = await withTransaction(async (conn) => {
    const code = await nextNumber(conn, 'SUP');
    const [r] = await conn.query('INSERT INTO suppliers (code, name, contact_person, phone) VALUES (?, ?, ?, ?)', [
      code, body.name, body.contactPerson ?? null, body.phone,
    ]);
    return r.insertId;
  });
  const [[row]] = await pool.query(`${SELECT} WHERE s.id = ?`, [id]);
  res.status(201).json(toApi(row));
});

// PUT /suppliers/:id   (Edit Supplier) - the code (SUP-001) never changes
router.put('/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const body = supplierSchema.parse(req.body);
  const [r] = await pool.query(
    'UPDATE suppliers SET name = ?, contact_person = ?, phone = ? WHERE id = ? AND is_active = 1',
    [body.name, body.contactPerson ?? null, body.phone, id],
  );
  if (r.affectedRows === 0) throw notFound('Supplier');
  const [[row]] = await pool.query(`${SELECT} WHERE s.id = ?`, [id]);
  res.json(toApi(row));
});

export default router;
