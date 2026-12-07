import { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import { money } from '../../lib/format';

/**
 * One dashboard card.
 *   note - one short line under the amount (what it is made of)
 *   info - longer "how is this calculated?" text, shown with the (i) button
 */
export default function StatCard({ tone, icon: Icon, label, value, note, info }) {
  const [showInfo, setShowInfo] = useState(false);
  const cardRef = useRef(null);

  // close the explanation on a click outside the card or on Esc
  useEffect(() => {
    if (!showInfo) return undefined;
    const onMouseDown = (e) => {
      if (!cardRef.current?.contains(e.target)) setShowInfo(false);
    };
    const onKeyDown = (e) => e.key === 'Escape' && setShowInfo(false);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showInfo]);

  return (
    <div className={`stat stat-${tone}`} ref={cardRef}>
      <div className="stat-icon"><Icon size={30} /></div>
      <div className="stat-body">
        <div className="stat-label">
          {label}
          {info && (
            <button
              type="button"
              className="stat-info-btn"
              onClick={() => setShowInfo((v) => !v)}
              aria-expanded={showInfo}
              aria-label={`How is ${label} calculated?`}
              title="How is this calculated?"
            >
              <Info size={15} />
            </button>
          )}
        </div>
        <div className="stat-value">{money(value)}</div>
        {note && <div className="stat-note">{note}</div>}
        {info && showInfo && <div className="stat-info">{info}</div>}
      </div>
    </div>
  );
}
