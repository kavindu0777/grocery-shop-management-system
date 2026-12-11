import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export const PAYMENT_STATUSES = ['Paid', 'Partially Paid', 'Not Paid'];

// Drop-down with a tick box for each payment status.
// Tick one or more (e.g. Partially Paid + Not Paid). None ticked = all statuses.
export default function StatusMultiSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onMouseDown = (e) => {
      if (!boxRef.current?.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggle = (status) =>
    onChange(value.includes(status) ? value.filter((s) => s !== status) : [...value, status]);

  const label = value.length === 0 || value.length === PAYMENT_STATUSES.length
    ? 'All Statuses'
    : PAYMENT_STATUSES.filter((s) => value.includes(s)).join(', ');

  return (
    <div className="status-multi" ref={boxRef}>
      <button
        type="button"
        className="status-multi-button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{label}</span>
        <ChevronDown size={16} />
      </button>

      {open && (
        <div className="status-multi-list" role="listbox" aria-multiselectable="true">
          {PAYMENT_STATUSES.map((status) => (
            <label key={status} className="status-multi-option">
              <input
                type="checkbox"
                checked={value.includes(status)}
                onChange={() => toggle(status)}
              />
              <span className={`status-dot status-dot-${status.replace(' ', '-').toLowerCase()}`} />
              {status}
            </label>
          ))}
          <button
            type="button"
            className="status-multi-clear"
            onClick={() => onChange([])}
            disabled={value.length === 0}
          >
            Show all
          </button>
        </div>
      )}
    </div>
  );
}
