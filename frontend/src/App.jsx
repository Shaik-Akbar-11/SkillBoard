import { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Home, { Brand } from './Home.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { useAuth } from './hooks/useAuth.js';
import ProtectedRoute, { SessionGate } from './routes/ProtectedRoute.jsx';
import { roleHome } from './features/auth/auth.validation.js';
import Login from './features/auth/pages/Login.jsx';
import Register from './features/auth/pages/Register.jsx';
import AccountSettings from './features/auth/pages/AccountSettings.jsx';
import Dashboard from './features/student/pages/Dashboard.jsx';
import StudentProfilePage from './features/student/pages/StudentProfilePage.jsx';
import PlatformsPage from './features/student/pages/PlatformsPage.jsx';
import HandlesPage from './features/student/pages/HandlesPage.jsx';
import LeaderboardPage from './features/student/pages/LeaderboardPage.jsx';
import ContestsPage from './features/student/pages/ContestsPage.jsx';
import HeadToHeadPage from './features/student/pages/HeadToHeadPage.jsx';
import StudentHeader from './features/student/components/StudentHeader.jsx';
import HODDashboard from './features/hod/pages/HODDashboard.jsx';
import AdminDashboard from './features/admin/pages/AdminDashboard.jsx';
import SystemStatus from './pages/SystemStatus.jsx';

function Shell() {
  const { user, status, logout } = useAuth();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const path = useLocation().pathname;

  async function signout() {
    setError('');
    setBusy(true);
    try {
      await logout();
      nav('/login', { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (path === '/' && !user) return <SessionGate><Home /></SessionGate>;

  const isStudentShell = user?.role === 'STUDENT' && path.startsWith('/student');

  return (
    <div className={'site ' + (path === '/login' || path === '/register' ? 'access' : 'workspace')}>
      {isStudentShell ? (
        <StudentHeader />
      ) : (
        <header className="flex min-h-[73px] flex-wrap items-center justify-between gap-4 border-b bg-white px-6 py-4 md:px-12">
          <Brand />
          <nav className="flex flex-wrap items-center gap-5 text-sm font-medium">
            {user && (
              <>
                <NavLink end to={roleHome(user.role)}>Dashboard</NavLink>
                <NavLink to={roleHome(user.role) + '/settings'}>Settings</NavLink>
              </>
            )}
            <NavLink to="/status">System status</NavLink>
            {user && <button className="secondary" onClick={signout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>}
            {status === 'anonymous' && path !== '/login' && <Link to="/login">Sign in</Link>}
          </nav>
        </header>
      )}
      {error && <p role="alert" className="error mx-6 mt-4">{error}</p>}
      <Routes>
        <Route path="/" element={<SessionGate><Navigate to={user ? roleHome(user.role) : '/login'} replace /></SessionGate>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/status" element={<SystemStatus />} />

        <Route element={<ProtectedRoute role="STUDENT" />}>
          <Route path="/student" element={<Dashboard />} />
          <Route path="/student/profile" element={<StudentProfilePage />} />
          <Route path="/student/platforms" element={<PlatformsPage />} />
          <Route path="/student/handles" element={<HandlesPage />} />
          <Route path="/student/leaderboard" element={<LeaderboardPage />} />
          <Route path="/student/contests" element={<ContestsPage />} />
          <Route path="/student/head-to-head" element={<HeadToHeadPage />} />
          <Route path="/student/settings" element={<AccountSettings />} />
        </Route>

        {[['HOD', 'hod', <HODDashboard />], ['ADMIN', 'admin', <AdminDashboard />]].map(([role, p, component]) => (
          <Route key={role} element={<ProtectedRoute role={role} />}>
            <Route path={'/' + p} element={component} />
            <Route path={'/' + p + '/settings'} element={<AccountSettings />} />
          </Route>
        ))}

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
