
import { useEffect, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';

const initialForm = {
  name: '',
  unit: '',
  lowStockAlert: '',
  size: '',
  sizeUnit: 'g',
};

// The five units the server accepts (UI document / docs/api.md section 4)
const units = [
  { value: 'kg', label: 'kg (sold loose by weight)' },
  { value: 'L', label: 'L (sold loose by volume)' },
  { value: 'packet', label: 'packet' },
  { value: 'bottle', label: 'bottle' },
  { value: 'pcs', label: 'pcs (pieces)' },
];

// Packed items carry their size in the name: "Milk Powder (Anchor) 400g"
const PACKED = ['packet', 'bottle', 'pcs'];
const SIZE_REQUIRED = ['packet', 'bottle'];
const sizeUnits = ['g', 'kg', 'ml', 'L'];

// true when the name already has a size in it, like "... 400g" or "... 1 L"
const hasSizeInName = (name) => /\d+(\.\d+)?\s?(g|kg|ml|l)\b/i.test(name);

// the name that will be saved
function finalName(form) {
  const name = form.name.trim().replace(/\s+/g, ' ');
  if (!PACKED.includes(form.unit) || !form.size || hasSizeInName(name)) return name;
  return `${name} ${Number(form.size)}${form.sizeUnit}`;
}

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
    setError('');   // old message goes away as soon as the user fixes a field
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError('');

    if (!supplierId) {
      setError('Select the supplier in the purchase first, then add the item.');
      return;
    }

    if (!form.name.trim() || !form.unit) {
      setError('Enter an item name and select a unit.');
      return;
    }

    if (form.size !== '' && !(Number(form.size) > 0)) {
      setError('Pack size must be more than 0.');
      return;
    }

    if (SIZE_REQUIRED.includes(form.unit) && !form.size && !hasSizeInName(form.name)) {
      setError(`Enter the pack size (for example 400 g) so the ${form.unit} size shows in the item name.`);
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
        name: finalName(form),
        unit: form.unit,
        lowStockAlert,
        supplierId,
      });

      const savedItem = getResult(response);

      onSaved?.({
        ...savedItem,
        name: savedItem?.name ?? finalName(form),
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
            placeholder="e.g. Milk Powder (Anchor)"
            value={form.name}
            onChange={e => update('name', e.target.value)}
            required
          />
        </div>

        <div className="form-grid">
          <div className="form-field">
            <label>Unit <span className="required">*</span></label>
            <select
              value={form.unit}
              onChange={e => update('unit', e.target.value)}
              required
            >
              <option value="">Select unit</option>
              {units.map(unit => (
                <option key={unit.value} value={unit.value}>{unit.label}</option>
              ))}
            </select>
          </div>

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
        </div>

        {PACKED.includes(form.unit) && (
          <div className="form-field">
            <label>
              Pack Size{' '}
              {SIZE_REQUIRED.includes(form.unit)
                ? <span className="required">*</span>
                : <small className="muted">(optional for pcs)</small>}
            </label>
            <div className="form-grid">
              <input
                type="number"
                min="0"
                step="any"
                placeholder="e.g. 400"
                value={form.size}
                onChange={e => update('size', e.target.value)}
                aria-label="Pack size"
              />
              <select
                value={form.sizeUnit}
                onChange={e => update('sizeUnit', e.target.value)}
                aria-label="Pack size unit"
              >
                {sizeUnits.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>
        )}

        {form.name.trim() && form.unit && (
          <p className="muted">
            Saved as: <strong>{finalName(form)}</strong> ({form.unit})
          </p>
        )}

        {error && <p className="purchase-error">{error}</p>}
      </form>
    </Modal>
  );
}
