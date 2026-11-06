// Bill popup - UI document Sales History row click. Owner: Shenal.
// API: api.sales.get(id), api.sales.cancel(id); Print Bill = window.print()
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function BillModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Bill" onClose={onClose} size="md"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Bill (Sales History row click)</p>
    </Modal>
  );
}
