import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum, initialsOf } from '../../student/studentConstants.js';
import '../../student/pages/student.css';

export default function HODDashboard() {
  const { user, authorized, authorizedFetch } = useAuth();
  const [branch, setBranch] = useState(user?.branch || '');
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [res, ana] = await Promise.all([
        authorized('/hod/students'),
        authorized('/hod/analytics').catch(() => null),
      ]);
      setBranch(res.branch);
      setSummary(res.summary);
      setSections(res.sections || []);
      setAnalytics(ana);
    } catch (err) {
      setError(err.message || 'Could not load department overview.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { load(); }, [load]);

  async function exportCsv() {
    setError('');
    try {
      const res = await authorizedFetch('/hod/students/export');
      if (!res.ok) throw new Error('Could not export CSV report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rvrjc-${(branch || 'branch').toLowerCase()}-students.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="sb-page">
      <section className="sb-hero-card">
        <div className="sb-hero-identity">
          <div className="sb-hero-avatar">{initialsOf(user?.fullName || 'HOD')}</div>
          <div>
            <span className="sb-eyebrow">RVR &amp; JC · {branch || 'Department'} HOD</span>
            <h1>{user?.fullName || 'Department Head'}</h1>
            <p className="sb-hero-sub">
              <span>{user?.email}</span>
              <span>·</span>
              <span>{branch ? `${branch} Department` : 'Branch unassigned'}</span>
            </p>
            <small className="sb-muted">
              Scoped strictly to students assigned to your department.
            </small>
          </div>
        </div>
        <div className="sb-hero-actions">
          <Link className="secondary" to="/hod/platform-stats">Stats &amp; Weekly</Link>
          <Link className="secondary" to="/hod/placement">Placement Eligibility</Link>
          <button type="button" className="primary" onClick={exportCsv} disabled={!branch || !summary?.totalStudents}>
            ↓ Export {branch || 'Branch'} CSV
          </button>
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      <div className="sb-kpi-grid">
        <article className="sb-kpi sb-kpi-dark">
          <span>Total Students</span>
          <strong>{loading ? '—' : fmtNum(summary?.totalStudents ?? 0)}</strong>
          <small>{branch || 'Department'} roster</small>
        </article>
        <article className="sb-kpi">
          <span>Connected Coders</span>
          <strong>{loading ? '—' : fmtNum(summary?.connectedStudents ?? 0)}</strong>
          <small>1+ coding profile linked</small>
        </article>
        <article className="sb-kpi">
          <span>Not Connected</span>
          <strong>{loading ? '—' : fmtNum(summary?.unconnectedStudents ?? 0)}</strong>
          <small>Pending handles</small>
        </article>
        <article className="sb-kpi">
          <span>Total Solved</span>
          <strong>{loading ? '—' : fmtNum(summary?.totalProblemsSolved ?? 0)}</strong>
          <small>Across coding platforms</small>
        </article>
        <article className="sb-kpi">
          <span>Top Skill Score</span>
          <strong>{loading ? '—' : fmtNum(summary?.topSkillScore ?? 0)}</strong>
          <small>{fmtNum(summary?.totalContestsAttended ?? 0)} total contests</small>
        </article>
      </div>

      {analytics && (
        <section className="sb-stats-two-col">
          <article className="sb-card">
            <div className="spread">
              <h2>Branch Platform Analytics</h2>
              <Link className="sb-link-pill" to="/hod/platform-stats">Full Stats →</Link>
            </div>
            <div className="sb-breakdown-list sb-mt">
              {(analytics.platformBreakdown || []).map(p => {
                const maxSolved = Math.max(1, ...(analytics.platformBreakdown || []).map(x => x.totalSolved || x.contributions || x.badges || 0));
                const metric = p.key === 'github' ? p.contributions : p.key === 'hackerrank' ? p.badges : p.totalSolved;
                const unit = p.key === 'github' ? 'contribs' : p.key === 'hackerrank' ? 'badges' : 'solved';
                return (
                  <div key={p.key} className="sb-breakdown-row">
                    <div className="spread">
                      <span><strong>{p.name}</strong> · {p.active} active</span>
                      <b>{fmtNum(metric)} {unit}</b>
                    </div>
                    <div className="sb-bar">
                      <span style={{ width: `${metric > 0 ? Math.max(3, (metric / maxSolved) * 100) : 0}%`, background: '#126597' }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          <article className="sb-card">
            <div className="spread">
              <h2>Placement &amp; Requests Snapshot</h2>
              <Link className="sb-link-pill" to="/hod/placement">Placement →</Link>
            </div>
            <div className="sb-mini-kpi-grid sb-mt">
              <div className="sb-mini-kpi"><span>Eligible</span><strong>{fmtNum(analytics.eligibleCount)}</strong></div>
              <div className="sb-mini-kpi"><span>Avg Score</span><strong>{fmtNum(analytics.avgScore)}</strong></div>
              <div className="sb-mini-kpi"><span>Open Requests</span><strong>{fmtNum(analytics.openRequests)}</strong></div>
              <div className="sb-mini-kpi"><span>Total Contests</span><strong>{fmtNum(analytics.totalContests)}</strong></div>
            </div>
            {analytics.topStudents?.length > 0 && (
              <div className="table-scroll sb-mt">
                <table>
                  <thead><tr><th>#</th><th>Roll No</th><th>Name</th><th>Score</th><th>Solved</th></tr></thead>
                  <tbody>
                    {analytics.topStudents.slice(0, 5).map((st, idx) => (
                      <tr key={st.userId}>
                        <td><strong>#{idx + 1}</strong></td>
                        <td>{st.rollNumber || '—'}</td>
                        <td>{st.fullName}</td>
                        <td><strong>{fmtNum(st.skillScore)}</strong></td>
                        <td>{fmtNum(st.totalProblemsSolved)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </section>
      )}

      <section className="sb-section-head">
        <h2>{branch ? `${branch} Sections` : 'Sections'}</h2>
        <span className="sb-muted">Click any section card to inspect its paginated student list</span>
      </section>

      {loading ? (
        <div className="sb-card sb-loading">Loading department sections…</div>
      ) : sections.length === 0 ? (
        <div className="sb-card sb-empty-state">
          <h3>No sections available yet</h3>
          <p className="sb-muted">Ask the Admin to import students for the {branch || 'assigned'} branch.</p>
        </div>
      ) : (
        <div className="sb-active-grid">
          {sections.map(sec => {
            const count = summary?.sectionCounts?.[sec] ?? 0;
            return (
              <Link
                key={sec}
                to={`/hod/students?section=${encodeURIComponent(sec)}`}
                className="sb-active-card"
                style={{ borderLeftColor: '#126597', textDecoration: 'none' }}
              >
                <div className="sb-active-head">
                  <div>
                    <h3>Section {sec}</h3>
                    <p>{branch} Department</p>
                  </div>
                  <div className="sb-active-logo">
                    <span className="sb-mono-logo" style={{ background: '#061b3d', color: '#a8d7f7' }}>{sec}</span>
                  </div>
                </div>
                <div className="sb-active-metric">
                  <strong>{fmtNum(count)}</strong>
                  <span>Students</span>
                </div>
                <div className="sb-active-hint">Open Section {sec} Roster →</div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
