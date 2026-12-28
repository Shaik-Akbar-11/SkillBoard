import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import { PLATFORMS, fmtDate, fmtDateTime, fmtNum } from '../studentConstants.js';
import RatingTrendChart from '../components/RatingTrendChart.jsx';
import PlatformActiveCard, { buildPlatformCardData } from '../components/PlatformActiveCard.jsx';
import PaginationBar from '../components/PaginationBar.jsx';
import './student.css';

const PLATFORM_CONTEST_PAGE_SIZE = 12;

function StatusBadge({ status }) {
  const s = (status || 'NOT_CONNECTED').toUpperCase();
  const label = {
    SYNCED: 'Synced',
    LINKED: 'Linked',
    PENDING: 'Pending sync',
    ERROR: 'Sync error',
    NOT_CONNECTED: 'Not connected',
  }[s] || s;
  return <span className={`sb-status sb-status-${s.toLowerCase()}`}>{label}</span>;
}

export default function PlatformsPage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);
  const [params, setParams] = useSearchParams();
  const initialParam = params.get('platform');

  // Do NOT show any platform's full data early — wait until student taps a card (or arrives with ?platform=key).
  const [selected, setSelected] = useState(
    initialParam && PLATFORMS.some(p => p.key === initialParam) ? initialParam : null
  );
  const [showAll, setShowAll] = useState(false);
  const [profile, setProfile] = useState(null);
  const [contestPage, setContestPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [editingHandle, setEditingHandle] = useState(false);
  const [savingHandle, setSavingHandle] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.getProfile();
      setProfile(res.profile);
    } catch (e) {
      setError(e.message || 'Could not load platform profiles.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  function closeDrawer() {
    setSelected(null);
    setContestPage(1);
    setHandleInput('');
    setEditingHandle(false);
    setParams({});
  }

  useEffect(() => {
    if (!selected) return undefined;
    function onKey(e) {
      if (e.key === 'Escape') closeDrawer();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  function toggleCard(key) {
    if (selected === key) {
      closeDrawer();
      return;
    }
    setSelected(key);
    setContestPage(1);
    setHandleInput(profile?.[key + 'Handle'] || '');
    setEditingHandle(false);
    setParams({ platform: key });
  }

  async function connectPlatform(e) {
    e.preventDefault();
    if (!activeMeta || !profile) return;
    const cleanHandle = handleInput.trim();
    if (!cleanHandle) {
      setError(`Enter your ${activeMeta.name} username.`);
      return;
    }
    setError('');
    setNotice('');
    setSavingHandle(true);
    try {
      const payload = {
        rollNumber: profile.rollNumber || '',
        branch: profile.branch || '',
        section: profile.section || '',
        year: profile.year || null,
        ...Object.fromEntries(PLATFORMS.map(p => [`${p.key}Handle`, profile[`${p.key}Handle`] || ''])),
        [`${activeMeta.key}Handle`]: cleanHandle,
      };
      const updated = await api.updateProfile(payload);
      setProfile(updated.profile);
      setEditingHandle(false);
      if (activeMeta.mode === 'link') {
        setNotice(`${activeMeta.name} profile (@${cleanHandle}) linked.`);
      } else {
        const synced = await api.syncProfile();
        setProfile(synced.profile);
        const st = synced.profile?.platformStats?.[activeMeta.key];
        if (st?.status === 'ERROR') {
          setNotice(`Handle saved, but sync returned a warning: ${st.errorMessage || 'Could not fetch stats yet.'}`);
        } else {
          setNotice(`${activeMeta.name} (@${cleanHandle}) connected and synced.`);
        }
      }
    } catch (err) {
      setError(err.message || `Could not connect ${activeMeta.name}.`);
    } finally {
      setSavingHandle(false);
    }
  }

  async function removePlatform() {
    if (!activeMeta || !profile) return;
    setError('');
    setNotice('');
    setSavingHandle(true);
    try {
      const payload = {
        rollNumber: profile.rollNumber || '',
        branch: profile.branch || '',
        section: profile.section || '',
        year: profile.year || null,
        ...Object.fromEntries(PLATFORMS.map(p => [`${p.key}Handle`, profile[`${p.key}Handle`] || ''])),
        [`${activeMeta.key}Handle`]: '',
      };
      const updated = await api.updateProfile(payload);
      setProfile(updated.profile);
      setHandleInput('');
      setEditingHandle(false);
      setNotice(`${activeMeta.name} disconnected.`);
    } catch (err) {
      setError(err.message || `Could not disconnect ${activeMeta.name}.`);
    } finally {
      setSavingHandle(false);
    }
  }

  async function syncAll() {
    setError('');
    setNotice('');
    setSyncing(true);
    try {
      const res = await api.syncProfile();
      setProfile(res.profile);
      const errors = PLATFORMS
        .map(p => ({ name: p.name, s: res.profile?.platformStats?.[p.key] }))
        .filter(x => x.s?.status === 'ERROR');
      setNotice(
        errors.length
          ? `Synced with warnings: ${errors.map(x => `${x.name} (${x.s.errorMessage || 'failed'})`).join(', ')}`
          : 'All connected platform data refreshed.'
      );
    } catch (e) {
      setError(e.message || 'Could not refresh platform profiles.');
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return <main className="sb-page"><div className="sb-card sb-loading">Loading platform profiles…</div></main>;
  }

  const connectedPlatforms = PLATFORMS.filter(p => Boolean(profile?.[p.key + 'Handle']));
  const connectedCount = connectedPlatforms.length;
  const visiblePlatforms = showAll || (selected && !connectedPlatforms.some(p => p.key === selected))
    ? PLATFORMS
    : connectedPlatforms;
  const activeMeta = selected ? PLATFORMS.find(p => p.key === selected) : null;
  const activeStats = activeMeta ? (profile?.platformStats?.[activeMeta.key] || {}) : null;
  const activeHandle = activeMeta ? profile?.[activeMeta.key + 'Handle'] : null;
  const activeContests = activeMeta ? (profile?.contests || []).filter(c => c.platform === activeMeta.key) : [];

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{showAll ? 'All Platforms' : 'Connected Platforms'}</h1>
          <p>{connectedCount}/{PLATFORMS.length} connected · Last synced {fmtDateTime(profile?.lastSyncedAt)} · Tap any card to open full data</p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Filter platforms">
            <button type="button" role="tab" aria-pressed={!showAll} onClick={() => setShowAll(false)}>
              Connected ({connectedCount})
            </button>
            <button type="button" role="tab" aria-pressed={showAll} onClick={() => setShowAll(true)}>
              All ({PLATFORMS.length})
            </button>
          </div>
          <Link className="secondary" to="/student/handles">Manage Handles</Link>
          <button type="button" className="primary" onClick={syncAll} disabled={syncing || connectedCount === 0}>
            {syncing ? 'Syncing…' : '↻ Sync All'}
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {visiblePlatforms.length === 0 ? (
        <section className="sb-empty-cta" aria-label="No platforms connected">
          <div className="sb-empty-cta-copy">
            <span className="sb-eyebrow">Get Started</span>
            <h2>No Coding Platforms Connected Yet</h2>
            <p>Connect your LeetCode, CodeChef, Codeforces, GeeksforGeeks, HackerRank, GitHub, or AtCoder handles to see your live platform cards here.</p>
          </div>
          <div className="sb-empty-cta-actions">
            <Link className="sb-cta-btn" to="/student/handles">+ Connect Coding Handles</Link>
            <button type="button" className="secondary" onClick={() => setShowAll(true)}>Browse All {PLATFORMS.length}</button>
          </div>
        </section>
      ) : (
        <div className="sb-active-grid">
          {visiblePlatforms.map(meta => {
            const isSelected = selected === meta.key;
            const linked = Boolean(profile?.[meta.key + 'Handle']);
            return (
              <PlatformActiveCard
                key={meta.key}
                {...buildPlatformCardData(meta, profile, 'profile')}
                selected={isSelected}
                footerHint={
                  linked
                    ? 'Tap to open full profile data ↗'
                    : 'Not connected — tap for connect link'
                }
                onClick={() => toggleCard(meta.key)}
              />
            );
          })}
        </div>
      )}

      {activeMeta && (
        <div
          className="sb-drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeMeta.name} full profile data`}
          onClick={closeDrawer}
        >
          <div className="sb-drawer-panel" onClick={e => e.stopPropagation()}>
            <div className="sb-drawer-head">
              <div className="sb-hero-identity">
                <div className="sb-hero-avatar" style={{ background: activeMeta.color, color: '#ffffff' }}>
                  {activeMeta.short}
                </div>
                <div className="sb-identity-copy">
                  <div className="spread" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    <span className="sb-eyebrow">Full Platform Data</span>
                    <StatusBadge status={activeHandle ? activeStats.status || 'PENDING' : 'NOT_CONNECTED'} />
                  </div>
                  <h2>{activeMeta.name}</h2>
                  <small className="sb-muted">
                    {activeHandle ? (
                      <>
                        <a
                          href={activeMeta.urlPrefix + encodeURIComponent(activeHandle)}
                          target="_blank"
                          rel="noreferrer"
                          className="sb-ext-link"
                        >
                          @{activeHandle} ↗
                        </a>
                        <span> · Last synced {fmtDateTime(activeStats.lastSyncedAt)}</span>
                        {' '}
                        <button
                          type="button"
                          className="sb-link-pill"
                          style={{ marginLeft: 6 }}
                          onClick={() => {
                            setHandleInput(activeHandle);
                            setEditingHandle(v => !v);
                          }}
                        >
                          {editingHandle ? 'Close Edit' : 'Edit Username'}
                        </button>
                      </>
                    ) : (
                      'This platform is not connected yet.'
                    )}
                  </small>
                </div>
              </div>
              <button type="button" className="sb-drawer-close" aria-label="Close platform details" onClick={closeDrawer}>×</button>
            </div>

            <div className="sb-drawer-body">
              {activeHandle && editingHandle && (
                <form className="sb-contact-card" onSubmit={connectPlatform} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div className="spread">
                    <span className="sb-eyebrow">Edit {activeMeta.name} Username</span>
                    <button type="button" className="sb-link-pill" onClick={() => setEditingHandle(false)}>Cancel</button>
                  </div>
                  <div className="sb-handle-input-row" style={{ flexWrap: 'wrap' }}>
                    <input
                      type="text"
                      className="input"
                      autoFocus
                      required
                      style={{ flex: '1 1 220px' }}
                      placeholder={activeMeta.placeholder || `your ${activeMeta.key} username`}
                      value={handleInput}
                      onChange={e => setHandleInput(e.target.value)}
                    />
                    <button type="submit" className="primary" disabled={savingHandle || !handleInput.trim()}>
                      {savingHandle ? 'Saving…' : (activeMeta.mode === 'link' ? 'Save' : 'Save & Sync')}
                    </button>
                    <button type="button" className="secondary" disabled={savingHandle} onClick={removePlatform}>
                      Remove
                    </button>
                  </div>
                </form>
              )}

              <section className="sb-card" style={{ borderTop: `5px solid ${activeMeta.color}` }}>

          {activeStats.status === 'ERROR' && activeStats.errorMessage && (
            <p role="alert" className="error sb-mt">{activeStats.errorMessage}</p>
          )}

          {!activeHandle ? (
            <form className="sb-empty-state" onSubmit={connectPlatform} style={{ alignItems: 'stretch', textAlign: 'left' }}>
              <h3>Connect {activeMeta.name}</h3>
              <p className="sb-muted">
                Just enter your {activeMeta.name} username below — no full URL needed.
              </p>
              <label className="field">
                {activeMeta.name} Username
                <input
                  type="text"
                  className="input"
                  autoFocus
                  required
                  placeholder={activeMeta.placeholder || `your ${activeMeta.key} username`}
                  value={handleInput}
                  onChange={e => setHandleInput(e.target.value)}
                />
              </label>
              {error && <p role="alert" className="error">{error}</p>}
              <div className="sb-hero-actions">
                <button type="submit" className="primary" disabled={savingHandle || !handleInput.trim()}>
                  {savingHandle
                    ? (activeMeta.mode === 'link' ? 'Saving…' : 'Connecting & syncing…')
                    : (activeMeta.mode === 'link' ? `Connect ${activeMeta.name}` : `Connect & Sync ${activeMeta.name}`)}
                </button>
                {activeMeta.signupUrl && (
                  <a className="secondary" href={activeMeta.signupUrl} target="_blank" rel="noreferrer">
                    Open {activeMeta.name} ↗
                  </a>
                )}
              </div>
            </form>
          ) : activeMeta.mode === 'link' ? (
            <div className="sb-empty-state">
              <h3>{activeMeta.name} profile linked</h3>
              <p className="sb-muted">{activeMeta.description}</p>
              <div className="sb-hero-actions">
                <a className="primary" href={activeMeta.urlPrefix + encodeURIComponent(activeHandle)} target="_blank" rel="noreferrer">
                  Open @{activeHandle} on {activeMeta.name} ↗
                </a>
                <Link className="secondary" to="/student/handles">Edit Handle</Link>
              </div>
            </div>
          ) : activeMeta.key === 'github' ? (
            <dl className="sb-stat-strip">
              <div><dt>Public Repos</dt><dd>{fmtNum(activeStats.repos)}</dd></div>
              <div><dt>Total Stars</dt><dd>{fmtNum(activeStats.stars)}</dd></div>
              <div><dt>Followers</dt><dd>{fmtNum(activeStats.followers)}</dd></div>
              <div><dt>Recent Commits</dt><dd>{fmtNum(activeStats.recentCommits)}</dd></div>
              <div><dt>Contributions</dt><dd>{fmtNum(activeStats.contributions)}</dd></div>
              <div><dt>Active Days</dt><dd>{fmtNum(activeStats.activeDays)}</dd></div>
              <div><dt>Current Streak</dt><dd>{fmtNum(activeStats.currentStreak)}d</dd></div>
              <div><dt>Max Streak</dt><dd>{fmtNum(activeStats.maxStreak)}d</dd></div>
            </dl>
          ) : activeMeta.key === 'hackerrank' ? (
            <>
              <dl className="sb-stat-strip">
                <div><dt>Total Stars</dt><dd>{fmtNum(activeStats.stars)} ★</dd></div>
                <div><dt>Badges Earned</dt><dd>{fmtNum(activeStats.badgesCount)}</dd></div>
                <div><dt>Challenges Solved</dt><dd>{fmtNum(activeStats.totalSolved)}</dd></div>
                <div><dt>Status</dt><dd>{activeStats.rankLabel || 'Active'}</dd></div>
              </dl>
              <h3>Skill Badges ({(activeStats.badges || []).length})</h3>
              {(activeStats.badges || []).length === 0 ? (
                <div className="sb-empty-inline sb-mt">No earned badges reported yet for @{activeHandle}.</div>
              ) : (
                <div className="sb-badge-grid">
                  {activeStats.badges.map((b, i) => (
                    <div className="sb-badge-tile" key={b.name + i}>
                      <div>
                        <b>{b.name}</b>
                        <small className="sb-muted">{fmtNum(b.solved || 0)} solved</small>
                      </div>
                      <span>{'★'.repeat(Math.min(5, b.stars || 0))}{'☆'.repeat(Math.max(0, 5 - (b.stars || 0)))}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : activeMeta.key === 'gfg' ? (
            <>
              <dl className="sb-stat-strip">
                <div><dt>Total Solved</dt><dd>{fmtNum(activeStats.totalSolved)}</dd></div>
                <div><dt>Coding Score</dt><dd>{fmtNum(activeStats.codingScore)}</dd></div>
                <div><dt>Institute Rank</dt><dd>{activeStats.rankLabel || '—'}</dd></div>
                <div><dt>Current Streak</dt><dd>{fmtNum(activeStats.currentStreak)}d</dd></div>
                <div><dt>Max Streak</dt><dd>{fmtNum(activeStats.maxStreak)}d</dd></div>
              </dl>
              <div className="sb-difficulty-box">
                <h3>Difficulty Breakdown</h3>
                <div className="sb-diff-grid">
                  {[
                    ['School', activeStats.schoolSolved || 0, '#64748b'],
                    ['Basic', activeStats.basicSolved || 0, '#0ea5e9'],
                    ['Easy', activeStats.easySolved || 0, '#16a34a'],
                    ['Medium', activeStats.mediumSolved || 0, '#e99820'],
                    ['Hard', activeStats.hardSolved || 0, '#d64550'],
                  ].map(([lbl, cnt, clr]) => (
                    <div key={lbl}>
                      <div className="spread"><span>{lbl}</span><b>{cnt}</b></div>
                      <div className="sb-bar">
                        <span style={{ width: `${Math.min(100, (cnt / Math.max(1, activeStats.totalSolved)) * 100)}%`, background: clr }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              <dl className="sb-stat-strip">
                <div><dt>Total Solved</dt><dd>{fmtNum(activeStats.totalSolved)}</dd></div>
                <div><dt>Current Rating</dt><dd>{fmtNum(activeStats.currentRating)}</dd></div>
                <div><dt>Highest Rating</dt><dd>{fmtNum(activeStats.maxRating)}</dd></div>
                <div><dt>Rank / Tier</dt><dd>{activeStats.rankLabel || '—'}</dd></div>
                <div><dt>Contests Attended</dt><dd>{fmtNum(activeStats.contestsAttended)}</dd></div>
                <div><dt>Active Days</dt><dd>{fmtNum(activeStats.activeDays)}</dd></div>
                <div><dt>Current Streak</dt><dd>{fmtNum(activeStats.currentStreak)}d</dd></div>
                <div><dt>Max Streak</dt><dd>{fmtNum(activeStats.maxStreak)}d</dd></div>
              </dl>

              {activeMeta.key === 'leetcode' && (activeStats.easySolved > 0 || activeStats.mediumSolved > 0 || activeStats.hardSolved > 0) && (
                <div className="sb-difficulty-box">
                  <h3>Problem Difficulty Breakdown</h3>
                  <div className="sb-diff-grid">
                    <div>
                      <div className="spread"><span>Easy</span><b>{activeStats.easySolved} ({Math.round((activeStats.easySolved / Math.max(1, activeStats.totalSolved)) * 100)}%)</b></div>
                      <div className="sb-bar"><span style={{ width: `${Math.min(100, (activeStats.easySolved / Math.max(1, activeStats.totalSolved)) * 100)}%`, background: '#16af68' }} /></div>
                    </div>
                    <div>
                      <div className="spread"><span>Medium</span><b>{activeStats.mediumSolved} ({Math.round((activeStats.mediumSolved / Math.max(1, activeStats.totalSolved)) * 100)}%)</b></div>
                      <div className="sb-bar"><span style={{ width: `${Math.min(100, (activeStats.mediumSolved / Math.max(1, activeStats.totalSolved)) * 100)}%`, background: '#e99820' }} /></div>
                    </div>
                    <div>
                      <div className="spread"><span>Hard</span><b>{activeStats.hardSolved} ({Math.round((activeStats.hardSolved / Math.max(1, activeStats.totalSolved)) * 100)}%)</b></div>
                      <div className="sb-bar"><span style={{ width: `${Math.min(100, (activeStats.hardSolved / Math.max(1, activeStats.totalSolved)) * 100)}%`, background: '#d64550' }} /></div>
                    </div>
                  </div>
                </div>
              )}

              <RatingTrendChart title={`${activeMeta.name} Rating Progression`} series={activeContests} color={activeMeta.color} />

              <div className="sb-section-head sb-mt">
                <h3>All {activeMeta.name} Contests ({activeContests.length})</h3>
                <Link className="sb-link-pill" to={`/student/contests?platform=${activeMeta.key}`}>Open Contest Leaderboard →</Link>
              </div>

              {activeContests.length === 0 ? (
                <div className="sb-empty-inline sb-mt">No rated contests recorded yet for @{activeHandle}.</div>
              ) : (
                <>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Contest Name</th>
                        <th>Date</th>
                        <th>Rank</th>
                        <th>Rating</th>
                        <th>Change</th>
                        <th>Solved</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeContests
                        .slice((contestPage - 1) * PLATFORM_CONTEST_PAGE_SIZE, contestPage * PLATFORM_CONTEST_PAGE_SIZE)
                        .map((c, idx) => {
                          const absIdx = (contestPage - 1) * PLATFORM_CONTEST_PAGE_SIZE + idx;
                          return (
                            <tr key={c.contestId ? `${c.platform}-${c.contestId}-${absIdx}` : absIdx}>
                              <td>{absIdx + 1}</td>
                              <td>{c.contestName}</td>
                              <td>{fmtDate(c.contestDate)}</td>
                              <td>{c.rank > 0 ? '#' + c.rank : '—'}</td>
                              <td>{c.rating > 0 ? c.rating : '—'}</td>
                              <td className={c.ratingChange > 0 ? 'sb-pos' : c.ratingChange < 0 ? 'sb-neg' : ''}>
                                {c.ratingChange > 0 ? '+' + c.ratingChange : c.ratingChange}
                              </td>
                              <td>{c.problemsSolved > 0 ? c.problemsSolved : '—'}</td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={contestPage}
                  totalItems={activeContests.length}
                  pageSize={PLATFORM_CONTEST_PAGE_SIZE}
                  onPageChange={setContestPage}
                  itemLabel="contests"
                />
                </>
              )}
            </>
          )}
              </section>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
