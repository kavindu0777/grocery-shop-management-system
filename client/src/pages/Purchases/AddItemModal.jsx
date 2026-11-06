// Add New Item popup - UI document Images 5-6. Owner: Gayan.
// API: api.items.create({ name, unit, lowStockAlert, supplierId })
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function AddItemModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Add New Item" onClose={onClose} size="sm"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Add New Item (Images 5-6)</p>
    </Modal>
  );
}
