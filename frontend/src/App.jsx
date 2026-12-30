import { useState } from 'react';
import { BrowserRouter, Routes, Route, Link, NavLink, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Home, { Brand } from './Home.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { useAuth } from './hooks/useAuth.js';
import ProtectedRoute, { SessionGate } from './routes/ProtectedRoute.jsx';
import { roleHome } from './features/auth/auth.validation.js';
import Login from './features/auth/pages/Login.jsx';
import AccountSettings from './features/auth/pages/AccountSettings.jsx';
import Dashboard from './features/student/pages/Dashboard.jsx';
import StudentProfilePage from './features/student/pages/StudentProfilePage.jsx';
import PlatformsPage from './features/student/pages/PlatformsPage.jsx';
import LeaderboardPage from './features/student/pages/LeaderboardPage.jsx';
import ContestsPage from './features/student/pages/ContestsPage.jsx';
import HeadToHeadPage from './features/student/pages/HeadToHeadPage.jsx';
import ProjectsPage from './features/student/pages/ProjectsPage.jsx';
import StudentHeader from './features/student/components/StudentHeader.jsx';
import HodHeader from './features/hod/components/HodHeader.jsx';
import HODDashboard from './features/hod/pages/HODDashboard.jsx';
import HodStudentsPage from './features/hod/pages/HodStudentsPage.jsx';
import HodReportsPage from './features/hod/pages/HodReportsPage.jsx';
import AdminLayout from './features/admin/components/AdminLayout.jsx';
import AdminDashboard from './features/admin/pages/AdminDashboard.jsx';
import AdminPlatformsPage from './features/admin/pages/AdminPlatformsPage.jsx';
import AdminPointsReportPage from './features/admin/pages/AdminPointsReportPage.jsx';
import AdminStudentsPage from './features/admin/pages/AdminStudentsPage.jsx';
import AdminImportPage from './features/admin/pages/AdminImportPage.jsx';
import AdminHodsPage from './features/admin/pages/AdminHodsPage.jsx';
import AdminPasswordsPage from './features/admin/pages/AdminPasswordsPage.jsx';
import RoleLeaderboardPage from './components/common/RoleLeaderboardPage.jsx';
import RoleShowcasePage from './components/common/RoleShowcasePage.jsx';
import SiteFooter from './components/common/SiteFooter.jsx';
import ThemeToggle from './components/common/ThemeToggle.jsx';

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

  if (path === '/') return <SessionGate><Home /></SessionGate>;

  const isStudentShell = user?.role === 'STUDENT' && path.startsWith('/student');
  const isHodShell = user?.role === 'HOD' && path.startsWith('/hod');
  const isAdminShell = user?.role === 'ADMIN' && path.startsWith('/admin');

  if (isAdminShell) {
    return (
      <AdminLayout>
        <Routes>
          <Route element={<ProtectedRoute role="ADMIN" />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/platforms" element={<AdminPlatformsPage />} />
            <Route path="/admin/students" element={<AdminStudentsPage />} />
            <Route path="/admin/leaderboard" element={<RoleLeaderboardPage role="ADMIN" />} />
            <Route path="/admin/projects" element={<RoleShowcasePage role="ADMIN" />} />
            <Route path="/admin/points-report" element={<AdminPointsReportPage />} />
            <Route path="/admin/import" element={<AdminImportPage />} />
            <Route path="/admin/hods" element={<AdminHodsPage />} />
            <Route path="/admin/passwords" element={<AdminPasswordsPage />} />
            <Route path="/admin/settings" element={<AccountSettings />} />
          </Route>
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </AdminLayout>
    );
  }

  return (
    <div className={'site ' + (path === '/login' ? 'access' : 'workspace')}>
      {isStudentShell ? (
        <StudentHeader />
      ) : isHodShell ? (
        <HodHeader />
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
            {user && <button className="secondary" onClick={signout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>}
            {status === 'anonymous' && path !== '/login' && <Link to="/login">Sign in</Link>}
            <ThemeToggle />
          </nav>
        </header>
      )}
      {error && <p role="alert" className="error mx-6 mt-4">{error}</p>}
      <Routes>
        <Route path="/" element={<SessionGate><Home /></SessionGate>} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Navigate to="/login" replace />} />

        <Route element={<ProtectedRoute role="STUDENT" />}>
          <Route path="/student" element={<Dashboard />} />
          <Route path="/student/profile" element={<StudentProfilePage />} />
          <Route path="/student/platforms" element={<PlatformsPage />} />
          <Route path="/student/handles" element={<Navigate to="/student/platforms" replace />} />
          <Route path="/student/leaderboard" element={<LeaderboardPage />} />
          <Route path="/student/contests" element={<ContestsPage />} />
          <Route path="/student/head-to-head" element={<HeadToHeadPage />} />
          <Route path="/student/projects" element={<ProjectsPage />} />
          <Route path="/student/settings" element={<AccountSettings />} />
        </Route>

        <Route element={<ProtectedRoute role="HOD" />}>
          <Route path="/hod" element={<HODDashboard />} />
          <Route path="/hod/students" element={<HodStudentsPage />} />
          <Route path="/hod/leaderboard" element={<RoleLeaderboardPage role="HOD" />} />
          <Route path="/hod/projects" element={<RoleShowcasePage role="HOD" />} />
          <Route path="/hod/reports" element={<HodReportsPage />} />
          <Route path="/hod/settings" element={<AccountSettings />} />
        </Route>

        <Route element={<ProtectedRoute role="ADMIN" />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/platforms" element={<AdminPlatformsPage />} />
          <Route path="/admin/students" element={<AdminStudentsPage />} />
          <Route path="/admin/leaderboard" element={<RoleLeaderboardPage role="ADMIN" />} />
          <Route path="/admin/projects" element={<RoleShowcasePage role="ADMIN" />} />
          <Route path="/admin/points-report" element={<AdminPointsReportPage />} />
          <Route path="/admin/import" element={<AdminImportPage />} />
          <Route path="/admin/hods" element={<AdminHodsPage />} />
          <Route path="/admin/passwords" element={<AdminPasswordsPage />} />
          <Route path="/admin/settings" element={<AccountSettings />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <SiteFooter compact={path === '/login'} />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
