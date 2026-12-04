// Credit part of the Sales page (UI document Images 15-17). Owner: Kumditha.
// Two pieces, because the picture puts them in two places on the New Sale panel:
//   <CustomerSelect>  top    - searchable dropdown (+ Add New Customer) and "Previous Due Balance"
//   <PaymentSummary>  bottom - Total Amount | Amount Paid | Balance
//
// Shenal's Sales.jsx keeps the state and places them:
//
//   import CustomerSelect, { PaymentSummary, creditPayload } from './CreditSection';
//
//   const [credit, setCredit] = useState({ customerId: null, amountPaid: '' });
//   const [refresh, setRefresh] = useState(0);
//
//   <CustomerSelect value={credit} onChange={setCredit} refreshKey={refresh} />
//   ...bill lines...
//   <PaymentSummary total={billTotal} value={credit} onChange={setCredit} />
//
//   // Complete Sale:
//   const pay = creditPayload(billTotal, credit);
//   if (pay.error) return setError(pay.error);
//   await api.sales.create({ customerId: pay.customerId, amountPaid: pay.amountPaid, items });
//   setCredit({ customerId: null, amountPaid: '' });
//   setRefresh((r) => r + 1);        // reload customer balances
//
// api.md section 7: no customer -> amountPaid must equal the total.
//                   customer    -> 0 <= amountPaid <= total; the unpaid part goes to their balance.
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Plus } from 'lucide-react';
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money } from '../../lib/format';
import AddCustomerModal from '../../components/AddCustomerModal/AddCustomerModal';
import './CreditSection.css';

const round2 = (n) => Math.round(n * 100) / 100;

// Turns the screen state into what POST /sales needs (or an error message to show)
export function creditPayload(total, { customerId, amountPaid }) {
  if (!customerId) return { customerId: null, amountPaid: total };
  const paid = amountPaid === '' ? 0 : Number(amountPaid);
  if (Number.isNaN(paid) || paid < 0) return { error: 'Amount Paid cannot be negative' };
  if (paid > total) return { error: 'Amount Paid cannot be more than the total' };
  return { customerId, amountPaid: paid };
}

// ---------------------------------------------------------------- top: customer + previous due
export default function CustomerSelect({ value, onChange, refreshKey = 0 }) {
  const { data, error, reload } = useApi(() => api.customers.list(), [refreshKey]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const boxRef = useRef(null);

  const customers = data?.customers ?? [];
  const selected = customers.find((c) => c.id === value.customerId);
  const label = selected ? `${selected.name} (${selected.code})` : '';

  const q = query.trim().toLowerCase();
  const filtered = customers.filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || c.phone.includes(q),
  );

  // close when clicking outside
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  function pick(id) {
    onChange({ customerId: id, amountPaid: '' }); // empty = nothing paid yet
    setOpen(false);
    setQuery('');
  }

  async function customerSaved(customer) {
    await reload();           // new customer appears in the dropdown
    pick(customer.id);        // and is selected
  }

  return (
    <div className="cs">
      <div className="cs-row">
        <div className="field cs-field">
          <span>Customer (Optional)</span>
          <div className="cs-combo" ref={boxRef}>
            <input
              role="combobox"
              aria-expanded={open}
              placeholder="Select customer..."
              value={open ? query : label}
              onFocus={() => { setOpen(true); setQuery(''); }}
              onChange={(e) => { setOpen(true); setQuery(e.target.value); }}
              onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            />
            <ChevronDown size={16} className="cs-chevron" />
            {open && (
              <ul className="cs-list" role="listbox">
                <li>
                  <button type="button" className="cs-opt cs-add"
                    onClick={() => { setOpen(false); setShowAdd(true); }}>
                    <Plus size={14} /> Add New Customer
                  </button>
                </li>
                {value.customerId !== null && (
                  <li>
                    <button type="button" className="cs-opt" onClick={() => pick(null)}>
                      No customer (normal bill)
                    </button>
                  </li>
                )}
                {filtered.map((c) => (
                  <li key={c.id}>
                    <button type="button" className="cs-opt" role="option"
                      aria-selected={c.id === value.customerId} onClick={() => pick(c.id)}>
                      {c.name} ({c.code})
                    </button>
                  </li>
                ))}
                {filtered.length === 0 && <li className="cs-none">No customers found</li>}
              </ul>
            )}
          </div>
        </div>

        {selected && (
          <div className={`cs-due ${selected.owes ? 'owes' : ''}`}>
            <span>Previous Due Balance (Rs.)</span>
            <strong>{money(selected.outstanding)}</strong>
          </div>
        )}
      </div>

      {error && <div className="alert">{error}</div>}

      <AddCustomerModal open={showAdd} onClose={() => setShowAdd(false)} onSaved={customerSaved} />
    </div>
  );
}

// ---------------------------------------------------------------- bottom: total / paid / balance
export function PaymentSummary({ total = 0, value, onChange }) {
  const hasCustomer = value.customerId !== null && value.customerId !== undefined;
  // Normal bill: paid in full, the boxes are locked. Credit sale: the cashier types Amount Paid.
  const paid = hasCustomer ? (value.amountPaid === '' ? 0 : Number(value.amountPaid)) : total;
  const invalid = hasCustomer && (Number.isNaN(paid) || paid < 0 || paid > total);
  const balance = hasCustomer && !invalid ? round2(total - paid) : 0; // live preview; the server calculates the saved value

  return (
    <div>
      <div className="ps-grid">
        <div className="ps-box">
          <span className="ps-label">Total Amount (Rs.)</span>
          <strong className="ps-value">{money(total)}</strong>
        </div>

        <label className={`ps-box ${hasCustomer ? '' : 'locked'}`}>
          <span className="ps-label">Amount Paid (Rs.) {!hasCustomer && <Lock size={12} />}</span>
          <input
            type="number"
            min="0"
            step="0.01"
            disabled={!hasCustomer}
            value={hasCustomer ? value.amountPaid : total.toFixed(2)}
            placeholder="0.00"
            onChange={(e) => onChange({ ...value, amountPaid: e.target.value })}
          />
        </label>

        <div className={`ps-box locked ${balance > 0 ? 'owes' : ''}`}>
          <span className="ps-label">Balance (Rs.) <Lock size={12} /></span>
          <strong className="ps-value">{money(balance)}</strong>
        </div>
      </div>
      {invalid && <div className="alert" style={{ marginTop: '0.5rem' }}>
        {paid < 0 || Number.isNaN(paid) ? 'Amount Paid cannot be negative' : 'Amount Paid cannot be more than the total'}
      </div>}
    </div>
  );
}
