import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtDateTime } from '../studentConstants.js';
import './student.css';

const STATUS_BADGE = {
  OPEN: 'sb-status-pending',
  IN_PROGRESS: 'sb-status-linked',
  RESOLVED: 'sb-status-synced',
};

export default function StudentContactPage() {
  const { authorized } = useAuth();
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await authorized('/student/contact-requests');
      setRequests(res.requests || []);
    } catch (err) {
      setError(err.message || 'Could not load your requests.');
    }
  }, [authorized]);

  useEffect(() => { load(); }, [load]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await authorized('/student/contact-requests', { method: 'POST', body: form });
      setRequests(prev => [res.request, ...prev]);
      setForm({ subject: '', message: '' });
      setNotice('Your request was sent to your HOD and Admin.');
    } catch (err) {
      setError(err.message || 'Could not send request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Contact Requests</h1>
          <p>Reach your department HOD or SkillBoard Admin for profile corrections, handle issues, or support.</p>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <section className="sb-card">
        <h2>New Request</h2>
        <form className="sb-profile-split-form sb-mt" onSubmit={submit}>
          <label className="field">
            Subject *
            <input className="input" required minLength={3} maxLength={140} placeholder="e.g. Correct my section or roll number" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
          </label>
          <label className="field">
            Message *
            <textarea className="input" rows={4} required minLength={5} maxLength={1500} placeholder="Describe your request clearly…" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} />
          </label>
          <div className="sb-form-actions">
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Sending…' : 'Submit Request'}</button>
          </div>
        </form>
      </section>

      {requests.length > 0 && (
        <section className="sb-card">
          <h2>Your Requests ({requests.length})</h2>
          <div className="sb-showcase-grid sb-mt">
            {requests.map(r => (
              <article key={r.id} className="sb-showcase-card sb-showcase-compact">
                <div className="spread">
                  <span className={`sb-status ${STATUS_BADGE[r.status] || 'sb-status-pending'}`}>{r.status.replace('_', ' ')}</span>
                  <small className="sb-muted">{fmtDateTime(r.createdAt)}</small>
                </div>
                <b>{r.subject}</b>
                <p className="sb-muted">{r.message}</p>
                {r.adminNote && <small className="sb-ach-meta">Reply: {r.adminNote}</small>}
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
