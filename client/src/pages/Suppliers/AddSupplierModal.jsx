
import { useEffect, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';

export default function AddSupplierModal({
  open,
  onClose,
  onSaved,
  nextCode = 'SUP-001',
  supplier = null,            // pass a supplier to edit it; leave empty to add a new one
}) {
  const isEdit = Boolean(supplier);

  const [form, setForm] = useState({
    name: '',
    contactPerson: '',
    phone: '',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm({
        name: supplier?.name ?? '',
        contactPerson: supplier?.contactPerson ?? '',
        phone: supplier?.phone ?? '',
      });
      setError('');
    }
  }, [open, supplier]);

  const updateField = (field, value) => {
    setForm(previous => ({
      ...previous,
      [field]: value,
    }));
    setError('');
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');

    const name = form.name.trim();
    const phone = form.phone.trim();
    const contactPerson = form.contactPerson.trim();

    if (!name || !phone) {
      setError('Supplier name and phone number are required.');
      return;
    }

    try {
      setSaving(true);

      const data = { name, contactPerson, phone };
      const response = isEdit
        ? await api.suppliers.update(supplier.id, data)
        : await api.suppliers.create(data);

      const savedSupplier = response?.data ?? response;

      onSaved?.(savedSupplier);
      onClose?.();
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        err.message ||
        (isEdit ? 'Unable to save changes.' : 'Unable to add supplier.') + ' Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={isEdit ? 'Edit Supplier' : 'Add New Supplier'}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button
            type="button"
            className="supplier-btn supplier-btn-light"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>

          <button
            type="submit"
            form="add-supplier-form"
            className="supplier-btn supplier-btn-primary"
            disabled={saving}
          >
            {saving ? 'Saving...' : isEdit ? 'Save Changes' : '+ Add Supplier'}
          </button>
        </>
      }
    >
      <form
        id="add-supplier-form"
        className="supplier-form"
        onSubmit={handleSubmit}
      >
        <p className="supplier-modal-description">
          {isEdit
            ? 'Update the supplier details. The supplier code cannot be changed.'
            : 'Add supplier details to use in purchases'}
        </p>

        <div className="supplier-form-field">
          <label>Supplier Code</label>

          <div className="supplier-generated-code">
            <span>{isEdit ? supplier.code : nextCode}</span>
            <small>{isEdit ? 'Fixed' : 'Auto Generated'}</small>
          </div>
        </div>

        <div className="supplier-form-field">
          <label>
            Supplier Name <span className="required">*</span>
          </label>

          <input
            type="text"
            placeholder="e.g. Sunil Distributors"
            value={form.name}
            onChange={e => updateField('name', e.target.value)}
            required
            autoFocus={false}
          />
        </div>

        <div className="supplier-form-field">
          <label>Contact Person (Optional)</label>

          <input
            type="text"
            placeholder="e.g. Mr. Sunil Perera"
            value={form.contactPerson}
            onChange={e =>
              updateField('contactPerson', e.target.value)
            }
          />
        </div>

        <div className="supplier-form-field">
          <label>
            Phone <span className="required">*</span>
          </label>

          <input
            type="tel"
            placeholder="e.g. 077 123 4567"
            value={form.phone}
            onChange={e => updateField('phone', e.target.value)}
            required
          />
        </div>

        {error && (
          <p className="supplier-error">{error}</p>
        )}
      </form>
    </Modal>
  );
}
