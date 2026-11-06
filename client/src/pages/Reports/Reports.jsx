// Reports page. Owner: Kumditha.  Everything for this page lives in this folder.
import { api } from '../../api';
import Placeholder from '../../components/Placeholder/Placeholder';
import DateRange from '../../components/DateRange/DateRange';
import './Reports.css';

export default function Reports() {
  return (
    <Placeholder title="Reports" owner="Kumditha" load={() => api.report('stock')} describe={(r) => `${r.title}: ${r.rows.length} rows`}>
      <strong>Shared DateRange: </strong>
      <DateRange value={{ from: '2026-10-01', to: '2026-10-31' }} onChange={() => {}} />
    </Placeholder>
  );
}
