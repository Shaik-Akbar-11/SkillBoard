import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum, initialsOf } from '../../student/studentConstants.js';
import '../../student/pages/student.css';

export default function AdminDashboard() {
  const { user, authorized } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await authorized('/admin/overview');
      setOverview(res);
    } catch (err) {
      setError(err.message || 'Could not load college overview.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { loadOverview(); }, [loadOverview]);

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
            <h1>{user?.fullName || 'SkillBoard Admin'}</h1>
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
        <div className="sb-hero-actions">
          <Link className="primary" to="/admin/import">↑ Import Excel Roster</Link>
          <Link className="secondary" to="/admin/hods">Manage HODs</Link>
          <Link className="secondary" to="/admin/students">View All Students</Link>
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      <div className="sb-kpi-grid sb-kpi-4">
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
          <span>Not Connected</span>
          <strong>{loading ? '—' : fmtNum(unconnected)}</strong>
          <small>Pending coding handles</small>
        </article>
        <article className="sb-kpi">
          <span>Department HODs</span>
          <strong>{loading ? '—' : fmtNum(overview?.totalHods ?? 0)}</strong>
          <small>Branch-scoped access</small>
        </article>
      </div>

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
        <Link className="sb-quick-card" to="/admin/students">
          <span className="sb-eyebrow">Roster</span>
          <h3>All Students</h3>
          <p className="sb-muted">Filter by branch &amp; section, paginate through all students, and reset passwords.</p>
          <b>Open Students →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/import">
          <span className="sb-eyebrow">Excel Dataset</span>
          <h3>Import Roster</h3>
          <p className="sb-muted">Upload `.xlsx`, `.xls`, or `.csv` files. Existing handles &amp; stats are preserved.</p>
          <b>Upload Excel →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/hods">
          <span className="sb-eyebrow">Access Control</span>
          <h3>Manage HODs</h3>
          <p className="sb-muted">Create department HOD accounts and assign or switch their branch anytime.</p>
          <b>Open HODs →</b>
        </Link>
        <Link className="sb-quick-card" to="/admin/passwords">
          <span className="sb-eyebrow">Security</span>
          <h3>Default Password</h3>
          <p className="sb-muted">Update the common student password and optionally apply it to all accounts.</p>
          <b>Manage Passwords →</b>
        </Link>
      </div>
    </main>
  );
}
