import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Brand } from '../../../Home.jsx';
import { useAuth } from '../../../hooks/useAuth.js';
import { initialsOf } from '../studentConstants.js';
import ThemeToggle from '../../../components/common/ThemeToggle.jsx';

const STUDENT_TABS = [
  { to: '/student', label: 'Dashboard', end: true, icon: 'home' },
  { to: '/student/platforms', label: 'Platforms', icon: 'grid' },
  { to: '/student/handles', label: 'Handles', icon: 'link' },
  { to: '/student/leaderboard', label: 'Leaderboard', icon: 'trophy' },
  { to: '/student/contests', label: 'Contests', icon: 'flag' },
  { to: '/student/head-to-head', label: 'Head to Head', icon: 'vs' },
  { to: '/student/projects', label: 'Achievements', icon: 'folder' },
];

function TabIcon({ name }) {
  const props = { width: 15, height: 15, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
  switch (name) {
    case 'home':
      return <svg {...props}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20h14V9.5" /></svg>;
    case 'link':
      return <svg {...props}><path d="M10 13a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11 4.93" /><path d="M14 11a5 5 0 0 0-7.07 0L4.1 13.83a5 5 0 0 0 7.07 7.07L13 19.07" /></svg>;
    case 'grid':
      return <svg {...props}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
    case 'trophy':
      return <svg {...props}><path d="M6 9H4a2 2 0 0 1-2-2V5h4M18 9h2a2 2 0 0 0 2-2V5h-4M6 5h12v6a6 6 0 0 1-12 0V5ZM12 17v4M8 21h8" /></svg>;
    case 'flag':
      return <svg {...props}><path d="M5 21V4h11l-1.5 4L16 12H5" /></svg>;
    case 'vs':
      return <svg {...props}><path d="M8 7l-4 5 4 5M16 7l4 5-4 5M13 5l-2 14" /></svg>;
    case 'folder':
      return <svg {...props}><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" /></svg>;
    default:
      return null;
  }
}

export default function StudentHeader() {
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
        <nav className="sb-four-nav" aria-label="Student navigation">
          {STUDENT_TABS.map(tab => (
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
            <span className="sb-avatar">{initialsOf(user?.fullName)}</span>
            <span className="sb-account-meta">
              <b>{user?.fullName || 'Student'}</b>
              <small>STUDENT</small>
            </span>
          </button>
          {menuOpen && (
            <div className="sb-account-menu" role="menu">
              <div className="sb-account-menu-head">
                <strong>{user?.fullName}</strong>
                <small>{user?.email}</small>
              </div>
              <Link role="menuitem" to="/student/profile" onClick={() => setMenuOpen(false)}>My Profile &amp; Sync</Link>
              <Link role="menuitem" to="/student/settings" onClick={() => setMenuOpen(false)}>Account Settings</Link>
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
