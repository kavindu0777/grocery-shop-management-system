
import { useEffect, useState } from 'react';
import { api } from '../../api';
import { money, qty } from '../../lib/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import EditItemModal from './EditItemModal';
import './Inventory.css';

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const [search, setSearch] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('');

  const [selectedItem, setSelectedItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load table items using selected filters.
  async function loadItems() {
    setLoading(true);
    setError('');

    try {
      const data = await api.items.list({
        search,
        supplierId,
        status
      });

      setItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // Load suppliers once.
  useEffect(() => {
    api.suppliers.list({})
      .then(setSuppliers)
      .catch(err => setError(err.message));
  }, []);

  // Reload table when filters change.
  useEffect(() => {
    loadItems();
  }, [search, supplierId, status]);

  function handleSaved() {
    setSelectedItem(null);
    loadItems();
  }

  return (
    <div className="page inventory-page">

      <PageHeader
        title="Inventory"
        subtitle="Manage items and monitor current stock levels"
      />

      <div className="panel inventory-panel">

        {/* Search and Filters */}
        <div className="inventory-toolbar">

          <input
            type="text"
            placeholder="Search item name or ITM code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={supplierId}
            onChange={e => setSupplierId(e.target.value)}
          >
            <option value="">All Suppliers</option>

            {suppliers.map(supplier => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
          >
            <option value="">All Status</option>
            <option value="in">In Stock</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>

        </div>

        {error && (
          <div className="alert">{error}</div>
        )}

        {loading ? (
          <p className="inventory-message">
            Loading inventory...
          </p>
        ) : (
          <div className="table-wrap">
            <table className="inventory-table">

              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Supplier</th>
                  <th>ITM</th>
                  <th>Current Stock</th>
                  <th>Unit</th>
                  <th>Purchase Price (Rs.)</th>
                  <th>Selling Price (Rs.)</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="empty-cell">
                      No inventory items found.
                    </td>
                  </tr>
                ) : (
                  items.map(item => (
                    <tr
                      key={item.id}
                      className={
                        Number(item.stockQty) < 0
                          ? 'negative'
                          : ''
                      }
                    >
                      <td className="inventory-item-name">
                        {item.name}
                      </td>

                      <td>{item.supplierName || '-'}</td>

                      <td>{item.code}</td>

                      <td className={Number(item.stockQty) < 0 ? 'stock-negative' : ''}>
                        {qty(item.stockQty, item.unit)}
                      </td>

                      <td>{item.unit}</td>

                      <td>{money(item.buyingPrice)}</td>

                      <td>{money(item.sellingPrice)}</td>

                      <td>
                        <span
                          className={`inventory-badge ${item.status === 'In Stock'
                              ? 'inventory-in'
                              : item.status === 'Low Stock'
                                ? 'inventory-low'
                                : 'inventory-out'
                            }`}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <button
                          className="inventory-edit-btn"
                          onClick={() => setSelectedItem(item)}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

            </table>
          </div>
        )}

        <div className="inventory-footer">
          Showing {items.length} items
        </div>

      </div>

      {/* Edit Item Popup */}
      <EditItemModal
        open={Boolean(selectedItem)}
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onSaved={handleSaved}
      />

    </div>
  );
}
