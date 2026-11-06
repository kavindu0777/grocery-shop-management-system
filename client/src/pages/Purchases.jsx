import { api } from '../api';
import Placeholder from '../components/Placeholder';

export default function Purchases() {
  return (
    <Placeholder
      title="Purchases"
      owner="Gayan"
      load={() => api.purchases.list()}
      describe={(rows) => `${rows.length} purchases loaded`}
    />
  );
}
