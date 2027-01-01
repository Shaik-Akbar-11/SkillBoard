import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { isDeptStaffRole, roleHome } from '../../features/auth/auth.validation.js';

export default function SiteFooter({ compact = false }) {
  const { user } = useAuth();
  const year = new Date().getFullYear();

  const isDept = isDeptStaffRole(user?.role);
  const linkFor = (role, fallback = '/login') => {
    if (role === 'HOD') return isDept ? roleHome(user?.role) : fallback;
    return user?.role === role ? roleHome(role) : fallback;
  };

  if (compact) {
    return (
      <footer className="sb-footer sb-footer-compact" aria-label="SkillKrama modules footer">
        <div className="sb-footer-compact-inner">
          <span><strong>SkillKrama</strong> · For Colleges &amp; Universities</span>
          <div className="sb-footer-links">
            <Link to={linkFor('STUDENT')}>Student Module</Link>
            <span aria-hidden="true">·</span>
            <Link to={linkFor('HOD')}>HOD Module</Link>
            <span aria-hidden="true">·</span>
            <Link to={linkFor('ADMIN')}>Admin Module</Link>
          </div>
          <span>© {year}</span>
        </div>
      </footer>
    );
  }

  return (
    <footer className="sb-footer" aria-label="SkillKrama footer">
      <div className="sb-footer-grid">
        <div className="sb-footer-brand">
          <strong>SkillKrama</strong>
          <p>Configurable for any college or university — unified coding analytics, projects, achievements &amp; placement shortlist hub.</p>
        </div>

        <div>
          <h4>Student Module</h4>
          <ul>
            <li><Link to={linkFor('STUDENT')}>Dashboard &amp; Sync</Link></li>
            <li><Link to={user?.role === 'STUDENT' ? '/student/platforms' : '/login'}>Platforms &amp; Handles</Link></li>
            <li><Link to={user?.role === 'STUDENT' ? '/student/leaderboard' : '/login'}>Leaderboard &amp; Contests</Link></li>
            <li><Link to={user?.role === 'STUDENT' ? '/student/projects' : '/login'}>Projects &amp; Achievements</Link></li>
          </ul>
        </div>

        <div>
          <h4>HOD Module</h4>
          <ul>
            <li><Link to={linkFor('HOD')}>Department Overview</Link></li>
            <li><Link to={isDept ? '/hod/students' : '/login'}>Branch Students</Link></li>
            <li><Link to={isDept ? '/hod/leaderboard' : '/login'}>Top 10 / 50 Shortlist</Link></li>
            <li><Link to={isDept ? '/hod/projects' : '/login'}>Projects &amp; Achievements</Link></li>
          </ul>
        </div>

        <div>
          <h4>Admin Module</h4>
          <ul>
            <li><Link to={linkFor('ADMIN')}>College Overview</Link></li>
            <li><Link to={user?.role === 'ADMIN' ? '/admin/students' : '/login'}>All Students &amp; Leaderboard</Link></li>
            <li><Link to={user?.role === 'ADMIN' ? '/admin/import' : '/login'}>Excel Roster &amp; HODs</Link></li>
            <li><Link to={user?.role === 'ADMIN' ? '/admin/projects' : '/login'}>Projects &amp; Achievements</Link></li>
          </ul>
        </div>
      </div>

      <div className="sb-footer-bottom">
        <span>© {year} SkillKrama · Built for Engineering Colleges &amp; Universities</span>
        <span>Student · HOD · Admin</span>
      </div>
    </footer>
  );
}
