import { qty } from '../../lib/format';

export default function LowStockTable({ items }) {
  return (
    <section className="panel">
      <h2>Low Stock Items</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Item Code</th><th>Item Name</th><th className="num">Current Stock</th><th>Unit</th></tr>
          </thead>
          <tbody>
            {items?.map((i) => (
              <tr key={i.id}>
                <td>{i.code}</td>
                <td>{i.name}</td>
                <td className={`num ${i.stockQty < 0 ? 'negative' : ''}`}>{qty(i.stockQty)}</td>
                <td>{i.unit}</td>
              </tr>
            ))}
            {items && items.length === 0 && (
              <tr><td colSpan={4} className="empty">All items are above their low stock alert.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
