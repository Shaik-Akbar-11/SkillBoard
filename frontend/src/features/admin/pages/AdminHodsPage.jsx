import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { validatePassword } from '../../auth/auth.validation.js';
import { BRANCHES } from '../../student/studentConstants.js';
import PasswordInput from '../../../components/common/PasswordInput.jsx';
import '../../student/pages/student.css';

export default function AdminHodsPage() {
  const { authorized } = useAuth();
  const [hods, setHods] = useState([]);
  const [availableBranches, setAvailableBranches] = useState([]);
  const [form, setForm] = useState({ fullName: '', email: '', branch: 'CSM', password: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, deptRes] = await Promise.all([
        authorized('/admin/overview'),
        authorized('/admin/departments').catch(() => ({ departments: [] })),
      ]);
      setHods(res.hods || []);
      if (deptRes?.departments) setAvailableBranches(deptRes.departments.map(d => d.code));
    } catch (err) {
      setError(err.message || 'Could not load HOD accounts.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { load(); }, [load]);

  async function submitHod(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    const invalid = validatePassword(form.password);
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    try {
      const result = await authorized('/admin/hods', {
        method: 'POST',
        body: { ...form, email: form.email.trim(), fullName: form.fullName.trim(), branch: form.branch },
      });
      setMessage(`HOD account created for ${result.email} (Branch: ${result.branch}).`);
      setForm({ fullName: '', email: '', branch: 'CSM', password: '' });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function reassignBranch(hodId, nextBranch) {
    if (!nextBranch) return;
    setMessage('');
    setError('');
    try {
      await authorized(`/admin/hods/${encodeURIComponent(hodId)}/branch`, {
        method: 'PUT',
        body: { branch: nextBranch },
      });
      setMessage(`HOD branch updated to ${nextBranch}.`);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  const branchChoices = Array.from(new Set([...availableBranches, ...BRANCHES])).sort();

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Department HODs</h1>
          <p>Each HOD strictly sees only the students belonging to their assigned branch.</p>
        </div>
        <div className="sb-compact-right">
          <span className="sb-stat-badge">
            <span>TOTAL HODs</span>
            <strong>{hods.length}</strong>
          </span>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {message && <p role="status" className="sb-notice sb-banner">{message}</p>}

      <section className="sb-profile-top-grid">
        <article className="sb-card">
          <h2>Create HOD Account</h2>
          <p className="sb-muted sb-mt">Assign a branch so the HOD automatically receives that department’s student roster.</p>
          <form onSubmit={submitHod} className="sb-form-grid sb-mt">
            <label className="field">Full Name<input className="input" required minLength={2} maxLength={100} {...field('fullName')} placeholder="e.g. Dr. Ramesh Babu" /></label>
            <label className="field">Email Address<input className="input" type="email" required maxLength={254} {...field('email')} placeholder="e.g. csm.hod@rvrjc.edu" /></label>
            <label className="field">
              Assigned Branch
              <select className="input" value={form.branch} onChange={e => setForm({ ...form, branch: e.target.value })}>
                {branchChoices.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </label>
            <label className="field">
              Initial Password (min 8 chars)
              <PasswordInput className="input" minLength={8} maxLength={72} required autoComplete="new-password" {...field('password')} />
            </label>
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="submit" className="primary" disabled={busy}>
                {busy ? 'Creating…' : '+ Create HOD Account'}
              </button>
            </div>
          </form>
        </article>

        <article className="sb-card">
          <h2>Existing HOD Accounts ({hods.length})</h2>
          {loading ? (
            <div className="sb-loading">Loading HOD accounts…</div>
          ) : hods.length === 0 ? (
            <div className="sb-empty-state">
              <h3>No HOD accounts created yet</h3>
              <p className="sb-muted">Use the form on the left to create your first department HOD (e.g., CSM).</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Assigned Branch</th>
                  </tr>
                </thead>
                <tbody>
                  {hods.map(h => (
                    <tr key={h.id}>
                      <td><strong>{h.fullName}</strong></td>
                      <td>{h.email}</td>
                      <td>
                        <select
                          className="input"
                          style={{ padding: '6px 10px', minWidth: 120, fontSize: 13 }}
                          value={h.branch || ''}
                          onChange={e => reassignBranch(h.id, e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {branchChoices.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
