// Customers page. Owner: Kumditha.  Everything for this page lives in this folder.
import { useState } from 'react';
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import AddCustomerModal from '../../components/AddCustomerModal/AddCustomerModal';
import CustomerDetailsModal from './CustomerDetailsModal';
import './Customers.css';

export default function Customers() {
  const [open, setOpen] = useState(null); // which popup is open
  const close = () => setOpen(null);
  return (
    <Placeholder title="Customers" owner="Kumditha" load={() => api.customers.list()} describe={(d) => `${d.cards.creditCustomers} customers`}>
      <strong>Popups (stubs): </strong>
      <button onClick={() => setOpen('add')}>Add New Customer</button>{' '}
      <button onClick={() => setOpen('details')}>Customer Details</button>
      <AddCustomerModal open={open === 'add'} onClose={close} />
      <CustomerDetailsModal open={open === 'details'} onClose={close} />
    </Placeholder>
  );
}
