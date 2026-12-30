import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { PLATFORMS, fmtNum } from '../../student/studentConstants.js';
import '../admin.css';
import '../../student/pages/student.css';

export default function AdminPlatformsPage() {
  const { authorized } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authorized('/admin/analytics');
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load platform statistics.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { load(); }, [load]);

  const totalStudents = data?.kpis?.totalStudents || 0;
  const rows = PLATFORMS.map(meta => {
    const stat = (data?.platforms || []).find(p => p.key === meta.key) || {
      linked: 0, synced: 0, pending: 0, errors: 0,
      totalSolved: 0, totalContests: 0, avgRating: 0, totalContributions: 0, totalBadges: 0, totalStars: 0,
    };
    return { meta, stat };
  }).sort((a, b) => b.stat.linked - a.stat.linked || a.meta.name.localeCompare(b.meta.name));

  const maxLinked = Math.max(1, ...rows.map(r => r.stat.linked));

  return (
    <main className="sb-page">
      <header className="sb-la-head">
        <div>
          <h1>Platform Statistics</h1>
          <div className="sb-la-live-row">
            <span>Linked accounts, sync health, and problem totals across all {PLATFORMS.length} coding platforms.</span>
          </div>
        </div>
        <button type="button" className="sb-sync-blue-btn" onClick={load} disabled={loading}>
          <span>{loading ? 'Refreshing…' : '↻ Refresh'}</span>
        </button>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {loading ? (
        <div className="sb-card sb-loading">Loading platform statistics…</div>
      ) : (
        <>
          <section className="sb-la-panel">
            <div className="sb-la-panel-head">
              <h2>Platform Adoption ({totalStudents} Students)</h2>
            </div>
            <div className="sb-breakdown-list">
              {rows.map(({ meta, stat }) => (
                <div key={meta.key} className="sb-breakdown-row">
                  <div className="spread">
                    <span><b>{meta.name}</b> <small className="sb-muted">({meta.mode === 'sync' ? 'Auto-sync' : 'Profile link'})</small></span>
                    <b>{fmtNum(stat.linked)} linked ({totalStudents ? Math.round((stat.linked / totalStudents) * 100) : 0}%)</b>
                  </div>
                  <div className="sb-bar">
                    <span style={{ width: `${Math.max(stat.linked > 0 ? 3 : 0, (stat.linked / maxLinked) * 100)}%`, background: meta.color }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="sb-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Platform</th>
                    <th>Type</th>
                    <th>Linked</th>
                    <th>Synced</th>
                    <th>Pending</th>
                    <th>Errors</th>
                    <th>Total Solved / Contribs</th>
                    <th>Contests</th>
                    <th>Avg Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ meta, stat }) => (
                    <tr key={meta.key}>
                      <td><strong>{meta.name}</strong></td>
                      <td>
                        <span className={`sb-status ${meta.mode === 'sync' ? 'sb-status-synced' : 'sb-status-linked'}`}>
                          {meta.mode === 'sync' ? 'Auto-sync' : 'Link'}
                        </span>
                      </td>
                      <td><strong>{fmtNum(stat.linked)}</strong></td>
                      <td>{fmtNum(stat.synced)}</td>
                      <td>{fmtNum(stat.pending)}</td>
                      <td>{stat.errors > 0 ? <span className="sb-status sb-status-error">{stat.errors}</span> : '0'}</td>
                      <td>
                        {meta.key === 'github'
                          ? `${fmtNum(stat.totalContributions)} contribs`
                          : meta.key === 'hackerrank'
                            ? `${fmtNum(stat.totalStars)} stars · ${fmtNum(stat.totalBadges)} badges`
                            : fmtNum(stat.totalSolved)}
                      </td>
                      <td>{fmtNum(stat.totalContests)}</td>
                      <td>{stat.avgRating > 0 ? fmtNum(stat.avgRating) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
