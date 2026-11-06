import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { money } from '../../lib/format';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;

// The server sends only days that have sales or purchases (api.md).
// For a smooth chart, show every day in the range with 0 for empty days. Display only.
function everyDay(from, to, graph) {
  const byDate = new Map(graph.map((g) => [g.date, g.sales]));
  const days = [];
  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    days.push({ date: iso, sales: byDate.get(iso) ?? 0 });
  }
  return days;
}

export default function SalesChart({ from, to, graph }) {
  const data = graph ? everyDay(from, to, graph) : [];
  return (
    <section className="panel">
      <h2>Sales Overview</h2>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 16, left: 8, bottom: 0 }}>
            <defs>
              <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2f80ed" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#2f80ed" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e6edf6" />
            <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={24} tick={{ fill: '#475569', fontSize: 12 }} />
            <YAxis tickFormatter={(v) => v.toLocaleString('en-LK')} width={70} tick={{ fill: '#475569', fontSize: 12 }}
              label={{ value: 'Amount (Rs.)', angle: -90, position: 'insideLeft', fill: '#475569', fontSize: 12 }} />
            <Tooltip formatter={(v) => [money(v), 'Sales']} labelFormatter={shortDate} />
            <Area type="monotone" dataKey="sales" stroke="#2f80ed" strokeWidth={2.5} fill="url(#salesFill)"
              dot={data.length <= 31 ? { r: 3, fill: '#2f80ed' } : false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
