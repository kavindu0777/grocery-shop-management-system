import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import { USE_MOCK } from '../api';

// Sidebar order from the UI document
const LINKS = [
  ['/', 'Dashboard'],
  ['/purchases', 'Purchases'],
  ['/inventory', 'Inventory'],
  ['/suppliers', 'Suppliers'],
  ['/customers', 'Customers'],
  ['/sales', 'Sales & Billing'],
  ['/reports', 'Reports'],
];

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">Nandasiri Stores</div>
        <nav>
          {LINKS.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          {USE_MOCK && <div className="mock-badge">MOCK DATA</div>}
          <div className="muted">{user?.fullName}</div>
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
