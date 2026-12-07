import { Router } from 'express';
import { pool } from '../db.js';
import { readDateRange } from '../lib/dates.js';
import { ITEM_SELECT, LOW_STOCK_WHERE } from './items.js';

const router = Router();

// GET /dashboard?from=&to=   (default today)
router.get('/', async (req, res) => {
  const { from, to, toNext } = readDateRange(req.query);

  const [[sales]] = await pool.query(
    `SELECT COALESCE(SUM(total_amount), 0) AS v, COUNT(*) AS n FROM sales
     WHERE status = 'active' AND sale_date >= ? AND sale_date < ?`, [from, toNext]);

  // purchases in the range + how much of them is still unpaid to suppliers
  const [[purchases]] = await pool.query(
    `SELECT COALESCE(SUM(total_amount), 0) AS v, COUNT(*) AS n,
            COALESCE(SUM(remaining_amount), 0) AS unpaid
     FROM v_purchase_summary
     WHERE record_status = 'active' AND purchase_date BETWEEN ? AND ?`, [from, to]);

  // (unitPrice - costPrice) x quantityBase, costPrice = buying price saved when the sale was completed
  const [[profit]] = await pool.query(
    `SELECT COALESCE(ROUND(SUM((si.unit_price - si.cost_price) * si.quantity_base), 2), 0) AS v
     FROM sale_items si JOIN sales s ON s.id = si.sale_id
     WHERE s.status = 'active' AND s.sale_date >= ? AND s.sale_date < ?`, [from, toNext]);

  // Items sold in the range with NO buying price saved (sold before their first
  // purchase was entered). Their whole selling price counts as profit, so the
  // dashboard warns about them.
  const [noCost] = await pool.query(
    `SELECT DISTINCT i.code, i.name
     FROM sale_items si JOIN sales s ON s.id = si.sale_id JOIN items i ON i.id = si.item_id
     WHERE s.status = 'active' AND s.sale_date >= ? AND s.sale_date < ?
       AND si.cost_price = 0 AND si.unit_price > 0
     ORDER BY i.code`, [from, toNext]);

  // Right now - ignores from/to
  const [[due]] = await pool.query(
    `SELECT COALESCE(SUM(GREATEST(b.outstanding, 0)), 0) AS v,
            COALESCE(SUM(b.outstanding > 0), 0) AS owing
     FROM v_customer_balances b JOIN customers c ON c.id = b.customer_id WHERE c.is_active = 1`);

  const [lowStock] = await pool.query(`${ITEM_SELECT} WHERE ${LOW_STOCK_WHERE} ORDER BY i.stock_qty`);

  // One entry per day that has sales or purchases
  const [graph] = await pool.query(
    `SELECT d AS date, SUM(sales) AS sales, SUM(purchases) AS purchases FROM (
       SELECT DATE_FORMAT(sale_date, '%Y-%m-%d') AS d, total_amount AS sales, 0 AS purchases FROM sales
       WHERE status = 'active' AND sale_date >= ? AND sale_date < ?
       UNION ALL
       SELECT DATE_FORMAT(purchase_date, '%Y-%m-%d'), 0, total_amount FROM purchases
       WHERE status = 'active' AND purchase_date BETWEEN ? AND ?
     ) t GROUP BY d ORDER BY d`, [from, toNext, from, to]);

  res.json({
    totalSales: sales.v,
    totalPurchases: purchases.v,
    profit: profit.v,
    customerDue: due.v,
    // explanations for the four cards
    billCount: Number(sales.n),
    purchaseCount: Number(purchases.n),
    purchaseUnpaid: Number(purchases.unpaid),
    profitMargin: sales.v > 0 ? Math.round((profit.v / sales.v) * 1000) / 10 : 0, // % of sales, 1 decimal
    customersWhoOwe: Number(due.owing),
    noCostItems: noCost.map((r) => ({ code: r.code, name: r.name })),
    graph: graph.map((g) => ({ date: g.date, sales: Number(g.sales), purchases: Number(g.purchases) })),
    lowStock: lowStock.map((r) => ({
      id: r.id, code: r.code, name: r.name, unit: r.unit, stockQty: r.stock_qty, lowStockAlert: r.low_stock_alert,
    })),
  });
});

export default router;
