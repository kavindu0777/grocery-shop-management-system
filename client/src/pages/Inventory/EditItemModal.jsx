
import { useEffect, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';
import { money, qty } from '../../lib/format';

export default function EditItemModal({
  open,
  item,
  onClose,
  onSaved
}) {
  const [sellingPrice, setSellingPrice] = useState('');
  const [lowStockAlert, setLowStockAlert] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Load selected item details.
  useEffect(() => {
    if (item) {
      setSellingPrice(String(item.sellingPrice ?? 0));
      setLowStockAlert(String(item.lowStockAlert ?? 0));
      setError('');
    }
  }, [item]);

  async function handleSave() {
    if (!item) return;

    const price = Number(sellingPrice);
    const alert = Number(lowStockAlert);

    if (
      sellingPrice.trim() === '' ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError('Enter a valid selling price.');
      return;
    }

    if (
      lowStockAlert.trim() === '' ||
      !Number.isFinite(alert) ||
      alert < 0
    ) {
      setError('Enter a valid low stock alert quantity.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      await api.items.update(item.id, {
        sellingPrice: price,
        lowStockAlert: alert
      });

      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Edit Item"
      onClose={onClose}
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="button"
            className="primary"
            onClick={handleSave}
            disabled={saving || !item}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </>
      }
    >
      {item && (
        <div className="edit-item-form">

          <div className="edit-item-grid">

            {/* LEFT COLUMN */}
            <div className="edit-item-column">

              <div className="edit-item-info">
                <span>Item Code</span>
                <strong>{item.code}</strong>
              </div>

              <div className="edit-item-readonly">
                <span>Supplier</span>
                <strong>{item.supplierName || '-'}</strong>
              </div>

              <label className="field">
                Selling Price (Rs.)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={sellingPrice}
                  onChange={e => setSellingPrice(e.target.value)}
                />
              </label>

            </div>

            {/* RIGHT COLUMN */}
            <div className="edit-item-column">

              <div className="edit-item-info">
                <span>Item Name</span>
                <strong>{item.name}</strong>
              </div>

              <div className="edit-item-readonly">
                <span>Current Stock</span>
                <strong>
                  {qty(item.stockQty, item.unit)}
                </strong>
              </div>

              <label className="field">
                Low Stock Alert ({item.unit})
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  value={lowStockAlert}
                  onChange={e => setLowStockAlert(e.target.value)}
                />
              </label>

            </div>

          </div>

          {error && (
            <div className="alert">{error}</div>
          )}

        </div>
      )}
    </Modal>
  );
}
