import { api } from '../api';
import Placeholder from '../components/Placeholder';
import { money } from '../lib/format';
export default function Customers() {
  return (
    <Placeholder
      title="Customers"
      owner="Kumditha"
      load={() => api.customers.list()}
      describe={(d) => `${d.cards.creditCustomers} customers, total outstanding ${money(d.cards.totalOutstanding)}`}
    />
  );
}
