import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum } from '../../student/studentConstants.js';
import '../../student/pages/student.css';

export default function HodReportsPage() {
  const { authorized, authorizedFetch } = useAuth();
  const [branch, setBranch] = useState('');
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await authorized('/hod/students');
      setBranch(res.branch);
      setSummary(res.summary);
      setSections(res.sections || []);
    } catch (err) {
      setError(err.message || 'Could not load department report summary.');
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

  const total = summary?.totalStudents || 0;
  const connectedPct = total ? Math.round(((summary?.connectedStudents || 0) / total) * 100) : 0;

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{branch ? `${branch} Department Reports` : 'Department Reports'}</h1>
          <p>Download placement-ready CSV reports and track coding profile adoption across sections.</p>
        </div>
        <div className="sb-compact-right">
          <button type="button" className="primary" onClick={exportCsv} disabled={!branch || !total}>
            ↓ Export {branch || 'Branch'} CSV
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {loading ? (
        <div className="sb-card sb-loading">Preparing department report…</div>
      ) : (
        <section className="sb-profile-top-grid">
          <article className="sb-card">
            <h2>Profile Connection Adoption</h2>
            <p className="sb-muted sb-mt">Share of {branch} students who have connected at least one coding platform.</p>
            <div className="sb-sync-metrics sb-mt">
              <div><strong>{fmtNum(total)}</strong><span>Total Students</span></div>
              <div><strong>{fmtNum(summary?.connectedStudents || 0)}</strong><span>Connected</span></div>
              <div><strong>{fmtNum(summary?.unconnectedStudents || 0)}</strong><span>Pending</span></div>
              <div><strong>{connectedPct}%</strong><span>Adoption Rate</span></div>
            </div>
            <div className="sb-bar sb-mt" style={{ height: 14 }}>
              <span style={{ width: `${Math.max(connectedPct > 0 ? 3 : 0, connectedPct)}%`, background: '#085840' }} />
            </div>
          </article>

          <article className="sb-card">
            <h2>Section Breakdown</h2>
            <p className="sb-muted sb-mt">Student distribution across sections in the {branch} department.</p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Section</th>
                    <th>Students</th>
                    <th>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {sections.map(sec => {
                    const cnt = summary?.sectionCounts?.[sec] ?? 0;
                    const share = total ? Math.round((cnt / total) * 100) : 0;
                    return (
                      <tr key={sec}>
                        <td><strong>Section {sec}</strong></td>
                        <td>{fmtNum(cnt)}</td>
                        <td>{share}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
