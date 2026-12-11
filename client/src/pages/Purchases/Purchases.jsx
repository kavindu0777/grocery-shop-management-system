
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import AddPurchaseModal from './AddPurchaseModal';
import PurchaseDetailsModal from './PurchaseDetailsModal';
import StatusMultiSelect from './StatusMultiSelect';
import './Purchases.css';

const money = value =>
  Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const getResult = response => response?.data ?? response;

const getArray = response => {
  const result = getResult(response);
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.purchases)) return result.purchases;
  if (Array.isArray(result?.rows)) return result.rows;
  return [];
};

const getId = record => record?.id ?? record?._id;

function getStatus(purchase) {
  const total = Number(
    purchase.totalAmount ?? purchase.purchaseTotal ??
    purchase.total ?? 0
  );

  const paid = Number(
    purchase.amountPaid ?? purchase.paidAmount ??
    purchase.totalPaid ?? 0
  );

  const remaining = Number(
    purchase.remainingAmount ?? purchase.balance ?? total - paid
  );

  if (remaining <= 0) return 'Paid';
  if (paid > 0) return 'Partially Paid';
  return 'Not Paid';
}

export default function Purchases() {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState([]); // e.g. ['Partially Paid', 'Not Paid']

  const [open, setOpen] = useState(null);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPurchases = useCallback(async () => {
    try {
      setError('');
      const response = await api.purchases.list();
      setPurchases(getArray(response));
    } catch (err) {
      setError(err.message || 'Unable to load purchases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPurchases();

    api.suppliers.list()
      .then(response => setSuppliers(getArray(response)))
      .catch(err => console.error('Unable to load suppliers:', err));
  }, [loadPurchases]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter(purchase => {
      const date = purchase.purchaseDate
        ? new Date(purchase.purchaseDate).toISOString().slice(0, 10)
        : '';

      const invoice = String(
        purchase.invoiceNo ?? purchase.invoiceNumber ?? ''
      ).toLowerCase();

      const purchaseSupplierId = String(
        purchase.supplierId ?? purchase.supplier?.id ??
        purchase.supplier?._id ?? ''
      );

      const matchesStart = !startDate || date >= startDate;
      const matchesEnd = !endDate || date <= endDate;
      const matchesSupplier = !supplierFilter ||
        purchaseSupplierId === String(supplierFilter);
      const matchesInvoice = !invoiceSearch ||
        invoice.includes(invoiceSearch.toLowerCase());

      const matchesStatus = statusFilter.length === 0 ||
        statusFilter.includes(getStatus(purchase));

      return matchesStart && matchesEnd &&
        matchesSupplier && matchesInvoice && matchesStatus;
    });
  }, [
    statusFilter,
    purchases,
    startDate,
    endDate,
    supplierFilter,
    invoiceSearch,
  ]);

  const selectedPurchase = purchases.find(
    purchase => String(getId(purchase)) === String(selectedPurchaseId)
  );

  const clearFilters = () => {
    setStartDate('');
    setEndDate('');
    setSupplierFilter('');
    setInvoiceSearch('');
    setStatusFilter([]);
  };

  const refreshDetails = async () => {
    await loadPurchases();
  };

  return (
    <div className="purchases-page">
      <div className="purchases-header">
        <div>
          <h1>Purchases</h1>
          <p>View and manage all purchase records</p>
        </div>

        <button
          className="purchase-btn purchase-btn-primary add-purchase-btn"
          onClick={() => setOpen('add')}
        >
          + &nbsp; Add New Purchase
        </button>
      </div>

      <div className="purchase-filters">
        <div className="filter-field date-filter">
          <label>Select Date Range</label>
          <div className="date-range-inputs">
            <input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
            />
            <span>–</span>
            <input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
            />
          </div>
        </div>

        <div className="filter-field supplier-filter">
          <label>Supplier</label>
          <select
            value={supplierFilter}
            onChange={e => setSupplierFilter(e.target.value)}
          >
            <option value="">All Suppliers</option>
            {suppliers.map(supplier => (
              <option key={getId(supplier)} value={getId(supplier)}>
                {supplier.name ?? supplier.supplierName}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field status-filter">
          <label>Payment Status</label>
          <StatusMultiSelect value={statusFilter} onChange={setStatusFilter} />
        </div>

        <div className="filter-field invoice-filter">
          <label>Search Invoice Number</label>
          <input
            type="search"
            placeholder="Search by invoice number..."
            value={invoiceSearch}
            onChange={e => setInvoiceSearch(e.target.value)}
          />
        </div>

        <button className="purchase-btn clear-filter-btn"
          onClick={clearFilters}>
          Clear Filters
        </button>
      </div>

      {error && <p className="purchase-error">{error}</p>}

      <div className="purchase-list-heading">
        <h3>Purchase Records</h3>
        <span>{filteredPurchases.length} purchases found</span>
      </div>

      <div className="purchase-table-wrapper main-purchase-table">
        <table className="purchase-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Supplier Name</th>
              <th>Invoice No.</th>
              <th>Item Count</th>
              <th>Purchase Total (Rs.)</th>
              <th>Paid Amount (Rs.)</th>
              <th>Remaining Payment (Rs.)</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className="empty-table">
                  Loading purchases...
                </td>
              </tr>
            ) : filteredPurchases.length === 0 ? (
              <tr>
                <td colSpan="8" className="empty-table">
                  No purchase records found.
                </td>
              </tr>
            ) : (
              filteredPurchases.map((purchase, index) => {
                const status = getStatus(purchase);

                const total = Number(
                  purchase.totalAmount ?? purchase.purchaseTotal ??
                  purchase.total ?? 0
                );

                const paid = Number(
                  purchase.amountPaid ?? purchase.paidAmount ??
                  purchase.totalPaid ?? 0
                );

                const remaining = Math.max(0, Number(
                  purchase.remainingAmount ?? purchase.balance ??
                  total - paid
                ));

                const date = purchase.purchaseDate
                  ? new Date(purchase.purchaseDate).toLocaleDateString('en-CA')
                  : '-';

                const itemCount = purchase.itemCount ??
                  purchase.items?.length ??
                  purchase.purchaseItems?.length ?? 0;

                return (
                  <tr
                    key={getId(purchase) ?? index}
                    className="purchase-record-row"
                    onClick={() => {
                      setSelectedPurchaseId(getId(purchase));
                      setOpen('details');
                    }}
                    tabIndex={0}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        setSelectedPurchaseId(getId(purchase));
                        setOpen('details');
                      }
                    }}
                  >
                    <td>{date}</td>
                    <td>
                      {purchase.supplierName ??
                        purchase.supplier?.name ?? '-'}
                    </td>
                    <td>
                      {purchase.invoiceNo ??
                        purchase.invoiceNumber ?? '-'}
                    </td>
                    <td>{itemCount}</td>
                    <td>{money(total)}</td>
                    <td>{money(paid)}</td>
                    <td>{money(remaining)}</td>
                    <td>
                      <span className={`status-badge ${
                        status === 'Paid' ? 'status-paid' :
                        status === 'Partially Paid'
                          ? 'status-partial' : 'status-unpaid'
                      }`}>
                        {status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <AddPurchaseModal
        open={open === 'add'}
        onClose={() => setOpen(null)}
        onSaved={async () => {
          await loadPurchases();
        }}
      />

      <PurchaseDetailsModal
        open={open === 'details'}
        purchase={selectedPurchase}
        onClose={() => {
          setOpen(null);
          setSelectedPurchaseId(null);
        }}
        onSaved={refreshDetails}
      />
    </div>
  );
}
