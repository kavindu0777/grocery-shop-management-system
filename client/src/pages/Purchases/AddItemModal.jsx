
import { useEffect, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';

const initialForm = {
  name: '',
  unit: '',
  lowStockAlert: '',
};

const units = ['pcs', 'kg', 'g', 'L', 'ml', 'pack', 'bottle', 'box'];

function getResult(response) {
  return response?.data ?? response;
}

export default function AddItemModal({
  open,
  onClose,
  onSaved,
  supplierId,
}) {
  const [form, setForm] = useState(initialForm);
  const [itemCode, setItemCode] = useState('Auto Generated');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(initialForm);
      setItemCode('Auto Generated');
      setError('');
    }
  }, [open]);

  const update = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }));
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');

    if (!form.name.trim() || !form.unit || !supplierId) {
      setError('Enter an item name, select a unit and select a supplier.');
      return;
    }

    const lowStockAlert = form.lowStockAlert === ''
      ? 0
      : Number(form.lowStockAlert);

    if (!Number.isFinite(lowStockAlert) || lowStockAlert < 0) {
      setError('Enter a valid low stock alert quantity.');
      return;
    }

    try {
      setSaving(true);

      const response = await api.items.create({
        name: form.name.trim(),
        unit: form.unit,
        lowStockAlert,
        supplierId,
      });

      const savedItem = getResult(response);

      onSaved?.({
        ...savedItem,
        name: savedItem?.name ?? form.name.trim(),
        unit: savedItem?.unit ?? form.unit,
        id: savedItem?.id ?? savedItem?._id,
        code: savedItem?.code ?? savedItem?.itemCode ?? '',
      });

      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.message || err.message ||
        'Unable to save the item. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Add New Item"
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="purchase-btn purchase-btn-light"
            onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="add-item-form"
            className="purchase-btn purchase-btn-primary"
            disabled={saving}>
            {saving ? 'Saving...' : 'Save Item'}
          </button>
        </>
      }
    >
      <form id="add-item-form" onSubmit={handleSave}
        className="purchase-form">

        <div className="form-field">
          <label>Item Code</label>
          <div className="generated-field">
            <span>{itemCode}</span>
            <small>Auto Generated</small>
          </div>
        </div>

        <div className="form-field">
          <label>Item Name <span className="required">*</span></label>
          <input
            type="text"
            placeholder="Enter item name"
            value={form.name}
            onChange={e => update('name', e.target.value)}
            required
          />
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label>Low Stock Alert</label>
            <input
              type="number"
              min="0"
              step="any"
              placeholder="Enter quantity"
              value={form.lowStockAlert}
              onChange={e => update('lowStockAlert', e.target.value)}
            />
          </div>

          <div className="form-field">
            <label>Unit <span className="required">*</span></label>
            <select
              value={form.unit}
              onChange={e => update('unit', e.target.value)}
              required
            >
              <option value="">Select unit</option>
              {units.map(unit => (
                <option key={unit} value={unit}>{unit}</option>
              ))}
            </select>
          </div>
        </div>

        {error && <p className="purchase-error">{error}</p>}
      </form>
    </Modal>
  );
}
