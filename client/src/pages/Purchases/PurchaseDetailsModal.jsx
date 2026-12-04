
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';

const money = value =>
  Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function PurchaseDetailsModal({
  open,
  onClose,
  onSaved,
  purchase: listRow,
}) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // The list row has no items or payments, so load the full purchase
  // from GET /purchases/:id when the popup opens.
  const [fullPurchase, setFullPurchase] = useState(null);
  const listRowId = listRow?.id;

  useEffect(() => {
    if (!open || !listRowId) return;
    let active = true;
    setPaymentAmount('');
    setError('');
    setFullPurchase(null);
    api.purchases.get(listRowId)
      .then(data => { if (active) setFullPurchase(data); })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [open, listRowId]);

  const purchase = fullPurchase ?? listRow;

  const details = useMemo(() => {
    if (!purchase) return null;

    const items = purchase.items ?? purchase.purchaseItems ?? [];
    const history = purchase.paymentHistory ??
      purchase.payments ?? [];

    const total = Number(
      purchase.totalAmount ?? purchase.purchaseTotal ??
      purchase.total ?? 0
    );

    const paid = Number(
      purchase.amountPaid ?? purchase.paidAmount ??
      purchase.totalPaid ?? history.reduce(
        (sum, payment) => sum + Number(payment.amount || 0), 0
      )
    );

    const remaining = Math.max(
      0,
      Number(purchase.remainingAmount ?? purchase.balance ?? total - paid)
    );

    const status = purchase.status ?? (remaining <= 0
      ? 'Paid'
      : paid > 0
        ? 'Partially Paid'
        : 'Not Paid');

    return {
      ...purchase,
      items,
      history,
      total,
      paid,
      remaining,
      status,
    };
  }, [purchase]);

  const handleSettle = async event => {
    event.preventDefault();
    setError('');

    const amount = Number(paymentAmount);

    if (!details) return;

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid payment amount.');
      return;
    }

    if (amount > details.remaining) {
      setError('Payment cannot exceed the remaining balance.');
      return;
    }

    try {
      setSaving(true);

      // POST /purchases/:id/payments returns the updated purchase
      const updated = await api.purchases.pay(details.id, { amount });
      setFullPurchase(updated);

      setPaymentAmount('');
      await onSaved?.();
    } catch (err) {
      setError(
        err?.response?.data?.message || err.message ||
        'Unable to record payment.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (!details) {
    return (
      <Modal open={open} title="Purchase Details"
        onClose={onClose} size="lg">
        <p className="muted">Select a purchase to view its details.</p>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      title="Purchase Details"
      onClose={onClose}
      size="lg"
      footer={
        <button type="button"
          className="purchase-btn purchase-btn-light"
          onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="purchase-details-layout">

        <div className="purchase-details-main">
          <div className="details-summary-grid">
            <div>
              <small>Invoice No.</small>
              <strong>{details.invoiceNo ?? details.invoiceNumber ?? '-'}</strong>
            </div>

            <div>
              <small>Supplier Name</small>
              <strong>
                {details.supplierName ??
                  details.supplier?.name ?? '-'}
              </strong>
            </div>

            <div>
              <small>Purchase Date</small>
              <strong>
                {details.purchaseDate
                  ? new Date(details.purchaseDate).toLocaleDateString()
                  : '-'}
              </strong>
            </div>

            <div>
              <small>Status</small>
              <strong>
                <span className={`status-badge ${
                  details.status === 'Paid' ? 'status-paid' :
                  details.status === 'Partially Paid'
                    ? 'status-partial' : 'status-unpaid'
                }`}>
                  {details.status}
                </span>
              </strong>
            </div>
          </div>

          <h4 className="section-heading">
            Items ({details.items.length})
          </h4>

          <div className="purchase-table-wrapper">
            <table className="purchase-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item Name</th>
                  <th>Code</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Unit Price (Rs.)</th>
                  <th>Total (Rs.)</th>
                </tr>
              </thead>

              <tbody>
                {details.items.map((item, index) => {
                  const qty = Number(item.quantity || 0);
                  const price = Number(
                    item.buyingPrice ?? item.unitPrice ??
                    item.purchasePrice ?? 0
                  );

                  return (
                    <tr key={item.id ?? item._id ?? index}>
                      <td>{index + 1}</td>
                      <td>{item.name ?? item.itemName ?? item.item?.name}</td>
                      <td>{item.code ?? item.itemCode ?? item.item?.code ?? '-'}</td>
                      <td>{qty}</td>
                      <td>{item.unit ?? item.item?.unit ?? '-'}</td>
                      <td>{money(price)}</td>
                      <td>{money(item.total ?? qty * price)}</td>
                    </tr>
                  );
                })}

                {details.items.length === 0 && (
                  <tr>
                    <td colSpan="7" className="empty-table">
                      No item details available.
                    </td>
                  </tr>
                )}
              </tbody>

              <tfoot>
                <tr>
                  <td colSpan="6" className="total-label">
                    Purchase Total (Rs.)
                  </td>
                  <td><strong>{money(details.total)}</strong></td>
                </tr>
              </tfoot>
            </table>
          </div>

          <h4 className="section-heading">Payment History</h4>

          <div className="purchase-table-wrapper">
            <table className="purchase-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Payment Date</th>
                  <th>Amount (Rs.)</th>
                </tr>
              </thead>

              <tbody>
                {details.history.map((payment, index) => (
                  <tr key={payment.id ?? payment._id ?? index}>
                    <td>{index + 1}</td>
                    <td>
                      {payment.paymentDate || payment.date
                        ? new Date(
                            payment.paymentDate ?? payment.date
                          ).toLocaleDateString()
                        : '-'}
                    </td>
                    <td>{money(payment.amount)}</td>
                  </tr>
                ))}

                {details.history.length === 0 && (
                  <tr>
                    <td colSpan="3" className="empty-table">
                      No payment history available.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="purchase-details-side">
          <div className="amount-summary">
            <div>
              <span>Purchase Total (Rs.)</span>
              <strong>{money(details.total)}</strong>
            </div>

            <div>
              <span>Total Paid (Rs.)</span>
              <strong className="amount-green">
                {money(details.paid)}
              </strong>
            </div>

            <div>
              <span>Balance (Rs.)</span>
              <strong className="amount-red">
                {money(details.remaining)}
              </strong>
            </div>

            <div>
              <span>Status</span>
              <span className={`status-badge ${
                details.status === 'Paid' ? 'status-paid' :
                details.status === 'Partially Paid'
                  ? 'status-partial' : 'status-unpaid'
              }`}>
                {details.status}
              </span>
            </div>
          </div>

          <div className="settlement-box">
            <h4>Settle Payment</h4>

            {details.remaining > 0 ? (
              <form onSubmit={handleSettle}>
                <div className="form-field">
                  <label>Amount to Pay (Rs.)</label>
                  <input
                    type="number"
                    min="0.01"
                    max={details.remaining}
                    step="0.01"
                    placeholder="Enter payment amount"
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    required
                  />
                </div>

                <small className="muted">
                  Outstanding: Rs. {money(details.remaining)}
                </small>

                <button type="submit"
                  className="purchase-btn purchase-btn-primary full-width"
                  disabled={saving}>
                  {saving ? 'Saving...' : 'Settle Payment'}
                </button>
              </form>
            ) : (
              <p className="fully-paid-message">
                This purchase has been fully paid.
              </p>
            )}

            {error && <p className="purchase-error">{error}</p>}
          </div>
        </aside>
      </div>
    </Modal>
  );
}
