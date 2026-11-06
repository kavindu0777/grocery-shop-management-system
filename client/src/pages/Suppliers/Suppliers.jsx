// Suppliers page. Owner: Gayan.  Everything for this page lives in this folder.
import { useState } from 'react';
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import AddSupplierModal from './AddSupplierModal';
import './Suppliers.css';

export default function Suppliers() {
  const [open, setOpen] = useState(null); // which popup is open
  const close = () => setOpen(null);
  return (
    <Placeholder title="Suppliers" owner="Gayan" load={() => api.suppliers.list()} describe={(rows) => `${rows.length} suppliers loaded`}>
      <strong>Popups (stubs): </strong>
      <button onClick={() => setOpen('add')}>Add New Supplier</button>
      <AddSupplierModal open={open === 'add'} onClose={close} />
    </Placeholder>
  );
}
