// Customers page (UI document Images 11-13). Owner: Kumditha.
// Data: GET /customers (api.md section 6). The server calculates balances - we only show them.
import { useState } from 'react';
import { Search, UserPlus } from 'lucide-react';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money } from '../../lib/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import AddCustomerModal from '../../components/AddCustomerModal/AddCustomerModal';
import CustomerDetailsModal from './CustomerDetailsModal';
import './Customers.css';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [owesOnly, setOwesOnly] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const { data, error, loading, reload } = useApi(
    () => api.customers.list({ search, owes: owesOnly ? true : undefined }),
    [search, owesOnly],
  );

  const cards = data?.cards;
  const customers = data?.customers ?? [];

  return (
    <div className="page">
      <PageHeader title="Customers" subtitle="Manage credit customers and their balances">
        <button className="primary" onClick={() => setShowAdd(true)}>
          <UserPlus size={16} /> Add New Customer
        </button>
      </PageHeader>

      {error && <div className="alert">{error}</div>}

      <section className="cust-cards" aria-busy={loading}>
        <div className="cust-card">
          <div className="cust-card-label">Credit Customers</div>
          <div className="cust-card-value">{cards?.creditCustomers ?? 0}</div>
        </div>
        <div className="cust-card">
          <div className="cust-card-label">Customers Who Owe</div>
          <div className="cust-card-value">{cards?.customersWhoOwe ?? 0}</div>
        </div>
        <div className="cust-card">
          <div className="cust-card-label">Total Outstanding</div>
          <div className="cust-card-value error">{money(cards?.totalOutstanding)}</div>
        </div>
      </section>

      <section className="panel">
        <div className="cust-toolbar">
          <label className="cust-search">
            <Search size={16} />
            <input
              placeholder="Search by name, phone or code"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          <label className="cust-check">
            <input type="checkbox" checked={owesOnly} onChange={(e) => setOwesOnly(e.target.checked)} />
            Only customers who owe
          </label>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Address</th>
                <th className="num">Outstanding</th>
                <th>Last Purchase</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {customers.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">{loading ? 'Loading...' : 'No customers found'}</td>
                </tr>
              )}
              {customers.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => setSelectedId(c.id)}>
                  <td>{c.code}</td>
                  <td>{c.name}</td>
                  <td>{c.phone}</td>
                  <td>{c.address || '-'}</td>
                  <td className={`num ${c.owes ? 'negative' : ''}`}>{money(c.outstanding)}</td>
                  <td>{c.lastPurchase ?? '-'}</td>
                  <td>
                    <span className={`badge ${c.owes ? 'badge-red' : 'badge-green'}`}>
                      {c.owes ? 'Owes' : 'Clear'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <AddCustomerModal open={showAdd} onClose={() => setShowAdd(false)} onSaved={reload} />

      {selectedId !== null && (
        <CustomerDetailsModal
          key={selectedId}
          customerId={selectedId}
          onClose={() => setSelectedId(null)}
          onChanged={reload}
        />
      )}
    </div>
  );
}
