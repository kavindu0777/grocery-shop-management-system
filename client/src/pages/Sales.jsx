import { api } from '../api';
import Placeholder from '../components/Placeholder';

export default function Sales() {
  return (
    <Placeholder
      title="Sales & Billing"
      owner="Shenal (bill) + Kumditha (credit)"
      load={() => api.sales.nextBill()}
      describe={(d) => `Next bill number: ${d.billNo}`}
    />
  );
}
