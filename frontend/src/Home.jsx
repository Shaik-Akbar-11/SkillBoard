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
  ['PDF Verified', 'Achievements', 'Merit, Participation & Certificate records with PDF uploads and live scoring'],
  ['Per College', 'Custom Setup', 'Adapts to any institution’s branches, roll format, grading weights & placement rules'],
];

const STUDENT_BENEFITS = [
  ['01', 'One Unified Coding Profile', 'Connect all your coding handles once and track problems solved, ratings, streaks, and contests in one live dashboard.'],
  ['02', 'Fair Ranks & Head-to-Head', 'See where you stand across your section, branch, and campus with tie-aware rankings and peer-to-peer comparisons.'],
  ['03', 'Verified Showcase Portfolio', 'Post your projects, hackathon wins, participations, and course certificates (PDF) — all adding to your Skill Score.'],
  ['04', 'Placement-Ready PDF Report', 'Download a crisp, formatted coding & achievements report anytime to share with faculty, placement cells, or recruiters.'],
];

const MODULES = [
  {
    tag: '01 · Student',
    title: 'Student Module',
    accent: '#126597',
    points: [
      'Track 12 coding platforms with live auto-sync & detailed stats view',
      'Leaderboards by College, Branch & Section with fair tie rankings',
      'Contest history logs, Head-to-Head comparisons & rating trend charts',
      'Post Achievements (with PDF certificates) and Projects for Skill Score points',
    ],
    cta: 'Open Student Portal',
    role: 'STUDENT',
  },
  {
    tag: '02 · Department',
    title: 'HOD & Faculty Module',
    accent: '#086342',
    points: [
      'Branch-isolated overview of every student and section adoption rate',
      'Coding-stats-first roster, placement eligibility & weekly progress reports',
      'Shortlist Top 10, 25, 50, 100 or custom N coders with checkbox CSV export',
      'Live notification bell for student requests and verified portfolio reviews',
    ],
    cta: 'Open HOD / Staff Portal',
    role: 'HOD',
  },
  {
    tag: '03 · Institution',
    title: 'Admin Module',
    accent: '#3730a3',
    points: [
      'College-wide analytics across every department, section & coding metric',
      'Smart multi-sheet Excel roster import with auto year & branch detection',
      'Configurable grading weights, placement thresholds & semester promotions',
      'Create and manage HOD, Deputy HOD & Faculty accounts with strict isolation',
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
          <span className="sb-eyebrow" style={{ marginBottom: 12 }}>Built for Every College &amp; University</span>
          <h1>Your campus<br />coding hub</h1>
          <p>
            {user
              ? `Signed in as ${user.fullName}. Return to your workspace anytime to track coding stats, leaderboards, achievements, and projects.`
              : 'Tailored to each institution — one unified platform for coding analytics, verified achievements, student projects, and placement shortlists.'}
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
          <span className="sb-eyebrow">For Students</span>
          <h2>What Students Get</h2>
          <p>Everything you need to stay consistent, stand out, and walk into placements with proof.</p>
        </div>

        <div className="sb-highlights-stats">
          {STUDENT_BENEFITS.map(([num, title, desc]) => (
            <article key={title} className="sb-highlight-stat">
              <strong>{num}</strong>
              <b>{title}</b>
              <small>{desc}</small>
            </article>
          ))}
        </div>

        <div className="sb-highlights-head">
          <span className="sb-eyebrow">Configured Per College</span>
          <h2>Three Dedicated Modules</h2>
          <p>Purpose-built workspaces customized for any institution’s students, faculty, HODs, and administrators.</p>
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
