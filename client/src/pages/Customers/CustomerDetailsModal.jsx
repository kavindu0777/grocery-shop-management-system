// Customer Details popup. Owner: Kumditha.
// Loads GET /customers/:id and records payments with POST /customers/:id/payments (api.md section 6).
// Credit is a running balance - a payment is NOT matched to one bill.
import { useState } from 'react';
import Modal from '../../components/Modal/Modal';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money } from '../../lib/format';

export default function CustomerDetailsModal({ customerId, onClose, onChanged }) {
  const { data: c, error: loadError, loading, reload } = useApi(
    () => api.customers.get(customerId),
    [customerId],
  );
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Credit bills and payments together, newest first
  const history = c
    ? [
        ...c.creditBills.map((b) => ({
          key: `b-${b.billNo}`,
          date: b.date,
          type: 'Credit bill',
          ref: b.billNo,
          detail: `Bill ${money(b.billTotal)}, paid ${money(b.paidAtSale)}`,
          amount: b.creditAmount,
          credit: true,
        })),
        ...c.payments.map((p) => ({
          key: `p-${p.id}`,
          date: p.paymentDate,
          type: 'Payment',
          ref: '-',
          detail: 'Payment received',
          amount: p.amount,
          credit: false,
        })),
      ].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    : [];

  async function recordPayment() {
    const value = Number(amount);
    if (!(value > 0)) return setError('Enter an amount above 0');
    if (value > c.outstanding) return setError(`Amount cannot be more than ${money(c.outstanding)}`);
    setSaving(true);
    setError('');
    try {
      await api.customers.pay(customerId, { amount: value });
      setAmount('');
      await reload();
      onChanged?.();
    } catch (err) {
      setError(err.message); // the server's message, as it is
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title="Customer Details"
      size="lg"
      onClose={onClose}
      footer={<button onClick={onClose}>Close</button>}
    >
      {loadError && <div className="alert">{loadError}</div>}
      {loading && !c && <p className="muted">Loading...</p>}

      {c && (
        <>
          <dl className="cd-info">
            <div><dt>Customer</dt><dd>{c.name} ({c.code})</dd></div>
            <div><dt>Phone</dt><dd>{c.phone}</dd></div>
            <div><dt>Address</dt><dd>{c.address || '-'}</dd></div>
          </dl>

          <div className="cd-balance">
            <span>Outstanding Balance</span>
            <strong className={c.outstanding > 0 ? 'error' : 'ok'}>{money(c.outstanding)}</strong>
          </div>

          <div className="cd-history">
            <h3>Credit Bills and Payments</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Bill No</th>
                    <th>Details</th>
                    <th className="num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {history.length === 0 && (
                    <tr><td colSpan={5} className="empty">No credit bills or payments yet</td></tr>
                  )}
                  {history.map((h) => (
                    <tr key={h.key}>
                      <td>{h.date}</td>
                      <td>
                        <span className={`badge ${h.credit ? 'badge-yellow' : 'badge-green'}`}>{h.type}</span>
                      </td>
                      <td>{h.ref}</td>
                      <td>{h.detail}</td>
                      <td className={`num ${h.credit ? 'negative' : 'ok'}`}>
                        {h.credit ? '+' : '-'} {money(h.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="cd-pay">
            <label className="field">
              Record Payment (Rs.)
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                disabled={c.outstanding <= 0}
                placeholder={c.outstanding <= 0 ? 'Nothing owed' : 'Amount received'}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            <button
              className="primary"
              onClick={recordPayment}
              disabled={saving || c.outstanding <= 0 || amount === ''}
            >
              {saving ? 'Saving...' : 'Record Payment'}
            </button>
          </div>
          {error && <div className="alert" style={{ marginTop: '0.75rem' }}>{error}</div>}
        </>
      )}
    </Modal>
  );
}
