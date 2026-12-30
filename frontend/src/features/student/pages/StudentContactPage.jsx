import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtDateTime } from '../studentConstants.js';
import { REQUEST_AREAS, getRequestArea } from '../../../components/common/requestCategories.js';
import './student.css';

const STATUS_BADGE = {
  OPEN: 'sb-status-pending',
  IN_PROGRESS: 'sb-status-linked',
  RESOLVED: 'sb-status-synced',
};

export default function StudentContactPage() {
  const { authorized } = useAuth();
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ category: 'GENERAL', subject: '', message: '' });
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
      setForm({ category: 'GENERAL', subject: '', message: '' });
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
          <p>Reach your department HOD or SkillBoard Admin for infrastructure, subjects, placements, profile updates, or technical support.</p>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <section className="sb-card">
        <h2>New Request</h2>
        <form className="sb-profile-split-form sb-mt" onSubmit={submit}>
          <div className="field">
            Area / Category *
            <div className="sb-area-pills" role="radiogroup" aria-label="Request area">
              {REQUEST_AREAS.map(area => {
                const active = form.category === area.value;
                return (
                  <button
                    key={area.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`sb-area-pill sb-req-cat-${area.tone}${active ? ' active' : ''}`}
                    onClick={() => setForm({ ...form, category: area.value })}
                  >
                    {area.label}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="field">
            Subject *
            <input className="input" required minLength={3} maxLength={140} placeholder="e.g. Lab projector issue / Placement eligibility query" value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} />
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
            {requests.map(r => {
              const area = getRequestArea(r.category);
              return (
                <article key={r.id} className="sb-showcase-card sb-showcase-compact">
                  <div className="spread">
                    <div className="sb-req-badges">
                      <span className={`sb-status ${STATUS_BADGE[r.status] || 'sb-status-pending'}`}>{r.status.replace('_', ' ')}</span>
                      <span className={`sb-req-cat sb-req-cat-${area.tone}`}>{area.label}</span>
                    </div>
                    <small className="sb-muted">{fmtDateTime(r.createdAt)}</small>
                  </div>
                  <b>{r.subject}</b>
                  <p className="sb-muted">{r.message}</p>
                  {r.adminNote && <small className="sb-ach-meta">Reply: {r.adminNote}</small>}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
