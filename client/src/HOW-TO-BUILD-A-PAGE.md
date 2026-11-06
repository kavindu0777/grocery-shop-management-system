# How to build your page (read before you start)

1. Your page file is already there in `src/pages/` (Dashboard, Purchases, Inventory, Suppliers,
   Customers, Sales, Reports). Replace the `<Placeholder ... />` with your real UI.
2. **Never call `fetch` yourself.** Use `api` from `src/api.js`:
   ```jsx
   import { api } from '../api';
   import { useApi } from '../lib/useApi';
   import { money, qty } from '../lib/format';

   export default function Inventory() {
     const [search, setSearch] = useState('');
     const { data: items, error, loading, reload } = useApi(() => api.items.list({ search }), [search]);
     ...
     {error && <div className="error">{error}</div>}
     {items?.map((i) => <tr key={i.id}><td>{i.code}</td><td>{qty(i.stockQty, i.unit)}</td></tr>)}
   }
   ```
3. Saving something:
   ```jsx
   try {
     await api.suppliers.create({ name, contactPerson, phone });
     reload();                       // refresh the list
   } catch (err) {
     setError(err.message);          // show the server's message as it is
   }
   ```
4. Field names are exactly as in `docs/api.md` (camelCase). Money comes as a number:
   show it with `money(x)` -> "Rs. 1,250.00".
5. **Don't calculate** totals, balances, stock or statuses for saving - the server does it.
   A live preview while typing is fine.
6. No server running? Set `USE_MOCK = true` in `src/api.js`. A yellow MOCK DATA badge shows in the sidebar.
   **Set it back to `false` before you commit.**
7. Stock negative -> show it red (`stockQty < 0`). Out of Stock / Low Stock come from `status`.
