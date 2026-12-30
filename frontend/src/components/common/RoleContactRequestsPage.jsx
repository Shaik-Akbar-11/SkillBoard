import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { fmtDateTime } from '../../features/student/studentConstants.js';
import '../../features/student/pages/student.css';

const STATUS_BADGE = {
  OPEN: 'sb-status-pending',
  IN_PROGRESS: 'sb-status-linked',
  RESOLVED: 'sb-status-synced',
};

export default function RoleContactRequestsPage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { authorized } = useAuth();
  const prefix = isAdmin ? '/admin' : '/hod';

  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const res = await authorized(`${prefix}/contact-requests${qs}`);
      setRequests(res.requests || []);
    } catch (err) {
      setError(err.message || 'Could not load contact requests.');
    } finally {
      setLoading(false);
    }
  }, [authorized, prefix, statusFilter]);

  useEffect(() => { load(); }, [load]);

  async function updateRequest(id, status) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const res = await authorized(`${prefix}/contact-requests/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: { status, adminNote: notes[id] },
      });
      setRequests(prev => prev.map(r => (r.id === id ? res.request : r)));
      setNotice(`Request marked as ${status.replace('_', ' ')}.`);
    } catch (err) {
      setError(err.message || 'Could not update request.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Contact Requests</h1>
          <p>{isAdmin ? 'Student support & account requests across all departments.' : 'Student requests strictly from your department.'}</p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist">
            {[
              ['', 'All'],
              ['OPEN', 'Open'],
              ['IN_PROGRESS', 'In Progress'],
              ['RESOLVED', 'Resolved'],
            ].map(([val, lbl]) => (
              <button key={val || 'all'} type="button" role="tab" aria-pressed={statusFilter === val} onClick={() => setStatusFilter(val)}>
                {lbl}
              </button>
            ))}
          </div>
          <button type="button" className="secondary" onClick={load}>↻ Refresh</button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {loading ? (
        <div className="sb-card sb-loading">Loading requests…</div>
      ) : requests.length === 0 ? (
        <section className="sb-card sb-empty-state">
          <h3>No contact requests found</h3>
          <p className="sb-muted">Student requests submitted from their portal will appear here.</p>
        </section>
      ) : (
        <div className="sb-showcase-grid">
          {requests.map(r => (
            <article key={r.id} className="sb-showcase-card">
              <div className="spread">
                <span className={`sb-status ${STATUS_BADGE[r.status] || 'sb-status-pending'}`}>
                  {r.status.replace('_', ' ')}
                </span>
                <small className="sb-muted">{fmtDateTime(r.createdAt)}</small>
              </div>
              <h3>{r.subject}</h3>
              <small className="sb-ach-meta">
                {r.fullName}{r.rollNumber ? ` · ${r.rollNumber}` : ''}{r.branch ? ` · ${r.branch}` : ''}{r.section ? `/${r.section}` : ''}
              </small>
              <p className="sb-muted">{r.message}</p>
              <label className="field">
                Reply / Resolution Note
                <input
                  className="input"
                  placeholder="Add an internal note or reply…"
                  value={notes[r.id] ?? r.adminNote ?? ''}
                  onChange={e => setNotes({ ...notes, [r.id]: e.target.value })}
                />
              </label>
              <div className="sb-showcase-foot">
                <div className="sb-hero-actions" style={{ gap: 6 }}>
                  <button type="button" className="sb-link-pill" disabled={busyId === r.id} onClick={() => updateRequest(r.id, 'IN_PROGRESS')}>
                    Mark In Progress
                  </button>
                  <button type="button" className="sb-link-pill" disabled={busyId === r.id} onClick={() => updateRequest(r.id, 'RESOLVED')}>
                    Resolve
                  </button>
                </div>
                {r.resolvedBy && <small className="sb-muted">By {r.resolvedBy}</small>}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
