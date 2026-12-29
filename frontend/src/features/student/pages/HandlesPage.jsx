import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import {
  AUTO_SYNC_PLATFORMS, PLATFORMS,
  classTag, fmtDateTime,
} from '../studentConstants.js';
import './student.css';

function StatusPill({ status, linked }) {
  if (!linked) return <span className="sb-status sb-status-not_connected">Not linked</span>;
  const s = (status || 'PENDING').toUpperCase();
  const label = {
    SYNCED: 'Synced',
    LINKED: 'Linked',
    PENDING: 'Pending sync',
    ERROR: 'Sync error',
  }[s] || s;
  return <span className={`sb-status sb-status-${s.toLowerCase()}`}>{label}</span>;
}

export default function HandlesPage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [editMode, setEditMode] = useState(false);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const hydrate = useCallback(p => {
    const next = {};
    for (const pl of PLATFORMS) {
      next[pl.key] = p?.[pl.key + 'Handle'] || '';
    }
    setForm(next);
  }, []);

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.getProfile();
      setProfile(res.profile);
      hydrate(res.profile);
    } catch (e) {
      setError(e.message || 'Could not load handles.');
    } finally {
      setLoading(false);
    }
  }, [api, hydrate]);

  useEffect(() => { load(); }, [load]);

  function resetHandlesAndFilters() {
    const hadEdits = PLATFORMS.some(p => (form[p.key] || '').trim() !== (profile?.[p.key + 'Handle'] || ''));
    const hadFilter = Boolean(query.trim()) || filter !== 'all';
    hydrate(profile);
    setQuery('');
    setFilter('all');
    setError('');
    if (hadEdits && hadFilter) {
      setNotice('Unsaved handle edits and filters were reset.');
    } else if (hadEdits) {
      setNotice('Unsaved handle edits reset to your saved handles.');
    } else if (hadFilter) {
      setNotice('Search and filter reset.');
    } else {
      setNotice('All fields are already reset.');
    }
  }

  async function saveAll(e) {
    if (e) e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      // Preserve academic identity managed by Admin/dataset.
      const payload = {
        rollNumber: profile?.rollNumber || '',
        branch: profile?.branch || '',
        section: profile?.section || '',
        year: profile?.year ?? null,
      };
      for (const pl of PLATFORMS) {
        payload[pl.key + 'Handle'] = (form[pl.key] || '').trim();
      }
      const res = await api.updateProfile(payload);
      setProfile(res.profile);
      hydrate(res.profile);
      setEditMode(false);
      setNotice('Handles saved! Connected platforms are now hidden — click "Edit Connected" anytime to change them.');
    } catch (err) {
      setError(err.message || 'Could not save handles.');
    } finally {
      setSaving(false);
    }
  }

  async function syncNow() {
    setError('');
    setNotice('');
    setSyncing(true);
    try {
      const res = await api.syncProfile();
      setProfile(res.profile);
      const errors = AUTO_SYNC_PLATFORMS
        .map(p => ({ name: p.name, s: res.profile?.platformStats?.[p.key] }))
        .filter(x => x.s?.status === 'ERROR');
      setNotice(
        errors.length
          ? `Synced with warnings: ${errors.map(x => `${x.name} (${x.s.errorMessage || 'failed'})`).join(', ')}`
          : 'All connected coding platforms synced successfully.'
      );
    } catch (err) {
      setError(err.message || 'Could not sync platforms right now.');
    } finally {
      setSyncing(false);
    }
  }

  if (loading) return <main className="sb-page"><div className="sb-card sb-loading">Loading coding handles…</div></main>;

  const savedConnected = PLATFORMS.filter(p => Boolean(profile?.[p.key + 'Handle'])).length;
  const unconnectedCount = PLATFORMS.length - savedConnected;
  const pendingChanges = PLATFORMS.some(p => (form[p.key] || '').trim() !== (profile?.[p.key + 'Handle'] || ''));

  const visible = PLATFORMS.filter(p => {
    const isSavedConnected = Boolean(profile?.[p.key + 'Handle']);
    // Hide already-connected platforms by default unless user enters Edit Connected mode.
    if (!editMode && isSavedConnected) return false;
    if (filter === 'sync' && p.mode !== 'sync') return false;
    if (filter === 'link' && p.mode !== 'link') return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      return p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Coding Handles</h1>
          <p>
            {profile?.rollNumber || 'No Roll No'} · {classTag(profile)} · Last synced {fmtDateTime(profile?.lastSyncedAt)}
          </p>
        </div>
        <div className="sb-compact-right">
          <span className="sb-stat-badge">
            <span>CONNECTED</span>
            <strong>{savedConnected}/{PLATFORMS.length}</strong>
          </span>
          <button
            type="button"
            className="secondary"
            aria-pressed={editMode}
            onClick={() => setEditMode(v => !v)}
          >
            {editMode ? 'Hide Connected' : `Edit Connected (${savedConnected})`}
          </button>
          <button type="button" className="primary" onClick={syncNow} disabled={syncing || savedConnected === 0}>
            {syncing ? 'Syncing…' : '↻ Sync Platforms'}
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <section className="sb-card sb-filter-bar" style={{ padding: '14px 20px' }}>
        <div className="sb-segmented" role="tablist" aria-label="Filter platforms">
          <button type="button" role="tab" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            {editMode ? `All (${PLATFORMS.length})` : `Available (${unconnectedCount})`}
          </button>
          <button type="button" role="tab" aria-pressed={filter === 'sync'} onClick={() => setFilter('sync')}>
            Auto-Sync
          </button>
          <button type="button" role="tab" aria-pressed={filter === 'link'} onClick={() => setFilter('link')}>
            Profile Links
          </button>
        </div>
        <div className="sb-filter-controls">
          <span className="sb-muted">Academic identity is managed by Admin.</span>
          <input
            className="input"
            type="search"
            placeholder="Search platform…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
      </section>

      <form onSubmit={saveAll} className="sb-stack">
        {visible.length === 0 ? (
          <section className="sb-card sb-empty-state">
            <h3>{!editMode && unconnectedCount === 0 ? 'All 12 coding platforms are connected!' : 'No platforms match this filter'}</h3>
            <p className="sb-muted">
              {!editMode && savedConnected > 0
                ? 'Already-connected handles are hidden to keep this page clean. Click "Edit Connected" to update any handle.'
                : 'Try clearing the search or switching the filter above.'}
            </p>
            {!editMode && savedConnected > 0 && (
              <div className="sb-hero-actions">
                <button type="button" className="primary" onClick={() => setEditMode(true)}>
                  Edit Connected ({savedConnected})
                </button>
                <Link className="secondary" to="/student/platforms">View Platforms →</Link>
              </div>
            )}
          </section>
        ) : (
          <div className="sb-handles-grid">
            {visible.map(p => {
              const val = form[p.key] || '';
              const savedHandle = profile?.[p.key + 'Handle'];
              const status = profile?.platformStats?.[p.key]?.status;
              return (
                <article key={p.key} className={'sb-handle-card' + (val.trim() ? ' linked' : '')} style={{ borderLeftColor: p.color }}>
                  <div className="spread">
                    <div className="sb-handle-title">
                      <span className="sb-mono-logo sm" style={{ background: p.color, color: '#fff' }}>{p.short}</span>
                      <div>
                        <h3>{p.name}</h3>
                        <small>{p.category} · {p.mode === 'sync' ? 'Live Auto-Sync' : 'Profile Link'}</small>
                      </div>
                    </div>
                    <StatusPill status={status} linked={Boolean(savedHandle)} />
                  </div>

                  <p className="sb-muted">{p.description}</p>

                  <label className="field">
                    Username / Handle
                    <div className="sb-handle-input-row">
                      <input
                        className="input"
                        placeholder={p.placeholder}
                        maxLength={40}
                        value={val}
                        onChange={e => setForm({ ...form, [p.key]: e.target.value })}
                      />
                      {val && (
                        <button
                          type="button"
                          className="sb-clear-btn"
                          aria-label={`Clear ${p.name} handle`}
                          onClick={() => setForm({ ...form, [p.key]: '' })}
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </label>

                  <div className="sb-handle-foot">
                    {val.trim() ? (
                      <a
                        href={p.urlPrefix + encodeURIComponent(val.trim())}
                        target="_blank"
                        rel="noreferrer"
                        className="sb-ext-link"
                      >
                        Verify @{val.trim()} ↗
                      </a>
                    ) : (
                      <a href={p.signupUrl} target="_blank" rel="noreferrer" className="sb-muted">
                        Open {p.name} ↗
                      </a>
                    )}
                    {savedHandle && p.mode === 'sync' && (
                      <Link className="sb-link-pill" to={`/student/platforms?platform=${p.key}`}>
                        View stats →
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {(visible.length > 0 || pendingChanges) && (
          <div className="sb-sticky-save">
            <div>
              <strong>{pendingChanges ? 'Unsaved handle changes' : `${savedConnected} connected · ${unconnectedCount} available`}</strong>
              <small className="sb-muted">
                {notice || 'Saved connected platforms hide automatically until you click Edit Connected.'}
              </small>
            </div>
            <div className="sb-hero-actions">
              <button
                type="button"
                className="secondary"
                onClick={resetHandlesAndFilters}
                disabled={saving || (!pendingChanges && !query.trim() && filter === 'all')}
              >
                Reset
              </button>
              <button type="submit" className="primary" disabled={saving || !pendingChanges}>
                {saving ? 'Saving…' : 'Save Handles'}
              </button>
            </div>
          </div>
        )}
      </form>
    </main>
  );
}
