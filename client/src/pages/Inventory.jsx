import { api } from '../api';
import Placeholder from '../components/Placeholder';

export default function Inventory() {
  return (
    <Placeholder
      title="Inventory"
      owner="Gayan"
      load={() => api.items.list()}
      describe={(rows) => `${rows.length} items loaded`}
    />
  );
}
