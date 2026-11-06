import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import './Modal.css';

/**
 * The ONE popup used by every page (11 popups in the UI document).
 *
 *   <Modal open={show} title="Add New Supplier" onClose={() => setShow(false)}
 *          footer={<button className="primary" onClick={save}>Add Supplier</button>}>
 *     ...form fields...
 *   </Modal>
 *
 * Closes on Esc, on the X, or on a click outside. size: 'sm' | 'md' | 'lg'
 */
export default function Modal({ open, title, onClose, footer, size = 'md', children }) {
  const boxRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    boxRef.current?.querySelector('input, select, textarea, button:not(.modal-x)')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal modal-${size}`} role="dialog" aria-modal="true" aria-label={title} ref={boxRef}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="modal-x" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
