// Purchase Details popup - UI document Image 7. Owner: Gayan.
// API: api.purchases.get(id), api.purchases.pay(id, {...}), api.purchases.cancel(id)
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function PurchaseDetailsModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Purchase Details" onClose={onClose} size="lg"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Purchase Details (Image 7)</p>
    </Modal>
  );
}
