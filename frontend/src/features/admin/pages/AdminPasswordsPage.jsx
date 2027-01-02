import { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { validatePassword } from '../../auth/auth.validation.js';
import PasswordInput from '../../../components/common/PasswordInput.jsx';
import '../../student/pages/student.css';

export default function AdminPasswordsPage() {
  const { authorized } = useAuth();
  const [defaultPw, setDefaultPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [applyAll, setApplyAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function saveDefaultPassword(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    const invalid = validatePassword(defaultPw);
    if (invalid) { setError(invalid); return; }
    if (defaultPw !== confirmPw) { setError('Passwords do not match.'); return; }
    setBusy(true);
    try {
      const res = await authorized('/admin/settings/default-password', {
        method: 'POST',
        body: { newPassword: defaultPw, applyToAllStudents: applyAll },
      });
      setMessage(
        res.appliedToAll
          ? `Default password updated and applied to ${res.updatedStudents} student accounts.`
          : 'Default password updated for all newly imported students.'
      );
      setDefaultPw('');
      setConfirmPw('');
      setApplyAll(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Default Student Password</h1>
          <p>Control the common default password assigned to newly imported RVR &amp; JC student accounts.</p>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {message && <p role="status" className="sb-notice sb-banner">{message}</p>}

      <section className="sb-card" style={{ maxWidth: 760 }}>
        <h2>Update Common Password</h2>
        <p className="sb-muted sb-mt">
          Stored securely as a bcrypt hash — never as plaintext. Leave the checkbox unchecked to only affect newly imported students.
        </p>
        <form onSubmit={saveDefaultPassword} className="sb-stack sb-mt">
          <div className="sb-form-grid">
            <label className="field">
              New Common Password (min 8 chars)
              <PasswordInput
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className="input"
                value={defaultPw}
                onChange={e => setDefaultPw(e.target.value)}
              />
            </label>
            <label className="field">
              Confirm New Password
              <PasswordInput
                required
                minLength={8}
                maxLength={72}
                autoComplete="new-password"
                className="input"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
              />
            </label>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" checked={applyAll} onChange={e => setApplyAll(e.target.checked)} />
            Apply immediately to ALL existing student accounts (signs out active student sessions)
          </label>
          <div className="sb-hero-actions">
            <button type="submit" className="primary" disabled={busy}>
              {busy ? 'Updating…' : 'Update Default Password'}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
