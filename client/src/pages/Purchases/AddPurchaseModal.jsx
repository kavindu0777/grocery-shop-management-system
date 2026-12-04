
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import Modal from '../../components/Modal/Modal';
import AddItemModal from './AddItemModal';

const money = value =>
  Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getResult = response => response?.data ?? response;

const getArray = response => {
  const result = getResult(response);
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.items)) return result.items;
  if (Array.isArray(result?.suppliers)) return result.suppliers;
  if (Array.isArray(result?.rows)) return result.rows;
  return [];
};

const getId = record => record?.id ?? record?._id;

const getBuyingPrice = item =>
  Number(item?.buyingPrice ?? item?.buyingUnitPrice ??
    item?.purchasePrice ?? item?.costPrice ?? 0);

const getSellingPrice = item =>
  Number(item?.sellingPrice ?? item?.salePrice ?? 0);

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000)
    .toISOString().slice(0, 10);
};

export default function AddPurchaseModal({
  open,
  onClose,
  onSaved,
}) {
  const [suppliers, setSuppliers] = useState([]);
  const [items, setItems] = useState([]);

  const [supplierId, setSupplierId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(today());
  const [invoiceNo, setInvoiceNo] = useState('');

  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [buyingPrice, setBuyingPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');

  const [purchaseItems, setPurchaseItems] = useState([]);
  const [amountPaid, setAmountPaid] = useState('');
  const [itemModalOpen, setItemModalOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedItem = items.find(
    item => String(getId(item)) === String(selectedItemId)
  );

  const totalAmount = useMemo(
    () => purchaseItems.reduce(
      (sum, item) => sum + item.quantity * item.buyingPrice, 0
    ),
    [purchaseItems]
  );

  const paidAmount = Number(amountPaid || 0);
  const remainingAmount = totalAmount - paidAmount;

  useEffect(() => {
    if (!open) return;

    let active = true;

    async function loadData() {
      try {
        setLoading(true);
        setError('');

        const [supplierResponse, itemResponse, invoiceResponse] =
          await Promise.all([
            api.suppliers.list(),
            api.items.list(),
            api.purchases.nextInvoice(),
          ]);

        if (!active) return;

        setSuppliers(getArray(supplierResponse));
        setItems(getArray(itemResponse));

        const invoice = getResult(invoiceResponse);
        setInvoiceNo(
          typeof invoice === 'string'
            ? invoice
            : invoice?.invoiceNo ?? invoice?.invoiceNumber ??
              invoice?.number ?? ''
        );
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load purchase information.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    setSupplierId('');
    setPurchaseDate(today());
    setSelectedItemId('');
    setQuantity('');
    setBuyingPrice('');
    setSellingPrice('');
    setPurchaseItems([]);
    setAmountPaid('');

    loadData();

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    if (!selectedItem) {
      setBuyingPrice('');
      setSellingPrice('');
      return;
    }

    setBuyingPrice(String(getBuyingPrice(selectedItem)));
    setSellingPrice(String(getSellingPrice(selectedItem)));
  }, [selectedItemId, items]);

  const addItem = () => {
    setError('');

    if (!selectedItem) {
      setError('Please select an item.');
      return;
    }

    const qty = Number(quantity);
    const buy = Number(buyingPrice);
    const sell = Number(sellingPrice);

    if (!Number.isFinite(qty) || qty <= 0) {
      setError('Enter a valid item quantity.');
      return;
    }

    if (!Number.isFinite(buy) || buy < 0 ||
        !Number.isFinite(sell) || sell < 0) {
      setError('Enter valid buying and selling prices.');
      return;
    }

    const id = getId(selectedItem);

    setPurchaseItems(previous => {
      const existing = previous.find(
        item => String(item.itemId) === String(id)
      );

      if (existing) {
        return previous.map(item =>
          String(item.itemId) === String(id)
            ? { ...item, quantity: item.quantity + qty,
                buyingPrice: buy, sellingPrice: sell }
            : item
        );
      }

      return [
        ...previous,
        {
          itemId: id,
          name: selectedItem.name,
          code: selectedItem.code ?? selectedItem.itemCode ?? '',
          quantity: qty,
          unit: selectedItem.unit,
          buyingPrice: buy,
          sellingPrice: sell,
        },
      ];
    });

    setSelectedItemId('');
    setQuantity('');
    setBuyingPrice('');
    setSellingPrice('');
  };

  const updatePurchaseItem = (index, field, value) => {
    setPurchaseItems(previous =>
      previous.map((item, i) => {
        if (i !== index) return item;

        const numericValue = Number(value);
        return {
          ...item,
          [field]: value === '' ? 0 : numericValue,
        };
      })
    );
  };

  const removeItem = index => {
    setPurchaseItems(previous =>
      previous.filter((_, i) => i !== index)
    );
  };

  const handleNewItemSaved = newItem => {
    setItems(previous => {
      const id = getId(newItem);
      if (id && previous.some(item =>
        String(getId(item)) === String(id))) {
        return previous;
      }
      return [...previous, newItem];
    });

    const newId = getId(newItem);
    if (newId) setSelectedItemId(String(newId));
  };

  const handleSave = async event => {
    event.preventDefault();
    setError('');

    if (!supplierId) {
      setError('Please select a supplier.');
      return;
    }

    if (!purchaseDate) {
      setError('Please select a purchase date.');
      return;
    }

    if (purchaseItems.length === 0) {
      setError('Please add at least one item.');
      return;
    }

    if (!Number.isFinite(paidAmount) ||
        paidAmount < 0 || paidAmount > totalAmount) {
      setError('Amount paid must be between zero and the total amount.');
      return;
    }

    try {
      setSaving(true);

      // Shape must match docs/api.md -> POST /purchases.
      // The server makes the invoice number and all totals itself.
      const payload = {
        supplierId: Number(supplierId),
        purchaseDate,
        amountPaid: paidAmount,
        items: purchaseItems.map(item => ({
          itemId: Number(item.itemId),
          quantity: item.quantity,
          unitPrice: item.buyingPrice,
          sellingPrice: item.sellingPrice,
        })),
      };

      await api.purchases.create(payload);

      onSaved?.();
      onClose?.();
    } catch (err) {
      setError(
        err?.response?.data?.message || err.message ||
        'Unable to save purchase.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        title="Add New Purchase"
        onClose={onClose}
        size="lg"
        footer={
          <>
            <button type="button"
              className="purchase-btn purchase-btn-light"
              onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="add-purchase-form"
              className="purchase-btn purchase-btn-primary"
              disabled={saving || loading}>
              {saving ? 'Saving...' : 'Save Purchase'}
            </button>
          </>
        }
      >
        <form id="add-purchase-form" onSubmit={handleSave}
          className="purchase-form">

          {loading && <p className="muted">Loading information...</p>}

          <h4 className="section-heading">Purchase Information</h4>

          <div className="form-grid purchase-info-grid">
            <div className="form-field">
              <label>Purchase Date <span className="required">*</span></label>
              <input
                type="date"
                value={purchaseDate}
                onChange={e => setPurchaseDate(e.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label>Supplier <span className="required">*</span></label>
              <select value={supplierId}
                onChange={e => setSupplierId(e.target.value)} required>
                <option value="">Select supplier</option>
                {suppliers.map(supplier => (
                  <option key={getId(supplier)} value={getId(supplier)}>
                    {supplier.name ?? supplier.supplierName}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Invoice No.</label>
              <div className="generated-field">
                <span>{invoiceNo || 'Generating...'}</span>
                <small>Auto Generated</small>
              </div>
            </div>
          </div>

          <h4 className="section-heading">Add Items</h4>

          <div className="purchase-item-entry">
            <div className="form-field item-select-field">
              <label>Item <span className="required">*</span></label>
              <select
                value={selectedItemId}
                onChange={e => {
                  if (e.target.value === '__add_new__') {
                    setItemModalOpen(true);
                  } else {
                    setSelectedItemId(e.target.value);
                  }
                }}
              >
                <option value="">Select item</option>
                <option value="__add_new__">+ Add New Item</option>
                {items.map(item => (
                  <option key={getId(item)} value={getId(item)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label>Quantity *</label>
              <input type="number" min="0.001" step="any"
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                placeholder="Qty" />
            </div>

            <div className="form-field">
              <label>Unit</label>
              <input value={selectedItem?.unit ?? ''}
                placeholder="Unit" disabled />
            </div>

            <div className="form-field">
              <label>Unit Price (Rs.)</label>
              <input type="number" min="0" step="any"
                value={buyingPrice}
                onChange={e => setBuyingPrice(e.target.value)}
                placeholder="Buying" />
            </div>

            <div className="form-field">
              <label>Selling Price (Rs.)</label>
              <input type="number" min="0" step="any"
                value={sellingPrice}
                onChange={e => setSellingPrice(e.target.value)}
                placeholder="Selling" />
            </div>

            <div className="form-field">
              <label>Total (Rs.)</label>
              <input disabled
                value={money(Number(quantity || 0) * Number(buyingPrice || 0))} />
            </div>

            <button type="button"
              className="purchase-btn purchase-btn-primary add-line-btn"
              onClick={addItem}>
              + Add
            </button>
          </div>

          <div className="purchase-table-wrapper">
            <table className="purchase-table item-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Item Name</th>
                  <th>Code</th>
                  <th>Qty</th>
                  <th>Unit</th>
                  <th>Unit Price (Rs.)</th>
                  <th>Selling Price (Rs.)</th>
                  <th>Total (Rs.)</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {purchaseItems.map((item, index) => (
                  <tr key={`${item.itemId}-${index}`}>
                    <td>{index + 1}</td>
                    <td>{item.name}</td>
                    <td>{item.code}</td>
                    <td>
                      <input className="table-input" type="number"
                        min="0.001" step="any"
                        value={item.quantity}
                        onChange={e => updatePurchaseItem(
                          index, 'quantity', e.target.value
                        )} />
                    </td>
                    <td>{item.unit}</td>
                    <td>
                      <input className="table-input" type="number"
                        min="0" step="any"
                        value={item.buyingPrice}
                        onChange={e => updatePurchaseItem(
                          index, 'buyingPrice', e.target.value
                        )} />
                    </td>
                    <td>
                      <input className="table-input" type="number"
                        min="0" step="any"
                        value={item.sellingPrice}
                        onChange={e => updatePurchaseItem(
                          index, 'sellingPrice', e.target.value
                        )} />
                    </td>
                    <td>{money(item.quantity * item.buyingPrice)}</td>
                    <td>
                      <button type="button" className="delete-item-btn"
                        onClick={() => removeItem(index)}
                        aria-label="Remove item">
                        ×
                      </button>
                    </td>
                  </tr>
                ))}

                {purchaseItems.length === 0 && (
                  <tr>
                    <td colSpan="9" className="empty-table">
                      No items added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h4 className="section-heading">Payment Details</h4>

          <div className="payment-input-grid">
            <div className="form-field">
              <label>Total Purchase Amount (Rs.)</label>
              <input disabled value={money(totalAmount)} />
            </div>

            <div className="form-field">
              <label>Amount Paid (Rs.)</label>
              <input type="number" min="0" max={totalAmount}
                step="0.01" value={amountPaid}
                onChange={e => setAmountPaid(e.target.value)}
                placeholder="Enter amount paid" />
            </div>

            <div className="form-field">
              <label>Remaining Payment (Rs.)</label>
              <input disabled
                value={money(Math.max(0, remainingAmount))} />
            </div>
          </div>

          {error && <p className="purchase-error">{error}</p>}
        </form>
      </Modal>

      <AddItemModal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        onSaved={handleNewItemSaved}
        supplierId={supplierId}
      />
    </>
  );
}
