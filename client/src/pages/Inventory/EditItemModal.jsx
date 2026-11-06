// Edit Item popup - UI document Image 8. Owner: Gayan.
// API: api.items.update(id, { sellingPrice, lowStockAlert })
// TODO: build the form/content from the picture + text in the UI document.
import Modal from '../../components/Modal/Modal';

export default function EditItemModal({ open, onClose, onSaved }) {
  return (
    <Modal open={open} title="Edit Item" onClose={onClose} size="sm"
      footer={<button onClick={onClose}>Close</button>}>
      <p className="muted">TODO: Edit Item (Image 8)</p>
    </Modal>
  );
}
