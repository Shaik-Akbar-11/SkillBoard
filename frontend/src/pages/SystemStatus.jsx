import { useEffect, useState } from 'react';
import { getHealth } from '../services/apiClient.js';

const states = {
  checking: ['Checking', 'bg-amber-100 text-amber-900'],
  online: ['Connected', 'bg-emerald-100 text-emerald-800'],
  offline: ['Not connected', 'bg-rose-100 text-rose-800'],
  unavailable: ['Unavailable', 'bg-rose-100 text-rose-800'],
  unknown: ['Unknown', 'bg-slate-100 text-slate-600'],
};

function Service({ name, detail, state }) {
  const [label, style] = states[state];
  return <div className="flex flex-wrap items-center justify-between gap-4 py-5">
    <div><h2 className="font-semibold text-slate-900">{name}</h2><p className="mt-1 text-sm text-slate-500">{detail}</p></div>
    <span className={'rounded-full px-3 py-1 text-sm font-medium ' + style}>{label}</span>
  </div>;
}
export default function SystemStatus() {
  const [health, setHealth] = useState({ backend: 'checking', database: 'checking' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    getHealth({ baseUrl: import.meta.env.VITE_API_URL || '/api/v1' })
      .then(result => { if (active) setHealth(result); });
    return () => { active = false; };
  }, [attempt]);
  const check = () => { setHealth({ backend: 'checking', database: 'checking' }); setAttempt(value => value + 1); };
  return <main className="board split">
      <div>
        <p className="eyebrow">SkillBoard services</p>
        <h1>System status</h1>
        <p>Check whether SkillBoard can reach the services that power your workspace.</p>
      </div>
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Connection status" aria-live="polite">
        <div className="divide-y divide-slate-100">
          <Service name="Web app" detail="SkillBoard in this browser" state="online" />
          <Service name="Application server" detail="Sign-in and dashboard access" state={health.backend} />
          <Service name="PostgreSQL" detail="Supabase database connectivity" state={health.database} />
        </div>
        <button type="button" className="primary mt-4" onClick={check} disabled={health.backend === 'checking'}>Check connections</button>
        {health.backend === 'unavailable' && <p className="mt-4 text-sm text-slate-600">Check your connection and try again.</p>}
        {health.database === 'offline' && <p className="mt-4 text-sm text-slate-600">The server is responding, but the database is offline. Contact your administrator.</p>}
      </section>
    </main>;
}

