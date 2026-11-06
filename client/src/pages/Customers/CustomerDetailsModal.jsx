// Customer Details popup - UI document Image 13. Owner: Kumditha.
// API: api.customers.get(id), api.customers.pay(id, { amount, paymentDate })
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function CustomerDetailsModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Customer Details" onClose={onClose} size="md"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Customer Details (Image 13)</p>
    </Modal>
  );
}
