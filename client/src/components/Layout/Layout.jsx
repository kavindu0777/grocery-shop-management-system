import { NavLink, Outlet } from 'react-router-dom';
import {
  ShoppingCart, House, ChartLine, Users, CalendarDays, Package, Truck, FileText, UserRound, LogOut,
} from 'lucide-react';
import { useAuth } from '../../auth';
import { USE_MOCK } from '../../api';
import './Layout.css';

// Sidebar order and icons from the UI document (Image 2)
const LINKS = [
  ['/', 'Dashboard', House],
  ['/sales', 'Sales', ChartLine],
  ['/customers', 'Customers', Users],
  ['/purchases', 'Purchases', CalendarDays],
  ['/inventory', 'Inventory', Package],
  ['/suppliers', 'Suppliers', Truck],
  ['/reports', 'Reports', FileText],
];

export default function Layout() {
  const { user, logout } = useAuth();
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <ShoppingCart size={30} strokeWidth={2.2} />
          <div>
            <div className="brand-name">Nandasiri Stores</div>
            <div className="brand-sub">Grocery Shop Management</div>
          </div>
        </div>
        <nav>
          {LINKS.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} title={label} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon size={22} /> <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        {USE_MOCK && <div className="mock-badge">MOCK DATA</div>}
        <div className="user-card">
          <div className="avatar"><UserRound size={26} /></div>
          <div className="user-text">
            <div className="user-name">{user?.fullName}</div>
            <div className="user-role">Administrator</div>
          </div>
          <button className="icon-btn" onClick={logout} title="Log out" aria-label="Log out"><LogOut size={18} /></button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
