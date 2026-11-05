import { toMilli, milliToStr } from '../lib/money.js';

/**
 * api.md section 9: the ONLY code that changes items.stock_qty.
 * qty: + to add, - to remove, in the item's own unit (e.g. -0.25 = 250 g out of a kg item).
 * Always writes a stock_movements row too, so this must stay true:
 *   SUM(stock_movements.change_qty) per item == items.stock_qty
 */
export async function changeStock(conn, itemId, qty, reason, refId) {
  const q = milliToStr(toMilli(qty));
  await conn.query('INSERT INTO stock_movements (item_id, change_qty, reason, ref_id) VALUES (?, ?, ?, ?)', [
    itemId, q, reason, refId,
  ]);
  await conn.query('UPDATE items SET stock_qty = stock_qty + ? WHERE id = ?', [q, itemId]); // may go below 0
}

/** Lock items in id order (stops two bills that share items from deadlocking). */
export async function lockItems(conn, itemIds) {
  const ids = [...new Set(itemIds)].sort((a, b) => a - b);
  const [rows] = await conn.query(
    'SELECT id, name, unit, buying_price, selling_price, is_active FROM items WHERE id IN (?) ORDER BY id FOR UPDATE',
    [ids],
  );
  return new Map(rows.map((r) => [r.id, r]));
}
