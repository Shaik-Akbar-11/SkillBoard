import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { roleHome } from '../auth.validation.js';
import { SessionGate } from '../../../routes/ProtectedRoute.jsx';
import PasswordInput from '../../../components/common/PasswordInput.jsx';

const ROLE_TABS = [
  {
    key: 'STUDENT',
    label: 'Student',
    fieldLabel: 'Roll Number',
    inputType: 'text',
    placeholder: 'e.g. Y24CM001 or 24B11IT094',
    hint: 'Sign in with your RVR & JC Roll Number and password.',
  },
  {
    key: 'HOD',
    label: 'HOD / Staff',
    fieldLabel: 'HOD / Faculty Email',
    inputType: 'email',
    placeholder: 'e.g. csm.hod@rvrjc.edu',
    hint: 'Sign in with your department HOD, Deputy HOD, or Faculty email created by Admin.',
  },
  {
    key: 'ADMIN',
    label: 'Admin',
    fieldLabel: 'Admin Email Address',
    inputType: 'email',
    placeholder: 'e.g. admin@rvrjc.edu',
    hint: 'Sign in with the college Administrator email and password.',
  },
];

export default function Login() {
  const { status, user, login } = useAuth();
  const navigate = useNavigate();
  const [roleTab, setRoleTab] = useState('STUDENT');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const active = ROLE_TABS.find(t => t.key === roleTab) || ROLE_TABS[0];

  function selectRole(nextKey) {
    setRoleTab(nextKey);
    setIdentifier('');
    setPassword('');
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await login({ identifier: identifier.trim(), password, role: roleTab });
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
        <main className="mx-auto w-full max-w-lg px-5 py-3">
          <section className="mx-auto w-full max-w-md rounded-2xl border bg-white p-6 shadow-sm sm:p-7">
            <p className="text-xs font-extrabold uppercase tracking-widest text-sky-800">
              RVR &amp; JC College of Engineering
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Sign in</h1>

            <div
              className="mt-4 grid grid-cols-3 gap-1.5 rounded-full bg-sky-50 p-1"
              role="tablist"
              aria-label="Select sign-in role"
            >
              {ROLE_TABS.map(tab => {
                const selected = roleTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-pressed={selected}
                    onClick={() => selectRole(tab.key)}
                    className={`rounded-full px-3 py-1.5 text-sm font-bold transition ${
                      selected
                        ? 'bg-[#061b3d] text-white shadow-sm'
                        : 'text-[#16304d] hover:bg-sky-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-sm text-slate-600">{active.hint}</p>

            <form className="mt-4 space-y-3.5" onSubmit={submit}>
              <label className="field">
                {active.fieldLabel}
                <input
                  type={active.inputType}
                  autoComplete="username"
                  required
                  maxLength={254}
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  className="input !py-2.5"
                  placeholder={active.placeholder}
                />
              </label>
              <label className="field">
                Password
                <PasswordInput
                  autoComplete="current-password"
                  required
                  maxLength={72}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="input !py-2.5"
                  placeholder="Enter your password"
                />
              </label>
              {error && <p className="error" role="alert">{error}</p>}
              <button className="primary w-full !py-2.5" disabled={busy}>
                {busy ? 'Signing in…' : `Sign in as ${active.label}`}
              </button>
            </form>

            <p className="mt-4 border-t pt-3.5 text-xs leading-relaxed text-slate-600">
              Accounts are issued by your college administrator. Contact your HOD or Admin if you need access or a password reset.
            </p>
          </section>
        </main>
      )}
    </SessionGate>
  );
}
