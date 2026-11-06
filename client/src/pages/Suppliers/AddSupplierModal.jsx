// Add New Supplier popup - UI document Image 10. Owner: Gayan.
// API: api.suppliers.create({ name, contactPerson, phone })
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function AddSupplierModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Add New Supplier" onClose={onClose} size="sm"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Add New Supplier (Image 10)</p>
    </Modal>
  );
}
