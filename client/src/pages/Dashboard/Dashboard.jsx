// Dashboard (UI document Image 2). Owner: <you>. Data: GET /dashboard (api.md section 2)
import { useState } from 'react';
import { ShoppingCart, ShoppingBasket, ChartColumn, Users } from 'lucide-react';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { todayISO } from '../../lib/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import DateRange from '../../components/DateRange/DateRange';
import StatCard from './StatCard';
import SalesChart from './SalesChart';
import LowStockTable from './LowStockTable';
import './Dashboard.css';

const firstOfMonth = () => `${todayISO().slice(0, 8)}01`;

export default function Dashboard() {
  const [range, setRange] = useState({ from: firstOfMonth(), to: todayISO() });
  const valid = range.from && range.to && range.from <= range.to;

  const { data, error, loading } = useApi(
    () => (valid ? api.dashboard(range) : Promise.reject(new Error('"From" date must be before "To" date'))),
    [range.from, range.to],
  );

  return (
    <div className="page">
      <PageHeader title="Dashboard" subtitle="Overview of your store performance and key information">
        <DateRange value={range} onChange={setRange} />
      </PageHeader>

      {error && <div className="alert">{error}</div>}

      <section className="stats" aria-busy={loading}>
        <StatCard tone="blue" icon={ShoppingCart} label="Total Sales" value={data?.totalSales} />
        <StatCard tone="green" icon={ShoppingBasket} label="Total Purchases" value={data?.totalPurchases} />
        <StatCard tone="yellow" icon={ChartColumn} label="Profit" value={data?.profit} />
        <StatCard tone="red" icon={Users} label="Total Customer Due Balance" value={data?.customerDue} />
      </section>

      <SalesChart from={range.from} to={range.to} graph={data?.graph} />
      <LowStockTable items={data?.lowStock} />
    </div>
  );
}
