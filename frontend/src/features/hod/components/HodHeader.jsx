import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Brand } from '../../../Home.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { initialsOf } from '../../student/studentConstants.js';
import '../../student/pages/student.css';

const HOD_TABS = [
  { to: '/hod', label: 'Overview', end: true, icon: 'home' },
  { to: '/hod/students', label: 'Students', icon: 'users' },
  { to: '/hod/reports', label: 'Reports', icon: 'file' },
];

function TabIcon({ name }) {
  const props = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'home':
      return <svg {...props}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></svg>;
    case 'users':
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'file':
      return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>;
    default:
      return null;
  }
}

export default function HodHeader() {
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
        <nav className="sb-four-nav" aria-label="HOD navigation">
          {HOD_TABS.map(tab => (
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
        <div className="sb-account-wrap" ref={menuRef}>
          <button
            type="button"
            className="sb-account-btn"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(v => !v)}
          >
            <span className="sb-avatar">{initialsOf(user?.fullName || 'HOD')}</span>
            <span className="sb-account-meta">
              <b>{user?.fullName || 'HOD'}</b>
              <small>{user?.branch ? `${user.branch} HOD` : 'HOD'}</small>
            </span>
          </button>
          {menuOpen && (
            <div className="sb-account-menu" role="menu">
              <div className="sb-account-menu-head">
                <strong>{user?.fullName || 'HOD'}</strong>
                <small>{user?.email}</small>
              </div>
              <Link role="menuitem" to="/hod/settings" onClick={() => setMenuOpen(false)}>Account Settings</Link>
              <Link role="menuitem" to="/status" onClick={() => setMenuOpen(false)}>System status</Link>
              <button role="menuitem" type="button" onClick={signout} disabled={busy}>
                {busy ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          )}
        </div>
      </header>
      {error && <p role="alert" className="error mx-6 mt-4">{error}</p>}
    </>
  );
}
