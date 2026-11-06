// Sales & Billing page. Owner: Shenal (bill) + Kumditha (credit).  Everything for this page lives in this folder.
import { useState } from 'react';
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import AddCustomerModal from '../../components/AddCustomerModal/AddCustomerModal';
import BillModal from './BillModal';
import './Sales.css';

export default function Sales() {
  const [open, setOpen] = useState(null); // which popup is open
  const close = () => setOpen(null);
  return (
    <Placeholder title="Sales & Billing" owner="Shenal (bill) + Kumditha (credit)" load={() => api.sales.nextBill()} describe={(d) => `Next bill number: ${d.billNo}`}>
      <strong>Popups (stubs): </strong>
      <button onClick={() => setOpen('customer')}>Add New Customer</button>{' '}
      <button onClick={() => setOpen('bill')}>Open Bill</button>
      <AddCustomerModal open={open === 'customer'} onClose={close} />
      <BillModal open={open === 'bill'} onClose={close} />
    </Placeholder>
  );
}
