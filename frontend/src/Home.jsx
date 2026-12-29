import { Link } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.js';
import { roleHome } from './features/auth/auth.validation.js';
import SiteFooter from './components/common/SiteFooter.jsx';
import ThemeToggle from './components/common/ThemeToggle.jsx';

export function Brand() {
  return <Link className="brand" to="/"><i aria-hidden="true" />SkillBoard</Link>;
}

export default function Home() {
  const { user } = useAuth();
  const ctaTo = user ? roleHome(user.role) : '/login';
  const ctaLabel = user ? 'Go to Dashboard' : 'Sign in to SkillBoard';
  const topLabel = user ? 'Dashboard' : 'Sign in';

  return (
    <div className="summit-shell">
      <main className="summit">
        <header>
          <Brand />
          <div className="sb-header-right">
            <ThemeToggle />
            <Link className="pill" to={ctaTo}>{topLabel} <span>↗</span></Link>
          </div>
        </header>
        <div className="pitch">
          <span className="sb-eyebrow" style={{ marginBottom: 12 }}>RVR &amp; JC College of Engineering</span>
          <h1>Your campus<br />coding hub</h1>
          <p>
            {user
              ? `Signed in as ${user.fullName}. Return to your workspace anytime to track coding stats, leaderboards, achievements, and projects.`
              : 'Sign in with your RVR & JC roll number or staff email to track coding stats, leaderboards, achievements, and projects.'}
          </p>
          <div className="actions">
            <Link className="pill" to={ctaTo}>{ctaLabel} <span>→</span></Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
