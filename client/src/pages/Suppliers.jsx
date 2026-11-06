import { api } from '../api';
import Placeholder from '../components/Placeholder';

export default function Suppliers() {
  return (
    <Placeholder
      title="Suppliers"
      owner="Gayan"
      load={() => api.suppliers.list()}
      describe={(rows) => `${rows.length} suppliers loaded`}
    />
  );
}
