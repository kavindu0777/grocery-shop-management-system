import { api } from '../api';
import Placeholder from '../components/Placeholder';

export default function Reports() {
  return (
    <Placeholder
      title="Reports"
      owner="Kumditha"
      load={() => api.report('stock')}
      describe={(r) => `${r.title}: ${r.rows.length} rows`}
    />
  );
}
