import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum, initialsOf } from '../../student/studentConstants.js';
import '../../student/pages/student.css';

export default function AdminDashboard() {
  const { user, authorized } = useAuth();
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [res, ana] = await Promise.all([
        authorized('/admin/overview'),
        authorized('/admin/analytics').catch(() => null),
      ]);
      setOverview(res);
      setAnalytics(ana);
    } catch (err) {
      setError(err.message || 'Could not load college overview.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { loadOverview(); }, [loadOverview]);

  async function syncData() {
    setSyncing(true);
    setError('');
    setNotice('');
    try {
      const res = await authorized('/admin/sync-data', { method: 'POST', body: {}, timeoutMs: 90_000 });
      const warnText = res.warningCount ? ` (${res.warningCount} platform warning${res.warningCount === 1 ? '' : 's'})` : '';
      setNotice(`Synced ${res.syncedStudents} connected student${res.syncedStudents === 1 ? '' : 's'} and updated weekly snapshot (${res.weekStart})${warnText}.`);
      await loadOverview();
    } catch (err) {
      setError(err.message || 'Could not sync data right now.');
    } finally {
      setSyncing(false);
    }
  }

  const totalStudents = overview?.totalStudents ?? 0;
  const connected = overview?.connectedStudents ?? 0;
  const unconnected = Math.max(0, totalStudents - connected);
  const branches = overview?.branches || [];

  return (
    <main className="sb-page">
      <section className="sb-hero-card">
        <div className="sb-hero-identity">
          <div className="sb-hero-avatar">{initialsOf(user?.fullName || 'Admin')}</div>
          <div>
            <span className="sb-eyebrow">RVR &amp; JC · Administration</span>
            <h1>{user?.fullName || 'SkillKrama Admin'}</h1>
            <p className="sb-hero-sub">
              <span>{user?.email}</span>
              <span>·</span>
              <span>All Departments &amp; Branches</span>
            </p>
            <small className="sb-muted">
              Full access to student rosters, Excel imports, branch HODs, and default password controls.
            </small>
          </div>
        </div>
        <div className="sb-hero-actions sb-hero-actions-grid">
          <Link className="secondary" to="/admin/platform-stats">Platform Stats &amp; Weekly</Link>
          <Link className="secondary" to="/admin/placement">Placement Eligibility</Link>
          <Link className="secondary" to="/admin/manage">Manage &amp; Config</Link>
          <button type="button" className="primary" onClick={syncData} disabled={syncing}>
            {syncing ? 'Syncing…' : '↻ Sync Data'}
          </button>
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <div className="sb-kpi-grid">
        <article className="sb-kpi sb-kpi-dark">
          <span>Total Students</span>
          <strong>{loading ? '—' : fmtNum(totalStudents)}</strong>
          <small>Across {branches.length} active branch{branches.length === 1 ? '' : 'es'}</small>
        </article>
        <article className="sb-kpi">
          <span>Connected Coders</span>
          <strong>{loading ? '—' : fmtNum(connected)}</strong>
          <small>At least 1 platform linked</small>
        </article>
        <article className="sb-kpi">
          <span>Questions Solved</span>
          <strong>{loading ? '—' : fmtNum(analytics?.totalSolved ?? 0)}</strong>
          <small>{fmtNum(analytics?.totalContests ?? 0)} total contests</small>
        </article>
        <article className="sb-kpi">
          <span>Placement Eligible</span>
          <strong>{loading ? '—' : fmtNum(analytics?.eligibleCount ?? 0)}</strong>
          <small>Avg score {fmtNum(analytics?.avgScore ?? 0)}</small>
        </article>
        <article className="sb-kpi">
          <span>Open Requests</span>
          <strong>{loading ? '—' : fmtNum(analytics?.openRequests ?? 0)}</strong>
          <small>{fmtNum(overview?.totalHods ?? 0)} HODs · {fmtNum(unconnected)} unlinked</small>
        </article>
      </div>

      {analytics && (
        <section className="sb-stats-two-col">
          <article className="sb-card">
            <div className="spread">
              <h2>Platform Activity Analytics</h2>
              <Link className="sb-link-pill" to="/admin/platform-stats">Full Stats →</Link>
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
              <h2>Section &amp; Year Distribution</h2>
              <Link className="sb-link-pill" to="/admin/leaderboard">Rankings →</Link>
            </div>
            <div className="sb-mini-kpi-grid sb-mt">
              {Object.entries(analytics.sectionCounts || {}).sort().map(([sec, cnt]) => (
                <div key={sec} className="sb-mini-kpi">
                  <span>Section {sec}</span>
                  <strong>{fmtNum(cnt)}</strong>
                </div>
              ))}
              {Object.entries(analytics.yearCounts || {}).sort().map(([yr, cnt]) => (
                <div key={yr} className="sb-mini-kpi">
                  <span>{yr}</span>
                  <strong>{fmtNum(cnt)}</strong>
                </div>
              ))}
            </div>
            {analytics.topStudents?.length > 0 && (
              <div className="sb-mt">
                <h3>Top Performers</h3>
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
              </div>
            )}
          </article>
        </section>
      )}

      <section className="sb-section-head">
        <h2>Branches &amp; Departments</h2>
        <span className="sb-muted">Click any branch card to view its student roster</span>
      </section>

      {loading ? (
        <div className="sb-card sb-loading">Loading branch summaries…</div>
      ) : branches.length === 0 ? (
        <div className="sb-card sb-empty-state">
          <h3>No student records yet</h3>
          <p className="sb-muted">Import your first RVR &amp; JC Excel roster to populate branch cards.</p>
          <Link className="primary sb-inline-btn" to="/admin/import">↑ Import Excel Roster</Link>
        </div>
      ) : (
        <div className="sb-active-grid">
          {branches.map(b => {
            const pct = b.totalStudents ? Math.round((b.connectedStudents / b.totalStudents) * 100) : 0;
            return (
              <Link
                key={b.branch}
                to={`/admin/students?branch=${encodeURIComponent(b.branch)}`}
                className="sb-active-card"
                style={{ borderLeftColor: '#061b3d', textDecoration: 'none' }}
              >
                <div className="sb-active-head">
                  <div>
                    <h3>{b.branch}</h3>
                    <p>{b.hods.length ? `HOD: ${b.hods.map(h => h.fullName).join(', ')}` : 'HOD not assigned yet'}</p>
                  </div>
                  <div className="sb-active-logo">
                    <span className="sb-mono-logo" style={{ background: '#061b3d', color: '#a8d7f7' }}>{b.branch.slice(0, 3)}</span>
                  </div>
                </div>
                <div className="sb-active-metric">
                  <strong>{fmtNum(b.totalStudents)}</strong>
                  <span>Students</span>
                  <em className={`sb-active-badge${pct === 0 ? ' pending' : ''}`}>{pct}% connected</em>
                </div>
                <div className="sb-active-divider" />
                <div className="sb-active-kv-grid">
                  {Object.entries(b.sections).map(([sec, cnt]) => (
                    <div className="sb-active-kv" key={sec}>
                      <span>Section {sec}</span>
                      <b>{fmtNum(cnt)}</b>
                    </div>
                  ))}
                  <div className="sb-active-kv">
                    <span>Total Solved</span>
                    <b>{fmtNum(b.totalSolved)}</b>
                  </div>
                </div>
                <div className="sb-active-hint">Open {b.branch} Roster →</div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="sb-quick-grid">
        <Link className="sb-quick-card" to="/admin/platform-stats">
          <span className="sb-eyebrow">Analytics</span>
          <h3>Platform Stats &amp; Weekly</h3>
          <p className="sb-muted">Cross-student platform breakdowns, PDF reports, and week-over-week progress in Excel.</p>
          <b>Open Stats →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/placement">
          <span className="sb-eyebrow">Shortlisting</span>
          <h3>Placement Eligibility</h3>
          <p className="sb-muted">Configure minimum score, problem, and rating thresholds and export eligible students.</p>
          <b>Open Placement →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/requests">
          <span className="sb-eyebrow">Support</span>
          <h3>Contact Requests</h3>
          <p className="sb-muted">Track and resolve student requests ({fmtNum(analytics?.openRequests ?? 0)} open).</p>
          <b>Open Requests →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/manage">
          <span className="sb-eyebrow">Configuration</span>
          <h3>Manage &amp; Grading Config</h3>
          <p className="sb-muted">Add branches, users, promote semesters, configure grading weights, and reset passwords.</p>
          <b>Open Manage →</b>
        </Link>
      </div>
    </main>
  );
}
