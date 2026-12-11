// =====================================================================
// client/src/api.js - the ONLY file that talks to the server.
// Pages never call fetch() themselves; they call these functions:
//
//   import { api } from '../api';
//   const items = await api.items.list({ search: 'rice', status: 'low' });
//
// Every function follows docs/api.md. If a call fails it THROWS an
// ApiError whose .message is the server's "error" text - show it as it is:
//
//   try { await api.sales.create(bill); }
//   catch (err) { setError(err.message); }
// =====================================================================

import { mockRequest } from './mock';

// true  = use fake data from mock.js (no server needed)
// false = use the real server (run `npm run dev` in /server first)
export const USE_MOCK = false;

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';
const TOKEN_KEY = 'nandasiri_token';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// ---- token (saved so a page refresh keeps you logged in) ----
export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}
function setToken(token) {
  try { token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ }
}

// auth.jsx sets this so a 401 anywhere sends the user back to Login
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) { onUnauthorized = fn; }

async function request(method, path, { query, body } = {}) {
  if (USE_MOCK) return mockRequest(method, path, { query, body });

  const url = new URL(BASE_URL + path);
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }

  const token = getToken();
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Is it running? (npm run dev in /server)', 0);
  }

  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }

  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    onUnauthorized();
  }
  if (!res.ok) throw new ApiError(data?.error ?? `Request failed (${res.status})`, res.status);
  return data;
}

const get = (path, query) => request('GET', path, { query });
const post = (path, body) => request('POST', path, { body });
const put = (path, body) => request('PUT', path, { body });

// ---- one group per api.md section ----
export const api = {
  auth: {
    async login(username, password) {
      const data = await post('/auth/login', { username, password });
      setToken(data.token);
      return data.user;
    },
    me: () => get('/auth/me'),
    logout: () => setToken(null),
  },

  // { from, to }  -> totalSales, totalPurchases, profit, customerDue, graph, lowStock
  dashboard: (range) => get('/dashboard', range),

  suppliers: {
    list: (filters) => get('/suppliers', filters),            // { search }
    create: (supplier) => post('/suppliers', supplier),        // { name, contactPerson, phone }
    update: (id, supplier) => put(`/suppliers/${id}`, supplier), // { name, contactPerson, phone }
  },

  items: {
    list: (filters) => get('/items', filters),                // { search, supplierId, status: in|low|out }
    get: (id) => get(`/items/${id}`),
    create: (item) => post('/items', item),                    // { name, unit, lowStockAlert, supplierId }
    update: (id, changes) => put(`/items/${id}`, changes),     // { sellingPrice, lowStockAlert } only
  },

  purchases: {
    list: (filters) => get('/purchases', filters),            // { from, to, supplierId, search }
    nextInvoice: () => get('/purchases/next-invoice'),
    get: (id) => get(`/purchases/${id}`),
    create: (purchase) => post('/purchases', purchase),
    pay: (id, payment) => post(`/purchases/${id}/payments`, payment), // { amount, paymentDate? }
    cancel: (id) => post(`/purchases/${id}/cancel`),
  },

  customers: {
    list: (filters) => get('/customers', filters),            // { search, owes: true }
    get: (id) => get(`/customers/${id}`),
    create: (customer) => post('/customers', customer),        // { name, phone, address }
    pay: (id, payment) => post(`/customers/${id}/payments`, payment),
  },

  sales: {
    nextBill: () => get('/sales/next-bill'),
    list: (date) => get('/sales', { date }),                   // -> { bills, summary }
    get: (id) => get(`/sales/${id}`),
    create: (sale) => post('/sales', sale),                    // { customerId, amountPaid, items }
    update: (id, sale) => put(`/sales/${id}`, sale),            // Edit Bill - same body as create
    cancel: (id) => post(`/sales/${id}/cancel`),
  },

  // type: sales | purchases | suppliers | stock | low-stock | customer-due
  report: (type, range) => get(`/reports/${type}`, range),
};
