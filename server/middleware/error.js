import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

const DUPLICATES = {
  uq_suppliers_name: 'A supplier with this name already exists',
  uq_items_name: 'An item with this name already exists',
};

// Every error ends up here -> the UI always gets { error: "message" } and shows it as it is.
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = first.path.join('.');
    const msg = first.code === 'unrecognized_keys'
      ? `These fields cannot be changed: ${first.keys.join(', ')}`
      : `${field ? `${field}: ` : ''}${first.message}`;
    return res.status(400).json({ error: msg });
  }
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message });
  if (err?.code === 'ER_DUP_ENTRY') {
    const key = Object.keys(DUPLICATES).find((k) => err.sqlMessage?.includes(k));
    return res.status(400).json({ error: DUPLICATES[key] ?? 'This record already exists' });
  }
  if (err?.errno === 3819 || err?.errno === 4025) { // CHECK constraint (MySQL / MariaDB)
    return res.status(400).json({ error: 'A value is not allowed (check amounts and quantities)' });
  }
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
}
