import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Brand } from '../../../Home.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import SiteFooter from '../../../components/common/SiteFooter.jsx';
import '../admin.css';

const PRIMARY_NAV = [
  { to: '/admin', label: 'Analytics Dashboard', end: true, icon: 'chart' },
  { to: '/admin/platforms', label: 'Platform Statistics', icon: 'bars' },
  { to: '/admin/leaderboard', label: 'Student Ranking', icon: 'trophy' },
  { to: '/admin/students', label: 'Manage Students', icon: 'users' },
  { to: '/admin/hods', label: 'HOD List', icon: 'shield' },
  { to: '/admin/points-report', label: 'Points Report', icon: 'file' },
];

const TOOLS_NAV = [
  { to: '/admin/import', label: 'Import Excel', icon: 'upload' },
  { to: '/admin/projects', label: 'Showcase Review', icon: 'folder' },
  { to: '/admin/passwords', label: 'Default Password', icon: 'key' },
  { to: '/admin/settings', label: 'Account Settings', icon: 'settings' },
];

function NavIcon({ name }) {
  const p = {
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };
  switch (name) {
    case 'chart':
      return <svg {...p}><path d="M3 3v18h18" /><path d="M7 14v4M12 10v8M17 6v12" /></svg>;
    case 'bars':
      return <svg {...p}><path d="M18 20V10M12 20V4M6 20v-6" /></svg>;
    case 'trophy':
      return <svg {...p}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></svg>;
    case 'users':
      return <svg {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'shield':
      return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'file':
      return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>;
    case 'upload':
      return <svg {...p}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>;
    case 'folder':
      return <svg {...p}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /></svg>;
    case 'key':
      return <svg {...p}><circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3" /></svg>;
    case 'settings':
      return <svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    default:
      return null;
  }
}

export default function AdminLayout({ children }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signout() {
    setError('');
    setBusy(true);
    try {
      await logout();
      nav('/login', { replace: true });
    } catch (e) {
      setError(e.message || 'Sign out failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sb-admin-shell site workspace">
      <header className="sb-admin-topbar">
        <div className="sb-admin-topbar-left">
          <button
            type="button"
            className="sb-admin-menu-btn"
            aria-label="Toggle admin sidebar"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(v => !v)}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
          <Brand />
        </div>
        <div className="sb-admin-topbar-right">
          <ThemeToggle />
          <Link to="/admin/settings" className="sb-admin-user-pill">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
              <circle cx="12" cy="8" r="4" />
              <path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" />
            </svg>
            <span>{user?.fullName || 'Admin'}</span>
            <small>(ADMIN)</small>
          </Link>
          <button
            type="button"
            className="sb-admin-logout-btn"
            onClick={signout}
            disabled={busy}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{busy ? 'Signing out…' : 'Logout'}</span>
          </button>
        </div>
      </header>

      <div className="sb-admin-body">
        {sidebarOpen && (
          <div className="sb-admin-backdrop" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
        )}
        <aside className={'sb-admin-sidebar' + (sidebarOpen ? ' open' : '')} aria-label="Admin sidebar navigation">
          {PRIMARY_NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => 'sb-admin-nav-item' + (isActive ? ' active' : '')}
              onClick={() => setSidebarOpen(false)}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          <div className="sb-admin-sidebar-sep" />
          <span className="sb-admin-sidebar-label">Administration</span>
          {TOOLS_NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => 'sb-admin-nav-item' + (isActive ? ' active' : '')}
              onClick={() => setSidebarOpen(false)}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </aside>

        <div className="sb-admin-content">
          {error && <p role="alert" className="error mx-6 mt-4">{error}</p>}
          {children}
          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
