// Add New Purchase popup - UI document Image 4. Owner: Gayan.
// API: api.purchases.nextInvoice(), api.items.list(), api.purchases.create({...})
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function AddPurchaseModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Add New Purchase" onClose={onClose} size="lg"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Add New Purchase (Image 4)</p>
    </Modal>
  );
}
