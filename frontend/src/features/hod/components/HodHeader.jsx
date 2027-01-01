import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Brand } from '../../../Home.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { initialsOf } from '../../student/studentConstants.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';
import NotificationBell from '../../../components/common/NotificationBell.jsx';
import '../../student/pages/student.css';

const HOD_TABS = [
  { to: '/hod', label: 'Overview', end: true, icon: 'home' },
  { to: '/hod/students', label: 'Students', icon: 'users' },
  { to: '/hod/leaderboard', label: 'Rankings', icon: 'trophy' },
  { to: '/hod/platform-stats', label: 'Stats', icon: 'chart' },
  { to: '/hod/placement', label: 'Placement', icon: 'check' },
  { to: '/hod/requests', label: 'Requests', icon: 'mail' },
  { to: '/hod/reports', label: 'Reports', icon: 'file' },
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
    case 'chart':
      return <svg {...props}><path d="M3 3v18h18" /><path d="M7 16v-5M12 16V8M17 16v-3" /></svg>;
    case 'check':
      return <svg {...props}><path d="M9 12l2 2 4-4" /><rect x="3" y="4" width="18" height="16" rx="2" /></svg>;
    case 'mail':
      return <svg {...props}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>;
    case 'file':
      return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="16" y2="17" /></svg>;
    case 'folder':
      return <svg {...props}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /></svg>;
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
        <div className="sb-header-right">
          <NotificationBell role="HOD" />
          <ThemeToggle />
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
              <small>
                {(() => {
                  const roleLabel = user?.role === 'DEPUTY_HOD' ? 'DEPUTY HOD' : user?.role === 'FACULTY' ? 'FACULTY' : 'HOD';
                  return user?.branch ? `${user.branch} ${roleLabel}` : roleLabel;
                })()}
              </small>
            </span>
          </button>
          {menuOpen && (
            <div className="sb-account-menu" role="menu">
              <div className="sb-account-menu-head">
                <strong>{user?.fullName || 'HOD'}</strong>
                <small>{user?.email}</small>
              </div>
              <Link role="menuitem" to="/hod/settings" onClick={() => setMenuOpen(false)}>Account Settings</Link>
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
