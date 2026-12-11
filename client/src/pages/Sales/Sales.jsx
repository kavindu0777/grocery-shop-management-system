
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Trash2, ReceiptText, UserPlus, X, Pencil } from 'lucide-react';
import { api } from '../../api';
import PageHeader from '../../components/PageHeader/PageHeader';
import AddCustomerModal from '../../components/AddCustomerModal/AddCustomerModal';
import { money, qty, todayISO } from '../../lib/format';
import BillModal from './BillModal';
import QtyStepper from './QtyStepper';
import './Sales.css';

const getUnitOptions = (unit) => {
  if (unit === 'kg') return ['kg', 'g'];
  if (unit === 'L') return ['L', 'ml'];
  return [unit];
};

const getUnitFactor = (unit) => {
  if (unit === 'g' || unit === 'ml') return 0.001;
  return 1;
};

const getLineTotal = (row) => {
  const quantity = Number(row.quantity);
  const price = Number(row.item.sellingPrice);

  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (!Number.isFinite(price) || price < 0) return 0;

  return quantity * getUnitFactor(row.unit) * price;
};

const getItemArray = (result) =>
  Array.isArray(result) ? result : result?.items ?? [];

const getCustomerArray = (result) =>
  Array.isArray(result) ? result : result?.customers ?? [];

const getCustomerDue = (customer) =>
  Number(
    customer?.outstandingBalance ??
    customer?.outstanding ??
    customer?.balance ??
    customer?.previousDueBalance ??
    0
  );

