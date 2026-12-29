import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Brand } from '../../../Home.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { initialsOf } from '../../student/studentConstants.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import '../../student/pages/student.css';

const ADMIN_TABS = [
  { to: '/admin', label: 'Overview', end: true, icon: 'home' },
  { to: '/admin/students', label: 'Students', icon: 'users' },
  { to: '/admin/leaderboard', label: 'Leaderboard', icon: 'trophy' },
  { to: '/admin/projects', label: 'Achievements', icon: 'folder' },
  { to: '/admin/import', label: 'Import Excel', icon: 'upload' },
  { to: '/admin/hods', label: 'HODs', icon: 'shield' },
  { to: '/admin/passwords', label: 'Passwords', icon: 'key' },
];

function TabIcon({ name }) {
  const props = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'home':
      return <svg {...props}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></svg>;
    case 'users':
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'trophy':
      return <svg {...props}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" /></svg>;
    case 'upload':
      return <svg {...props}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>;
    case 'shield':
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'key':
      return <svg {...props}><circle cx="7.5" cy="15.5" r="5.5" /><path d="m21 2-9.6 9.6M15.5 7.5l3 3" /></svg>;
    case 'folder':
      return <svg {...props}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /></svg>;
    default:
      return null;
  }
}

export default function AdminHeader() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    function handleOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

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
    <>
      <header className="sb-student-header">
        <Brand />
        <nav className="sb-four-nav" aria-label="Admin navigation">
          {ADMIN_TABS.map(tab => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) => 'sb-nav-pill' + (isActive ? ' active' : '')}
            >
              <TabIcon name={tab.icon} />
              <span>{tab.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sb-header-right">
          <ThemeToggle />
          <div className="sb-account-wrap" ref={menuRef}>
          <button
            type="button"
            className="sb-account-btn"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(v => !v)}
          >
            <span className="sb-avatar">{initialsOf(user?.fullName || 'Admin')}</span>
            <span className="sb-account-meta">
              <b>{user?.fullName || 'Admin'}</b>
              <small>ADMIN</small>
            </span>
          </button>
          {menuOpen && (
            <div className="sb-account-menu" role="menu">
              <div className="sb-account-menu-head">
                <strong>{user?.fullName || 'Admin'}</strong>
                <small>{user?.email}</small>
              </div>
              <Link role="menuitem" to="/admin/settings" onClick={() => setMenuOpen(false)}>Account Settings</Link>
              <button role="menuitem" type="button" onClick={signout} disabled={busy}>
                {busy ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          )}
        </div>
        </div>
      </header>
      {error && <p role="alert" className="error mx-6 mt-4">{error}</p>}
    </>
  );
}
