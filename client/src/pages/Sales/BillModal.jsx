
import { useCallback, useEffect, useState } from 'react';
import { Printer, Ban, X, Pencil } from 'lucide-react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';
import { money, qty } from '../../lib/format';

export default function BillModal({ open, billId, onClose, onSaved, onEdit }) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const loadBill = useCallback(async () => {
    if (!billId) return;

    setLoading(true);
    setError('');

    try {
      const result = await api.sales.get(billId);
      setBill(result);
    } catch (err) {
      setError(err.message || 'Unable to load bill details.');
    } finally {
      setLoading(false);
    }
  }, [billId]);

  useEffect(() => {
    if (open && billId) {
      setBill(null);
      loadBill();
    }
  }, [open, billId, loadBill]);

  // Safety: never leave the print class behind when the popup closes.
  useEffect(() => {
    if (!open) document.body.classList.remove('print-bill');
    return () => document.body.classList.remove('print-bill');
  }, [open]);

  const cancelBill = async () => {
    if (!window.confirm(
      'Are you sure you want to cancel this bill? This action cannot be undone.'
    )) {
      return;
    }

    setCancelling(true);
    setError('');

    try {
      await api.sales.cancel(billId);

      // Reload to display the updated cancelled status.
      await loadBill();

      // Refresh the Sales History in the parent page.
      onSaved?.();
    } catch (err) {
      setError(err.message || 'Unable to cancel this bill.');
    } finally {
      setCancelling(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return '-';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    return date.toLocaleString('en-LK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const isCancelled = bill?.status?.toLowerCase() === 'cancelled';

  // Print only the bill. The body class switches on the print rules in
  // Sales.css and is removed again when the print window closes.
  const printBill = () => {
    document.body.classList.add('print-bill');
    const done = () => {
      document.body.classList.remove('print-bill');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  };

  return (
    <Modal
      open={open}
      title="Bill Details"
      onClose={onClose}
      size="lg"
      footer={
        <div className="bill-print-actions">
          {bill && !isCancelled && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(bill)}
              disabled={cancelling || loading}
            >
              <Pencil size={16} />
              Edit Bill
            </button>
          )}

          {bill && !isCancelled && (
            <button
              type="button"
              onClick={cancelBill}
              disabled={cancelling || loading}
            >
              <Ban size={16} />
              {cancelling ? 'Cancelling...' : 'Cancel Bill'}
            </button>
          )}

          <button
            type="button"
            className="primary"
            onClick={printBill}
            disabled={!bill || loading}
          >
            <Printer size={16} />
            Print Bill
          </button>

          <button type="button" onClick={onClose}>
            <X size={16} />
            Close
          </button>
        </div>
      }
    >
      {loading && <p className="muted">Loading bill details...</p>}

      {error && <div className="alert">{error}</div>}

      {!loading && bill && (
        <div className={`bill-print ${isCancelled ? 'bill-cancelled' : ''}`}>
          <div className="bill-print-heading">
            <h2>Nandasiri Stores</h2>
            <p>Grocery Shop Management</p>
            <h3>Sales Bill</h3>

            {isCancelled && (
              <div className="bill-cancelled-label">
                CANCELLED
              </div>
            )}
          </div>

          <div className="bill-print-info">
            <p>
              <strong>Bill No:</strong> {bill.billNo}
            </p>

            <p>
              <strong>Date:</strong> {formatDate(bill.dateTime)}
            </p>

            <p>
              <strong>Status:</strong> {bill.status}
            </p>

            {bill.customer && (
              <>
                <p>
                  <strong>Customer:</strong> {bill.customer.name}
                </p>

                {bill.customer.phone && (
                  <p>
                    <strong>Phone:</strong> {bill.customer.phone}
                  </p>
                )}

                {bill.customer.address && (
                  <p>
                    <strong>Address:</strong> {bill.customer.address}
                  </p>
                )}
              </>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item</th>
                  <th>Quantity</th>
                  <th className="num">Unit Price</th>
                  <th className="num">Total</th>
                </tr>
              </thead>

              <tbody>
                {(bill.items ?? []).map((item, index) => (
                  <tr key={`${item.itemId}-${index}`}>
                    <td>{index + 1}</td>
                    <td>{item.name}</td>
                    <td>
                      {qty(item.quantityEntered, item.unitEntered)}
                    </td>
                    <td className="num">
                      {money(item.unitPrice)}
                    </td>
                    <td className="num">
                      {money(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bill-print-totals">
            <p>
              <span>Total Amount</span>
              <strong>{money(bill.totalAmount)}</strong>
            </p>

            <p>
              <span>Amount Paid</span>
              <strong>{money(bill.amountPaid)}</strong>
            </p>

            <p>
              <span>Balance</span>
              <strong>{money(bill.balance)}</strong>
            </p>
          </div>

          <p className="bill-print-thanks">
            Thank you. Come Again!
          </p>
        </div>
      )}
    </Modal>
  );
}
