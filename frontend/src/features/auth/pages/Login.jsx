import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { roleHome } from '../auth.validation.js';
import { SessionGate } from '../../../routes/ProtectedRoute.jsx';

export default function Login() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await login({ identifier: identifier.trim(), password });
      navigate(roleHome(result.user.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SessionGate>
      {status === 'authenticated' ? (
        <Navigate to={roleHome(user.role)} replace />
      ) : (
        <main className="mx-auto max-w-lg px-6 py-10">
          <section className="mx-auto w-full max-w-md rounded-2xl border bg-white p-7 shadow-sm sm:p-10">
            <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
            <p className="mt-2 text-slate-500">
              <b>RVR &amp; JC College of Engineering</b> — Students: use your <b>Roll Number</b>. HOD / Admin: use your email address.
            </p>
            <form className="mt-8 space-y-5" onSubmit={submit}>
              <label className="field">
                Roll Number or Email
                <input
                  type="text"
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  className="input"
                  placeholder="e.g. 24B11IT094 or admin@college.edu"
                />
              </label>
              <label className="field">
                Password
                <input
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={72}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input"
                />
              </label>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="primary w-full" disabled={busy}>
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            <p className="mt-6 border-t pt-5 text-sm text-slate-600">
              New student? <Link to="/register" className="font-semibold text-blue-700">Create an account</Link>
            </p>
          </section>
        </main>
      )}
    </SessionGate>
  );
}