export default function Sales() {
  // Product search and bill items
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Sales history
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState({});
  const [selectedDate, setSelectedDate] = useState(todayISO());

  // Bill information
  const [nextBill, setNextBill] = useState('');
  const [billId, setBillId] = useState(null);

  // Customer selection
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [showAddCustomer, setShowAddCustomer] = useState(false);

  // Payment
  const [amountPaid, setAmountPaid] = useState('0.00');

  // Editing a saved bill: { id, billNo, prices: { itemId: price sold at } }
  const [editing, setEditing] = useState(null);
  const editPaidRef = useRef(null); // amount paid to restore after the bill loads

  // Page feedback
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Calculate bill preview
  const total = useMemo(
    () => cart.reduce((sum, row) => sum + getLineTotal(row), 0),
    [cart]
  );

  const paid = Number(amountPaid || 0);
  const balance = Math.max(0, total - paid);

  const selectedCustomerData = customers.find(
    (customer) => String(customer.id) === String(selectedCustomer)
  );

  const previousDue = selectedCustomerData
    ? getCustomerDue(selectedCustomerData)
    : 0;

  const filteredCustomers = useMemo(() => {
    const searchText = customerSearch.trim().toLowerCase();

    if (!searchText) return customers;

    return customers.filter((customer) =>
      String(customer.name ?? '').toLowerCase().includes(searchText)
    );
  }, [customers, customerSearch]);

  // Close the customer list on a click outside it or on Esc,
  // so the cashier never has to scroll down to find a Close button.
  const customerBoxRef = useRef(null);

  useEffect(() => {
    if (!customerDropdownOpen) return undefined;

    const onMouseDown = (e) => {
      if (!customerBoxRef.current?.contains(e.target)) {
        setCustomerDropdownOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCustomerDropdownOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [customerDropdownOpen]);

  // Product results float over the bill; close them the same way.
  const productBoxRef = useRef(null);
  const [productListOpen, setProductListOpen] = useState(false);
  // quantity + unit typed next to each search result, before pressing Add
  // the row added last flashes on the right, and the list scrolls to it
  const [lastAdded, setLastAdded] = useState({ id: null, n: 0 });
  const billListRef = useRef(null);

  useEffect(() => {
    if (!lastAdded.id) return;
    billListRef.current
      ?.querySelector('tr.just-added')
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [lastAdded]);

  const [quickQty, setQuickQty] = useState({});
  const getQuick = (item) => quickQty[item.id] ?? { quantity: '1', unit: item.unit };
  const setQuick = (item, changes) =>
    setQuickQty((current) => ({ ...current, [item.id]: { ...getQuick(item), ...changes } }));

  useEffect(() => {
    if (!productListOpen) return undefined;

    const onMouseDown = (e) => {
      if (!productBoxRef.current?.contains(e.target)) {
        setProductListOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setProductListOpen(false);
    };

    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [productListOpen]);

  // Short "added to bill" message (disappears by itself)
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const showToast = (text) => {
    setToast(text);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2000);
  };

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // "Sale completed" animation, shown for a moment before the bill opens
  const [saleDone, setSaleDone] = useState(null); // { billNo, total, billId }
  const saleDoneTimer = useRef(null);
  const saleDoneBillId = useRef(null);

  const finishSaleAnimation = () => {
    clearTimeout(saleDoneTimer.current);
    const id = saleDoneBillId.current;
    saleDoneBillId.current = null;
    setSaleDone(null);
    if (id) setBillId(id);
  };

  useEffect(() => () => clearTimeout(saleDoneTimer.current), []);

  // Keep the payment amount equal to the bill total when items change.
  useEffect(() => {
    if (editPaidRef.current !== null) {
      // first total after opening a bill for editing: keep what was paid
      setAmountPaid(Math.min(editPaidRef.current, total).toFixed(2));
      editPaidRef.current = null;
      return;
    }
    setAmountPaid(total.toFixed(2));
  }, [total]);

  // Load products when searching.
  useEffect(() => {
    let active = true;

    const timer = setTimeout(async () => {
      setLoadingProducts(true);

      try {
        const result = await api.items.list({ search });

        if (active) {
          setProducts(getItemArray(result));
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load products.');
        }
      } finally {
        if (active) {
          setLoadingProducts(false);
        }
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search]);

  // Load registered customers.
  const loadCustomers = async () => {
    const result = await api.customers.list({});
    const customerList = getCustomerArray(result);

    setCustomers(customerList);
    return customerList;
  };

  useEffect(() => {
    let active = true;

    async function loadInitialCustomers() {
      try {
        const result = await api.customers.list({});

        if (active) {
          setCustomers(getCustomerArray(result));
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load customers.');
        }
      }
    }

    loadInitialCustomers();

    return () => {
      active = false;
    };
  }, []);

  // Load the next bill number.
  const loadNextBill = async () => {
    try {
      const result = await api.sales.nextBill();
      setNextBill(result.billNo);
    } catch (err) {
      setError(err.message || 'Unable to load the next bill number.');
    }
  };

  useEffect(() => {
    loadNextBill();
  }, []);

  // Load sales history for the selected date.
  const loadHistory = async () => {
    try {
      const result = await api.sales.list(selectedDate);

      setHistory(result.bills ?? []);
      setSummary(result.summary ?? {});
    } catch (err) {
      setError(err.message || 'Unable to load sales history.');
    }
  };

  useEffect(() => {
    loadHistory();
  }, [selectedDate]);

  // Add a product to the current bill.
  const addToCart = (rawItem, quantity = 1, unit = rawItem.unit) => {
    const oldPrice = editing?.prices[rawItem.id];
    const item = oldPrice === undefined ? rawItem : { ...rawItem, sellingPrice: oldPrice };
    setError('');
    setMessage('');

    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast('Enter a quantity greater than 0');
      return;
    }

    const alreadyInBill = cart.some((row) => row.item.id === item.id);
    showToast(
      alreadyInBill
        ? `${item.name}: +${amount} ${unit}`
        : `${amount} ${unit} of ${item.name} added to the bill`
    );
    setLastAdded((last) => ({ id: item.id, n: last.n + 1 }));
    // reset the box for this product back to 1
    setQuickQty((current) => {
      const next = { ...current };
      delete next[item.id];
      return next;
    });

    setCart((current) => {
      const existing = current.find(
        (row) => row.item.id === item.id
      );

      if (existing) {
        // same product already in the bill: add to it, in the row's unit
        // (e.g. row in kg + 250 g -> +0.25 kg)
        const added = (amount * getUnitFactor(unit)) / getUnitFactor(existing.unit);
        return current.map((row) =>
          row.item.id === item.id
            ? {
              ...row,
              quantity: Number((Number(row.quantity) + added).toFixed(3)),
            }
            : row
        );
      }

      return [
        ...current,
        {
          item,
          quantity: amount,
          unit,
        },
      ];
    });
  };

  // Update quantity or selling unit.
  const updateCartRow = (itemId, changes) => {
    setCart((current) =>
      current.map((row) =>
        row.item.id === itemId
          ? { ...row, ...changes }
          : row
      )
    );
  };

  // Remove a product from the current bill.
  const removeFromCart = (itemId) => {
    setCart((current) =>
      current.filter((row) => row.item.id !== itemId)
    );
  };

  // Clear the unsaved bill.
  const clearBill = () => {
    setEditing(null);
    setCart([]);
    setAmountPaid('0.00');
    setSelectedCustomer('');
    setCustomerSearch('');
    setCustomerDropdownOpen(false);
    setError('');
    setMessage('');
  };

  // Edit Bill: load a saved bill back into the form.
  const startEdit = async (bill) => {
    setBillId(null);
    setError('');
    setMessage('');
    try {
      const all = getItemArray(await api.items.list());
      const byId = new Map(all.map((i) => [i.id, i]));
      const prices = {};
      const rows = bill.items.map((line) => {
        prices[line.itemId] = Number(line.unitPrice);
        const base = byId.get(line.itemId) ?? { id: line.itemId, name: line.name, unit: line.unitEntered };
        return {
          item: { ...base, sellingPrice: Number(line.unitPrice) },   // price it was sold at
          quantity: Number(line.quantityEntered),
          unit: line.unitEntered,
        };
      });

      editPaidRef.current = Number(bill.amountPaid);
      setEditing({ id: bill.id, billNo: bill.billNo, prices });
      setCart(rows);
      if (bill.customer) {
        selectCustomer(bill.customer);
      } else {
        clearCustomer();
      }
      setSearch('');
      setProductListOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.message || 'Unable to open this bill for editing.');
    }
  };

  // Select a registered customer.
  const selectCustomer = (customer) => {
    setSelectedCustomer(String(customer.id));
    setCustomerSearch(customer.name ?? '');
    setCustomerDropdownOpen(false);
    setError('');
  };

  // Clear the selected customer.
  const clearCustomer = () => {
    setSelectedCustomer('');
    setCustomerSearch('');
    setCustomerDropdownOpen(false);
  };

  // Handle a newly registered customer.
  const handleCustomerSaved = async (customer) => {
    try {
      const refreshedCustomers = await loadCustomers();

      // Keep the new customer available even if the refreshed
      // response does not contain it for some reason.
      const exists = refreshedCustomers.some(
        (entry) => String(entry.id) === String(customer.id)
      );

      if (!exists) {
        setCustomers((current) => [...current, customer]);
      }

      selectCustomer(customer);
      setShowAddCustomer(false);
      setMessage(`${customer.name} registered successfully.`);
      setError('');
    } catch (err) {
      setCustomers((current) => [
        ...current.filter(
          (entry) => String(entry.id) !== String(customer.id)
        ),
        customer,
      ]);

      selectCustomer(customer);
      setShowAddCustomer(false);
      setMessage(`${customer.name} registered successfully.`);
      setError('');
    }
  };

  // Complete a cash or credit sale.
  const completeSale = async () => {
    setError('');
    setMessage('');

    if (cart.length === 0) {
      setError('Please add at least one product to the bill.');
      return;
    }

    if (
      cart.some(
        (row) =>
          !Number.isFinite(Number(row.quantity)) ||
          Number(row.quantity) <= 0
      )
    ) {
      setError('Please enter a valid quantity for every product.');
      return;
    }

    if (!Number.isFinite(paid) || paid < 0) {
      setError('Please enter a valid amount paid.');
      return;
    }

    if (paid > total) {
      setError('Amount paid cannot be greater than the total amount.');
      return;
    }

    if (balance > 0 && !selectedCustomer) {
      setError('Please select a customer to complete a credit sale.');
      return;
    }

    setSaving(true);
    const billTotal = total;

    try {
      const payload = {
        customerId: selectedCustomer ? Number(selectedCustomer) : null,
        amountPaid: Number(paid.toFixed(2)),
        items: cart.map((row) => ({
          itemId: row.item.id,
          quantity: Number(row.quantity),
          unit: row.unit,
        })),
      };
      const wasEdit = Boolean(editing);
      const result = wasEdit
        ? await api.sales.update(editing.id, payload)
        : await api.sales.create(payload);
      setEditing(null);

      setCart([]);
      setAmountPaid('0.00');
      setSelectedCustomer('');
      setCustomerSearch('');
      setCustomerDropdownOpen(false);
      setSearch('');
      setProductListOpen(false);

      setMessage(
        wasEdit
          ? `Bill ${result.billNo} updated successfully.`
          : `Sale completed successfully. Bill ${result.billNo} created.`
      );

      await Promise.allSettled([
        loadHistory(),
        loadNextBill(),
        loadCustomers(),
      ]);

      // play the success animation, then open the bill
      saleDoneBillId.current = result.id;
      setSaleDone({ billNo: result.billNo, total: billTotal, edited: wasEdit });
      saleDoneTimer.current = setTimeout(finishSaleAnimation, 1800);
    } catch (err) {
      setError(err.message || 'Unable to complete the sale.');
    } finally {
      setSaving(false);
    }
  };

  const openBill = (id) => {
    setBillId(id);
  };

  const closeBill = () => {
    setBillId(null);
  };

  // Refresh history after a bill is cancelled.
  const handleBillSaved = async () => {
    await loadHistory();
    await loadCustomers();
    closeBill();
  };

  return (
    <div className="page sales-page">
      <PageHeader
        title="Sales & Billing"
        subtitle="Create new sales and view daily sales history"
      >
        <span className="sales-next-bill">
          Next bill: <strong>{nextBill || 'Loading...'}</strong>
        </span>
      </PageHeader>

      {error && <div className="alert">{error}</div>}

      {message && (
        <div className="sales-message">{message}</div>
      )}

      <div className="sales-layout">
        <div className="sales-main">
        {/* NEW SALE */}
        <section className="panel new-sale-panel">
          <div className="sales-section-heading">
            <h2>New Sale</h2>

            <span className={`sales-bill-number ${editing ? 'is-editing' : ''}`}>
              {editing ? `Editing ${editing.billNo}` : nextBill || 'Loading...'}
            </span>
          </div>

          {editing && (
            <div className="sales-edit-banner" role="status">
              <Pencil size={16} />
              <span>
                You are editing <strong>{editing.billNo}</strong>. Change the items, customer or amount paid,
                then press <strong>Save Changes</strong>. Stock is corrected automatically.
              </span>
              <button type="button" onClick={clearBill}>Cancel Edit</button>
            </div>
          )}

          {/* STEP 1 - CUSTOMER */}
          <div className="sales-step step-customer">
            <div className="sales-step-title">
              <span className="sales-step-number">1</span>
              <div>
                <h3>Customer</h3>
                <p>Only for a credit sale. Skip for a normal cash bill.</p>
              </div>
            </div>
          <div className="sales-customer-row">
            <div className="sales-customer-field">
              <label htmlFor="sales-customer-search" className="sr-only">
                Customer (optional)
              </label>

              <div className="sales-customer-search-wrap" ref={customerBoxRef}>
                <div className="sales-customer-search-box">
                  <Search size={17} />

                  <input
                    id="sales-customer-search"
                    type="search"
                    value={customerSearch}
                    placeholder="Search registered customer..."
                    onFocus={() => setCustomerDropdownOpen(true)}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer('');
                      setCustomerDropdownOpen(true);
                    }}
                    autoComplete="off"
                  />

                  {customerSearch && (
                    <button
                      type="button"
                      className="sales-customer-clear"
                      onClick={clearCustomer}
                      aria-label="Clear customer selection"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                {customerDropdownOpen && (
                  <div className="sales-customer-dropdown">
                    {/* Add New Customer stays at the top, always visible */}
                    <button
                      type="button"
                      className="sales-add-customer-option"
                      onClick={() => {
                        setCustomerDropdownOpen(false);
                        setShowAddCustomer(true);
                      }}
                    >
                      <UserPlus size={16} />
                      Add New Customer
                    </button>

                    {/* Only the customer list scrolls */}
                    <div className="sales-customer-list">
                      {filteredCustomers.length > 0 ? (
                        filteredCustomers.map((customer) => (
                          <button
                            type="button"
                            className="sales-customer-option"
                            key={customer.id}
                            onClick={() => selectCustomer(customer)}
                          >
                            <span>
                              <strong>{customer.name}</strong>
                              <small>
                                {[customer.code, customer.phone].filter(Boolean).join(' · ')}
                              </small>
                            </span>

                            {String(customer.id) === String(selectedCustomer) && (
                              <span className="sales-selected-mark">Selected</span>
                            )}
                          </button>
                        ))
                      ) : (
                        <p className="sales-no-customers">
                          No matching customers found.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="sales-previous-due">
              <span>Previous Due</span>
              <strong>{money(previousDue)}</strong>
            </div>
          </div>

          </div>

          {/* STEP 2 - PRODUCTS */}
          <div className="sales-step step-products">
            <div className="sales-step-title">
              <span className="sales-step-number">2</span>
              <div>
                <h3>Products</h3>
                <p>Search by name or ITM code, then set the quantity and unit.</p>
              </div>
            </div>
          <div className="sales-product-search" ref={productBoxRef}>
            <label className="sales-search">
              <span className="sr-only">Search product</span>

              <span className="sales-search-box">
                <Search size={18} />

                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setProductListOpen(true);
                  }}
                  onFocus={() => setProductListOpen(true)}
                  placeholder="Search by product name or code..."
                />
              </span>
            </label>

            {/* PRODUCT SEARCH RESULTS - floats over the bill table */}
            {search.trim() && productListOpen && (
              <div className="sales-product-results">
                {loadingProducts && (
                  <p className="muted">Searching products...</p>
                )}

                {!loadingProducts && products.length === 0 && (
                  <p className="muted">No products found.</p>
                )}

                {!loadingProducts &&
                  products.map((item) => {
                    const quick = getQuick(item);
                    const units = getUnitOptions(item.unit);
                    const add = () => addToCart(item, quick.quantity, quick.unit);

                    return (
                      <div className="sales-product-option" key={item.id}>
                        {/* clicking the name adds the quantity in the box */}
                        <button
                          type="button"
                          className="sales-product-details"
                          onClick={add}
                        >
                          <strong>{item.name}</strong>
                          <small>
                            {item.code} · {item.unit}
                            {item.stockQty !== undefined &&
                              ` · Stock: ${qty(item.stockQty, item.unit)}`}
                          </small>
                        </button>

                        <span className="sales-product-price">
                          {money(item.sellingPrice)}
                        </span>

                        <span className="sales-quick-add">
                          <QtyStepper
                            value={quick.quantity}
                            unit={quick.unit}
                            onChange={(q) => setQuick(item, { quantity: q })}
                            onEnter={add}
                            label={item.name}
                          />

                          {units.length > 1 ? (
                            <select
                              value={quick.unit}
                              onChange={(e) => setQuick(item, { unit: e.target.value })}
                              aria-label={`Unit for ${item.name}`}
                            >
                              {units.map((u) => (
                                <option key={u} value={u}>{u}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="sales-quick-unit">{item.unit}</span>
                          )}

                          <button
                            type="button"
                            className="sales-quick-btn"
                            onClick={add}
                          >
                            Add
                          </button>
                        </span>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          </div>

        </section>

        {/* SALES HISTORY */}
        <section className="panel sales-history-panel">
          <div className="sales-section-heading">
            <div>
              <h2>Sales History</h2>
              <p className="muted">Daily sales records</p>
            </div>

            <label className="field sales-date-field">
              Select Date

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
            </label>
          </div>

          <div className="table-wrap sales-history-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Bill No</th>
                  <th className="num">Quantity</th>
                  <th className="num">Total Amount (Rs.)</th>
                </tr>
              </thead>

              <tbody>
                {history.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="empty">
                      No sales found for this date.
                    </td>
                  </tr>
                ) : (
                  history.map((bill) => (
                    <tr
                      key={bill.id}
                      className="clickable"
                      onClick={() => openBill(bill.id)}
                    >
                      <td>{bill.time}</td>

                      <td>
                        <button
                          type="button"
                          className="link"
                          onClick={(e) => {
                            e.stopPropagation();
                            openBill(bill.id);
                          }}
                        >
                          {bill.billNo}
                        </button>

                        {bill.status === 'cancelled' && (
                          <span className="badge badge-red sales-cancelled">
                            Cancelled
                          </span>
                        )}
                      </td>

                      <td className="num">
                        {qty(bill.quantity)}
                      </td>

                      <td className="num">
                        {money(bill.totalAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* DAILY SUMMARY */}
          <div className="sales-summary">
            <div>
              <strong>{summary.bills ?? 0}</strong>
              <span>Bills</span>
            </div>

            <div>
              <strong>{qty(summary.quantity)}</strong>
              <span>Quantity</span>
            </div>

            <div>
              <strong>{money(summary.totalAmount)}</strong>
              <span>Total Amount (Rs.)</span>
            </div>
          </div>
        </section>
        </div>

        <div className="sales-side">
          {/* STEP 3 - PAYMENT (right side, always visible) */}
          <section className="panel sales-step step-payment sales-payment-panel">
            <div className="sales-step-title">
              <span className="sales-step-number">3</span>
              <div>
                <h3>Bill &amp; Payment</h3>
                <p>Check the items, enter the amount paid, then complete the sale.</p>
              </div>
              <span className="sales-bill-count">
                {cart.length} {cart.length === 1 ? 'item' : 'items'}
              </span>
            </div>

          {/* BILL ITEMS - every product added shows up here */}
          <div className="sales-bill-list" ref={billListRef}>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item</th>
                  <th>Qty</th>
                  <th className="num">Total</th>
                  <th aria-label="Remove item"></th>
                </tr>
              </thead>
              <tbody>
                {cart.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty">
                      No items yet. Search a product on the left and press Add.
                    </td>
                  </tr>
                ) : (
                  cart.map((row, index) => {
                    const units = getUnitOptions(row.item.unit);
                    const isNew = lastAdded.id === row.item.id;
                    return (
                      <tr
                        key={isNew ? `${row.item.id}-${lastAdded.n}` : row.item.id}
                        className={isNew ? 'just-added' : undefined}
                      >
                        <td>{index + 1}</td>
                        <td>
                          <span className="sales-bill-name">{row.item.name}</span>
                          <small>{money(row.item.sellingPrice)} / {row.item.unit}</small>
                        </td>
                        <td>
                          <span className="sales-bill-qty">
                            <QtyStepper
                              value={row.quantity}
                              unit={row.unit}
                              onChange={(q) => updateCartRow(row.item.id, { quantity: q })}
                              label={row.item.name}
                            />
                            {units.length === 1 ? (
                              <span className="sales-unit-fixed">{row.unit}</span>
                            ) : (
                              <select
                                value={row.unit}
                                onChange={(e) =>
                                  updateCartRow(row.item.id, { unit: e.target.value })
                                }
                                aria-label={`Unit for ${row.item.name}`}
                              >
                                {units.map((unit) => (
                                  <option key={unit} value={unit}>{unit}</option>
                                ))}
                              </select>
                            )}
                          </span>
                        </td>
                        <td className="num">{money(getLineTotal(row))}</td>
                        <td>
                          <button
                            type="button"
                            className="sales-remove"
                            aria-label={`Remove ${row.item.name}`}
                            onClick={() => removeFromCart(row.item.id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <div className="sales-payment-card">
            <div className="sales-payment-box sales-total-box">
              <span>Total Amount</span>
              <strong>{money(total)}</strong>
            </div>

            <label className="sales-payment-box">
              <span>Amount Paid</span>

              <input
                type="number"
                min="0"
                max={total}
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                disabled={cart.length === 0}
              />
            </label>

            <div className="sales-payment-box">
              <span>Balance</span>
              <strong>{money(balance)}</strong>
            </div>
          </div>

          {balance > 0 && selectedCustomer && (
            <small className="sales-credit-note">
              The unpaid amount will be added to this customer's due balance.
            </small>
          )}

          {balance > 0 && !selectedCustomer && (
            <small className="sales-warning-note">
              Select a customer to complete this credit sale.
            </small>
          )}

          {/* BILL ACTIONS */}
          <div className="sales-actions">
            <button
              type="button"
              className="primary sales-complete"
              onClick={completeSale}
              disabled={saving || cart.length === 0}
            >
              {saving ? <span className="sales-spinner" aria-hidden="true" /> : <ReceiptText size={18} />}
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Complete Sale'}
            </button>

            <button
              type="button"
              className="sales-clear"
              onClick={clearBill}
              disabled={saving || cart.length === 0}
            >
              <Trash2 size={17} />
              {editing ? 'Cancel Edit' : 'Clear Bill'}
            </button>
          </div>
          </section>

        </div>
      </div>

      {toast && (
        <div className="sales-toast" role="status">
          {toast}
        </div>
      )}

      {/* ADD CUSTOMER MODAL */}
      <AddCustomerModal
        open={showAddCustomer}
        onClose={() => setShowAddCustomer(false)}
        onSaved={handleCustomerSaved}
      />

      {/* SALE COMPLETED ANIMATION (click to skip) */}
      {saleDone && (
        <div className="sale-done-overlay" onClick={finishSaleAnimation} role="status">
          <div className="sale-done-card">
            <svg className="sale-done-check" viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="24" />
              <path d="M15 27 l7 7 l15 -16" />
            </svg>
            <h3>{saleDone.edited ? 'Bill Updated' : 'Sale Completed'}</h3>
            <p className="sale-done-bill">{saleDone.billNo}</p>
            <p className="sale-done-total">{money(saleDone.total)}</p>
            <small>Opening the bill...</small>
          </div>
        </div>
      )}

      {/* BILL DETAILS MODAL */}
      <BillModal
        open={Boolean(billId)}
        billId={billId}
        onClose={closeBill}
        onSaved={handleBillSaved}
        onEdit={startEdit}
      />
    </div>
  );
}
