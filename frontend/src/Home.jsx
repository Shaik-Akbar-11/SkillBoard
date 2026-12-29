import { Link } from 'react-router-dom';
import SiteFooter from './components/common/SiteFooter.jsx';
import ThemeToggle from './components/common/ThemeToggle.jsx';

export function Brand(){
  return <Link className="brand" to="/"><i aria-hidden="true"/>SkillBoard</Link>;
}

export default function Home(){
  return (
    <div className="summit-shell">
      <main className="summit">
        <header>
          <Brand/>
          <div className="sb-header-right">
            <ThemeToggle />
            <Link className="pill" to="/login">Sign in <span>↗</span></Link>
          </div>
        </header>
        <div className="pitch">
          <h1>Your campus<br/>coding hub</h1>
          <p>Sign in with your RVR &amp; JC roll number or staff email to track coding stats, projects, and achievements.</p>
          <div className="actions">
            <Link className="pill" to="/login">Sign in to SkillBoard <span>→</span></Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
