// Dashboard (UI document Image 2). Owner: <you>. Data: GET /dashboard (api.md section 2)
import { useState } from 'react';
import { ShoppingCart, ShoppingBasket, ChartColumn, Users } from 'lucide-react';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money, todayISO } from '../../lib/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import DateRange from '../../components/DateRange/DateRange';
import StatCard from './StatCard';
import SalesChart from './SalesChart';
import LowStockTable from './LowStockTable';
import './Dashboard.css';

const firstOfMonth = () => `${todayISO().slice(0, 8)}01`;

// "1 bill", "3 bills"
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function Dashboard() {
  const [range, setRange] = useState({ from: firstOfMonth(), to: todayISO() });
  // a full date with a 4-digit year (a mistyped year like 212026 is not sent)
  const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d ?? '');
  const datesOk = isDate(range.from) && isDate(range.to);
  const valid = datesOk && range.from <= range.to;

  const { data, error, loading } = useApi(
    () => (valid
      ? api.dashboard(range)
      : Promise.reject(new Error(datesOk
        ? '"From" date must be before "To" date'
        : 'Please enter a full date with a 4-digit year in both boxes'))),
    [range.from, range.to],
  );

  return (
    <div className="page">
      <PageHeader title="Dashboard" subtitle="Overview of your store performance and key information">
        <DateRange value={range} onChange={setRange} />
      </PageHeader>

      {error && <div className="alert">{error}</div>}

      {data?.noCostItems?.length > 0 && (
        <div className="alert dash-warning" role="status">
          <strong>Profit may be too high.</strong>{' '}
          {data.noCostItems.length === 1
            ? 'This item was sold before any buying price was saved, so its full selling price is counted as profit: '
            : 'These items were sold before any buying price was saved, so their full selling price is counted as profit: '}
          {data.noCostItems.map((i) => `${i.name} (${i.code})`).join(', ')}.          {data.noCostItems.length === 1
            ? ' Enter its purchase so new sales use the right cost.'
            : ' Enter their purchases so new sales use the right cost.'}
        </div>
      )}

      <section className="stats" aria-busy={loading}>
        <StatCard
          tone="blue"
          icon={ShoppingCart}
          label="Total Sales"
          value={data?.totalSales}
          note={data && `${plural(data.billCount, 'bill')} · cancelled bills not counted`}
          info="The total of every bill in the selected dates. Cancelled bills are left out."
        />
        <StatCard
          tone="green"
          icon={ShoppingBasket}
          label="Total Purchases"
          value={data?.totalPurchases}
          note={data && (
            data.purchaseCount === 0 ? 'No purchases in these dates'
              : data.purchaseUnpaid > 0
                ? `${plural(data.purchaseCount, 'invoice')} · ${money(data.purchaseUnpaid)} unpaid to suppliers`
                : `${plural(data.purchaseCount, 'invoice')} · all paid`)}
          info="The total of every supplier invoice in the selected dates. Cancelled purchases are left out. This is NOT taken away from profit: stock bought now may be sold later."
        />
        <StatCard
          tone="yellow"
          icon={ChartColumn}
          label="Profit"
          value={data?.profit}
          note={data && (data.billCount === 0
            ? 'No sales in these dates'
            : `${data.profitMargin}% of sales · on items sold`)}
          info="For every item sold: (selling price - buying price) x quantity, added together. Example: rice bought at Rs. 240/kg and sold at Rs. 280/kg gives Rs. 40 profit per kg. The buying price is the one saved when the bill was made, so later price changes do not change past profit."
        />
        <StatCard
          tone="red"
          icon={Users}
          label="Total Customer Due Balance"
          value={data?.customerDue}
          note={data && `Owed by ${plural(data.customersWhoOwe, 'customer')} · as of today`}
          info="What credit customers owe right now (unpaid parts of their bills minus their payments). It does not change with the selected dates."
        />
      </section>

      <SalesChart from={range.from} to={range.to} graph={data?.graph} />
      <LowStockTable items={data?.lowStock} />
    </div>
  );
}
