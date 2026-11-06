import { money } from '../../lib/format';

export default function StatCard({ tone, icon: Icon, label, value }) {
  return (
    <div className={`stat stat-${tone}`}>
      <div className="stat-icon"><Icon size={30} /></div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{money(value)}</div>
      </div>
    </div>
  );
}
