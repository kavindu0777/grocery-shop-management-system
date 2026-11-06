import { api } from '../api';
import Placeholder from '../components/Placeholder';
import { money } from '../lib/format';
export default function Dashboard() {
  return (
    <Placeholder
      title="Dashboard"
      owner="Kumditha"
      load={() => api.dashboard({ from: '2026-10-01', to: '2026-10-28' })}
      describe={(d) => `Total sales ${money(d.totalSales)}, profit ${money(d.profit)}, ${d.lowStock.length} low stock items`}
    />
  );
}
