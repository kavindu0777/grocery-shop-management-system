// Inventory page. Owner: Gayan.  Everything for this page lives in this folder.
import { useState } from 'react';
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import EditItemModal from './EditItemModal';
import './Inventory.css';

export default function Inventory() {
  const [open, setOpen] = useState(null); // which popup is open
  const close = () => setOpen(null);
  return (
    <Placeholder title="Inventory" owner="Gayan" load={() => api.items.list()} describe={(rows) => `${rows.length} items loaded`}>
      <strong>Popups (stubs): </strong>
      <button onClick={() => setOpen('edit')}>Edit Item</button>
      <EditItemModal open={open === 'edit'} onClose={close} />
    </Placeholder>
  );
}
