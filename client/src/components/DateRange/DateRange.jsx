import { CalendarDays } from 'lucide-react';

// Used by Dashboard, Purchases and Reports.  value = { from, to }  ('YYYY-MM-DD')
// disabled + "As of today" for the Stock / Low Stock / Customer Due reports.
export default function DateRange({ value, onChange, disabled = false }) {
  if (disabled) {
    return <div className="date-range disabled"><CalendarDays size={20} /> As of today</div>;
  }
  return (
    <div className="date-range">
      <CalendarDays size={20} />
      <input type="date" value={value.from} max={value.to} aria-label="From date"
        onChange={(e) => onChange({ ...value, from: e.target.value })} />
      <span>-</span>
      <input type="date" value={value.to} min={value.from} aria-label="To date"
        onChange={(e) => onChange({ ...value, to: e.target.value })} />
    </div>
  );
}
