import { Link } from 'react-router-dom';
import { useAuth } from './hooks/useAuth.js';
import { roleHome } from './features/auth/auth.validation.js';
import SiteFooter from './components/common/SiteFooter.jsx';
import ThemeToggle from './components/common/ThemeToggle.jsx';

export function Brand() {
  return <Link className="brand" to="/"><i aria-hidden="true" />SkillKrama</Link>;
}

const HIGHLIGHTS = [
  ['12', 'Coding Platforms', 'LeetCode, CodeChef, Codeforces, GFG, HackerRank, GitHub, AtCoder & more'],
  ['Top 10 / 50', 'Smart Shortlists', 'Fair competition tie rankings, branch/section filters & one-click CSV export'],
  ['PDF Verified', 'Achievements', 'Merit & Participation records with PDF certificate uploads and live scoring'],
  ['Live Sync', 'Projects Hub', 'GitHub repo & live demo submissions reviewed directly by HODs and Admin'],
];

const MODULES = [
  {
    tag: '01 · Student',
    title: 'Student Module',
    accent: '#126597',
    points: [
      'Track 12 coding platforms with live auto-sync & slide-over stats drawer',
      'Leaderboards by College, Branch & Section with fair tie rankings',
      'Contest history logs, Head-to-Head comparisons & rating trend charts',
      'Post Achievements (with PDF certificates) and Projects for Skill Score points',
    ],
    cta: 'Open Student Portal',
    role: 'STUDENT',
  },
  {
    tag: '02 · Department',
    title: 'HOD Module',
    accent: '#086342',
    points: [
      'Branch-isolated overview of every student and section adoption rate',
      'Coding-stats-first roster with full profile drawer & direct contact actions',
      'Shortlist Top 10, 25, 50, 100 or custom N coders with checkbox CSV export',
      'Review verified student Achievements (PDFs) and Projects in your branch',
    ],
    cta: 'Open HOD Portal',
    role: 'HOD',
  },
  {
    tag: '03 · College',
    title: 'Admin Module',
    accent: '#3730a3',
    points: [
      'College-wide dashboard across every department, section & coding metric',
      'Bulk Excel student roster import & common default password controls',
      'Create and manage branch HOD accounts with strict role separation',
      'Inspect every student’s full stats, contact options, projects & certificates',
    ],
    cta: 'Open Admin Portal',
    role: 'ADMIN',
  },
];

export default function Home() {
  const { user } = useAuth();
  const ctaTo = user ? roleHome(user.role) : '/login';
  const ctaLabel = user ? 'Go to Dashboard' : 'Sign in to SkillKrama';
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
              : 'One unified platform for coding analytics, verified achievements, student projects, and placement shortlists.'}
          </p>
          <div className="actions">
            <Link className="pill" to={ctaTo}>{ctaLabel} <span>→</span></Link>
            <a href="#modules"><b>↓</b> Explore highlights</a>
          </div>
        </div>
      </main>

      <section id="modules" className="sb-landing-highlights" aria-label="SkillKrama highlights">
        <div className="sb-highlights-stats">
          {HIGHLIGHTS.map(([big, title, sub]) => (
            <article key={title} className="sb-highlight-stat">
              <strong>{big}</strong>
              <b>{title}</b>
              <small>{sub}</small>
            </article>
          ))}
        </div>

        <div className="sb-highlights-head">
          <span className="sb-eyebrow">Built For RVR &amp; JC</span>
          <h2>Three Dedicated Modules</h2>
          <p>Purpose-built workspaces for students, department heads, and college administrators.</p>
        </div>

        <div className="sb-module-grid">
          {MODULES.map(m => (
            <article key={m.title} className="sb-module-card" style={{ borderTopColor: m.accent }}>
              <span className="sb-module-tag" style={{ color: m.accent }}>{m.tag}</span>
              <h3>{m.title}</h3>
              <ul>
                {m.points.map(pt => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              <Link className="sb-module-cta" to={user?.role === m.role ? roleHome(m.role) : '/login'}>
                {user?.role === m.role ? `Go to ${m.title}` : m.cta} <span>→</span>
              </Link>
            </article>
          ))}
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
