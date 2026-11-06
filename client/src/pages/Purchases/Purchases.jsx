// Purchases page. Owner: Gayan.  Everything for this page lives in this folder.
import { useState } from 'react';
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import AddPurchaseModal from './AddPurchaseModal';
import AddItemModal from './AddItemModal';
import PurchaseDetailsModal from './PurchaseDetailsModal';
import './Purchases.css';

export default function Purchases() {
  const [open, setOpen] = useState(null); // which popup is open
  const close = () => setOpen(null);
  return (
    <Placeholder title="Purchases" owner="Gayan" load={() => api.purchases.list()} describe={(rows) => `${rows.length} purchases loaded`}>
      <strong>Popups (stubs): </strong>
      <button onClick={() => setOpen('add')}>Add New Purchase</button>{' '}
      <button onClick={() => setOpen('item')}>Add New Item</button>{' '}
      <button onClick={() => setOpen('details')}>Purchase Details</button>
      <AddPurchaseModal open={open === 'add'} onClose={close} />
      <AddItemModal open={open === 'item'} onClose={close} />
      <PurchaseDetailsModal open={open === 'details'} onClose={close} />
    </Placeholder>
  );
}
