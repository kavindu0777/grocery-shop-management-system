
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api } from '../../api';
import AddSupplierModal from './AddSupplierModal';
import './Suppliers.css';

const getResult = response => response?.data ?? response;

const getArray = response => {
  const result = getResult(response);

  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.suppliers)) return result.suppliers;
  if (Array.isArray(result?.rows)) return result.rows;

  return [];
};

const getId = supplier => supplier.id ?? supplier._id;

function generateNextCode(suppliers) {
  const numbers = suppliers.map(supplier => {
    const code = supplier.supplierCode ?? supplier.code ?? '';
    const match = String(code).match(/SUP-(\d+)/i);

    return match ? Number(match[1]) : 0;
  });

  const next = Math.max(0, ...numbers) + 1;

  return `SUP-${String(next).padStart(3, '0')}`;
}

export default function Supplier() {
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [openAddModal, setOpenAddModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [currentPage, setCurrentPage] = useState(1);

  const rowsPerPage = 10;

  const loadSuppliers = useCallback(async () => {
    try {
      setError('');

      const response = await api.suppliers.list();
      setSuppliers(getArray(response));
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        err.message ||
        'Unable to load suppliers.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

 
const filteredSuppliers = useMemo(() => {
  return [...suppliers]
    .sort((a, b) => {
      const codeA = a.supplierCode ?? a.code ?? '';
      const codeB = b.supplierCode ?? b.code ?? '';

      return String(codeA).localeCompare(
        String(codeB),
        undefined,
        {
          numeric: true,
          sensitivity: 'base',
        }
      );
    })
    .filter(supplier => {
      const name = String(
        supplier.name ?? supplier.supplierName ?? ''
      ).toLowerCase();

      const contact = String(
        supplier.contactPerson ?? ''
      ).toLowerCase();

      const phone = String(
        supplier.phone ?? supplier.phoneNumber ?? ''
      ).toLowerCase();

      const searchValue = search.toLowerCase();

      const matchesSearch =
        name.includes(searchValue) ||
        contact.includes(searchValue) ||
        phone.includes(searchValue);

      const status = String(
        supplier.status ?? 'active'
      ).toLowerCase();

      const matchesStatus =
        statusFilter === 'all' ||
        status === statusFilter;

      return matchesSearch && matchesStatus;
    });
}, [suppliers, search, statusFilter]);


  const totalPages = Math.max(
    1,
    Math.ceil(filteredSuppliers.length / rowsPerPage)
  );

  const safePage = Math.min(currentPage, totalPages);

  const displayedSuppliers = filteredSuppliers.slice(
    (safePage - 1) * rowsPerPage,
    safePage * rowsPerPage
  );



  const nextCode = generateNextCode(suppliers);

  const handleSupplierSaved = async () => {
    setCurrentPage(1);
    await loadSuppliers();
  };

  return (
    <div className="supplier-page">

      {/* Page heading */}
      <div className="supplier-page-header">
        <div>
          <h1>Suppliers</h1>
          <p>Manage your supplier details and contacts</p>
        </div>

        <button
          className="supplier-btn supplier-btn-primary add-supplier-btn"
          onClick={() => setOpenAddModal(true)}
        >
          + &nbsp; Add New Supplier
        </button>
      </div>

     

      {/* Search and filter */}
      <div className="supplier-toolbar">

        <div className="supplier-search">
          <span className="search-icon">⌕</span>

          <input
            type="search"
            placeholder="Search supplier name, phone or contact person..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>

        <select
          className="supplier-status-filter"
          value={statusFilter}
          onChange={e => {
            setStatusFilter(e.target.value);
            setCurrentPage(1);
          }}
        >
          <option value="all">All Suppliers</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

      </div>

      {error && (
        <p className="supplier-error">{error}</p>
      )}

      {/* Supplier table */}
      <div className="supplier-table-container">

        <div className="supplier-table-header">
          <h3>Supplier List</h3>

          <span>
            Showing {filteredSuppliers.length === 0 ? 0 :
              (safePage - 1) * rowsPerPage + 1}
            {' - '}
            {Math.min(safePage * rowsPerPage, filteredSuppliers.length)}
            {' '}of {filteredSuppliers.length} suppliers
          </span>
        </div>

        <div className="supplier-table-scroll">
          <table className="supplier-table">
            <thead>
              <tr>
                <th>Supplier Name ↕</th>
                <th>Supplier Code ↕</th>
                <th>Contact Person ↕</th>
                <th>Phone ↕</th>
                <th className="supplier-actions-col">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5" className="supplier-empty">
                    Loading suppliers...
                  </td>
                </tr>
              ) : displayedSuppliers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="supplier-empty">
                    No suppliers found.
                  </td>
                </tr>
              ) : (
                displayedSuppliers.map((supplier, index) => (
                  <tr key={getId(supplier) ?? index}>
                    <td>
                      <strong>
                        {supplier.name ?? supplier.supplierName ?? '-'}
                      </strong>
                    </td>

                    <td>
                      {supplier.supplierCode ?? supplier.code ?? '-'}
                    </td>

                    <td>
                      {supplier.contactPerson || '-'}
                    </td>

                    <td>
                      {supplier.phone ?? supplier.phoneNumber ?? '-'}
                    </td>

                    <td className="supplier-actions-col">
                      <button
                        type="button"
                        className="supplier-edit-btn"
                        onClick={() => setEditingSupplier(supplier)}
                        aria-label={`Edit ${supplier.name ?? 'supplier'}`}
                      >
                        <Pencil size={14} /> Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && filteredSuppliers.length > rowsPerPage && (
          <div className="supplier-pagination">

            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={safePage === 1}
              aria-label="Previous page"
            >
              ‹
            </button>

            <span>
              {safePage} / {totalPages}
            </span>

            <button
              onClick={() =>
                setCurrentPage(p => Math.min(totalPages, p + 1))
              }
              disabled={safePage === totalPages}
              aria-label="Next page"
            >
              ›
            </button>

          </div>
        )}
      </div>

      {/* Add supplier modal */}
      <AddSupplierModal
        open={openAddModal}
        onClose={() => setOpenAddModal(false)}
        onSaved={handleSupplierSaved}
        nextCode={nextCode}
      />

      {/* Edit supplier modal (same form, filled with the selected supplier) */}
      <AddSupplierModal
        open={Boolean(editingSupplier)}
        supplier={editingSupplier}
        onClose={() => setEditingSupplier(null)}
        onSaved={loadSuppliers}
      />

    </div>
  );
}
