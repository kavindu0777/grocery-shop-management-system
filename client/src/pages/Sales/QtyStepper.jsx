import { Minus, Plus } from 'lucide-react';

// Quantity box with - and + buttons.
// Steps by 1 (kg, L, packet, pcs, bottle) or by 50 (g, ml).
// The minus button stops at one step, so a line never becomes 0 by accident
// (use the bin button to remove a line).
export const stepFor = (unit) => (unit === 'g' || unit === 'ml' ? 50 : 1);

export default function QtyStepper({ value, unit, onChange, onEnter, label, className = '' }) {
  const step = stepFor(unit);
  const current = Number(value);
  const safe = Number.isFinite(current) ? current : 0;

  const change = (direction) => {
    const next = Number((safe + direction * step).toFixed(3));
    onChange(String(Math.max(step, next)));
  };

  return (
    <span className={`qty-stepper ${className}`}>
      <button
        type="button"
        onClick={() => change(-1)}
        disabled={safe <= step}
        aria-label={`Less ${label}`}
        tabIndex={-1}
      >
        <Minus size={14} />
      </button>

      <input
        type="number"
        min="0.001"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
        aria-label={`Quantity of ${label}`}
      />

      <button
        type="button"
        onClick={() => change(1)}
        aria-label={`More ${label}`}
        tabIndex={-1}
      >
        <Plus size={14} />
      </button>
    </span>
  );
}
