// Reports page (UI document Reports image). Owner: Kumditha.
// Data: GET /reports/:type (api.md section 8). The table is drawn from `columns` and `rows`,
// so all six reports use the same code. Print / Export PDF are done in the browser.
import { useState } from 'react';
import { Printer, FileDown } from 'lucide-react';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money, qty, todayISO } from '../../lib/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import DateRange from '../../components/DateRange/DateRange';
import './Reports.css';

const firstOfMonth = () => `${todayISO().slice(0, 8)}01`;

// asOfToday = the date picker is disabled (Stock, Low Stock, Customer Due)
const TYPES = [
  { type: 'sales', label: 'Sales', asOfToday: false },
  { type: 'purchases', label: 'Purchases', asOfToday: false },
  { type: 'suppliers', label: 'Suppliers', asOfToday: false },
  { type: 'stock', label: 'Stock', asOfToday: true },
  { type: 'low-stock', label: 'Low Stock', asOfToday: true },
  { type: 'customer-due', label: 'Customer Due', asOfToday: true },
];

// How to show each column key
const MONEY_KEYS = new Set([
  'unitPrice', 'total', 'paid', 'remaining', 'totalPurchased', 'outstanding',
]);
const QTY_KEYS = new Set(['quantity', 'stockQty', 'lowStockAlert']);
const STATUS_BADGE = { 'In Stock': 'badge-green', 'Low Stock': 'badge-yellow', 'Out of Stock': 'badge-red',
  Paid: 'badge-green', 'Partially Paid': 'badge-yellow', 'Not Paid': 'badge-red' };

function cell(key, value, row) {
  if (value === null || value === undefined || value === '') return '-';
  if (MONEY_KEYS.has(key)) return money(value);
  if (QTY_KEYS.has(key)) return qty(value);
  if (key === 'status') return <span className={`badge ${STATUS_BADGE[value] ?? 'badge-grey'}`}>{value}</span>;
  return String(value);
}

const isNumeric = (key) => MONEY_KEYS.has(key) || QTY_KEYS.has(key);
const humanize = (key) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
const totalValue = (key, v) =>
  /amount|paid|remaining|outstanding|purchased|due|profit/i.test(key) ? money(v) : String(v);

export default function Reports() {
  const [type, setType] = useState('sales');
  const [range, setRange] = useState({ from: firstOfMonth(), to: todayISO() });

  const current = TYPES.find((t) => t.type === type);
  const valid = current.asOfToday || (range.from && range.to && range.from <= range.to);

  const { data, error, loading } = useApi(
    () => (valid
      ? api.report(type, current.asOfToday ? undefined : range)
      : Promise.reject(new Error('"From" date must be before "To" date'))),
    [type, range.from, range.to],
  );

  const columns = data?.columns ?? [];
  const rows = data?.rows ?? [];
  const totals = data?.totals ? Object.entries(data.totals) : [];

  return (
    <div className="page">
      <PageHeader title="Reports" subtitle="View, print and export store reports">
        <DateRange value={range} onChange={setRange} disabled={current.asOfToday} />
        <button onClick={() => window.print()} disabled={!data}><Printer size={16} /> Print</button>
        {/* The browser's print window has "Save as PDF" - no extra library needed */}
        <button className="primary" onClick={() => window.print()} disabled={!data}>
          <FileDown size={16} /> Export PDF
        </button>
      </PageHeader>

      <div className="report-tabs" role="tablist">
        {TYPES.map((t) => (
          <button
            key={t.type}
            role="tab"
            aria-selected={t.type === type}
            className={`report-tab ${t.type === type ? 'active' : ''}`}
            onClick={() => setType(t.type)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <div className="alert">{error}</div>}

      <section className="panel report-print" aria-busy={loading}>
        <h2>{data?.title ?? `${current.label} Report`}</h2>
        <p className="muted report-period">
          {current.asOfToday ? `As of ${todayISO()}` : `${range.from} to ${range.to}`}
        </p>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className={isNumeric(col.key) ? 'num' : ''}>{col.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={Math.max(columns.length, 1)} className="empty">
                    {loading ? 'Loading...' : 'No data for this report'}
                  </td>
                </tr>
              )}
              {rows.map((row, i) => (
                <tr key={i}>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`${isNumeric(col.key) ? 'num' : ''} ${col.key === 'stockQty' && row.stockQty < 0 ? 'negative' : ''}`}
                    >
                      {cell(col.key, row[col.key], row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totals.length > 0 && (
          <dl className="report-totals">
            {totals.map(([key, value]) => (
              <div key={key}>
                <dt>{humanize(key)}</dt>
                <dd>{totalValue(key, value)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}
