// SHARED popup: Customers page (Image 12) AND Sales page dropdown (Images 16-17).
// Owner: Kumditha.  API: api.customers.create({ name, phone, address })
// Call onSaved(newCustomer) after saving, so the Sales page can select the new customer.
import { useState } from 'react';
import Modal from '../Modal/Modal';
import { api } from '../../api';

export default function AddCustomerModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', phone: '', address: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save() {
    try {
      const customer = await api.customers.create(form);
      setForm({ name: '', phone: '', address: '' });
      onSaved?.(customer);
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Modal open={open} title="Add New Customer" onClose={onClose} size="sm"
      footer={<><button onClick={onClose}>Cancel</button><button className="primary" onClick={save}>Save Customer</button></>}>
      <label className="field">Customer Name<input value={form.name} onChange={set('name')} /></label>
      <label className="field">Phone Number<input value={form.phone} onChange={set('phone')} /></label>
      <label className="field">Address<input value={form.address} onChange={set('address')} /></label>
      {error && <div className="alert">{error}</div>}
    </Modal>
  );
}
