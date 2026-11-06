# How to build your page (read before you start)

## Folder structure - each page owns ONE folder

```
src/
  api.js                 the ONLY file that talks to the server (docs/api.md)
  mock.js                fake data when USE_MOCK = true
  auth.jsx               login state
  styles/
    theme.css            ALL colours (navy | forest | light) - change data-theme in index.html
    global.css           shared classes: .page .panel .table-wrap .badge .field .alert buttons inputs
  lib/
    useApi.js            load data in a page
    format.js            money(), qty(), todayISO()
  components/            shared, used by many pages - ask the leader before changing
    Layout/              Layout.jsx + Layout.css   (sidebar)
    Modal/               Modal.jsx + Modal.css     (popup frame)
    PageHeader/ DateRange/ StatusBadge/ AddCustomerModal/ Placeholder/
  pages/                 one folder per page - ONLY the owner edits it
    Dashboard/           Dashboard.jsx  Dashboard.css  StatCard.jsx  SalesChart.jsx  LowStockTable.jsx
    Purchases/           Purchases.jsx  Purchases.css  AddPurchaseModal.jsx  AddItemModal.jsx  PurchaseDetailsModal.jsx   (Gayan)
    Inventory/           Inventory.jsx  Inventory.css  EditItemModal.jsx                                               (Gayan)
    Suppliers/           Suppliers.jsx  Suppliers.css  AddSupplierModal.jsx                                            (Gayan)
    Customers/           Customers.jsx  Customers.css  CustomerDetailsModal.jsx                                        (Kumditha)
    Reports/             Reports.jsx    Reports.css                                                                    (Kumditha)
    Sales/               Sales.jsx      Sales.css      BillModal.jsx                                                   (Shenal + Kumditha)
    Login/               Login.jsx      Login.css
```

**Rule: work only inside your own page folder.** Then two people never edit the same file
and git merges stay clean. Need a change in `components/`, `styles/` or `api.js`? Ask the leader.

## Use the server through `api`, never `fetch`

```jsx
import { api } from '../../api';
import { useApi } from '../../lib/useApi';
import { money, qty } from '../../lib/format';
import './Inventory.css';

export default function Inventory() {
  const [search, setSearch] = useState('');
  const { data: items, error, loading, reload } = useApi(() => api.items.list({ search }), [search]);
  ...
}
```

Saving:
```jsx
try {
  await api.suppliers.create({ name, contactPerson, phone });
  reload();                     // refresh the list
} catch (err) {
  setError(err.message);        // show the server's message as it is
}
```

## Rules
1. Field names are exactly as in `docs/api.md` (camelCase). Money is a number: show it with `money(x)`.
2. Don't calculate totals, balances, stock or statuses for saving. The server does it. A live preview while typing is fine.
3. Colours: always `var(--primary)`, `var(--border)`, `var(--error)` ... from `styles/theme.css`. Never `#123456` in your CSS.
4. Look at `pages/Dashboard/` - it is a finished page; copy its patterns.
5. No server? `USE_MOCK = true` in `src/api.js`. **Set it back to `false` before you commit.**
6. Negative stock -> red (`className="negative"` inside `.table-wrap`).
