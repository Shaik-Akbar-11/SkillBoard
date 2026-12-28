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
  const [profile, setProfile] = useState(null);
  const [contestPage, setContestPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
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

  function toggleCard(key) {
    const next = selected === key ? null : key;
    setSelected(next);
    setContestPage(1);
    setParams(next ? { platform: next } : {});
    if (next) {
      requestAnimationFrame(() => {
        const el = document.getElementById('platform-detail-panel');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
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

  const connectedCount = PLATFORMS.filter(p => profile?.[p.key + 'Handle']).length;
  const activeMeta = selected ? PLATFORMS.find(p => p.key === selected) : null;
  const activeStats = activeMeta ? (profile?.platformStats?.[activeMeta.key] || {}) : null;
  const activeHandle = activeMeta ? profile?.[activeMeta.key + 'Handle'] : null;
  const activeContests = activeMeta ? (profile?.contests || []).filter(c => c.platform === activeMeta.key) : [];

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Active Platforms</h1>
          <p>{connectedCount}/{PLATFORMS.length} connected · Last synced {fmtDateTime(profile?.lastSyncedAt)} · Tap any card to open full data</p>
        </div>
        <div className="sb-compact-right">
          <Link className="secondary" to="/student/handles">Manage Handles</Link>
          <button type="button" className="primary" onClick={syncAll} disabled={syncing || connectedCount === 0}>
            {syncing ? 'Syncing…' : '↻ Sync All'}
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <div className="sb-active-grid">
        {PLATFORMS.map(meta => {
          const isSelected = selected === meta.key;
          const linked = Boolean(profile?.[meta.key + 'Handle']);
          return (
            <PlatformActiveCard
              key={meta.key}
              {...buildPlatformCardData(meta, profile, 'profile')}
              selected={isSelected}
              footerHint={
                isSelected
                  ? 'Showing full data below (tap to close)'
                  : linked
                    ? 'Tap to open full profile data ↓'
                    : 'Not connected — tap for connect link'
              }
              onClick={() => toggleCard(meta.key)}
            />
          );
        })}
      </div>

      {!activeMeta ? (
        <section className="sb-card sb-empty-state">
          <h3>Select a platform card to view full details</h3>
          <p className="sb-muted">
            Detailed stats, charts, badges, and contest logs only appear when you tap one of the cards above.
          </p>
        </section>
      ) : (
        <section
          id="platform-detail-panel"
          className="sb-card sb-detail-panel"
          style={{ borderTop: `5px solid ${activeMeta.color}` }}
        >
          <div className="spread">
            <div>
              <h2>{activeMeta.name} — Full Profile Data</h2>
              <p className="sb-muted">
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
                  </>
                ) : (
                  'This platform is not connected yet.'
                )}
              </p>
            </div>
            <div className="sb-hero-actions">
              <StatusBadge status={activeHandle ? activeStats.status || 'PENDING' : 'NOT_CONNECTED'} />
              <button type="button" className="secondary" onClick={() => toggleCard(activeMeta.key)}>Close ×</button>
            </div>
          </div>

          {activeStats.status === 'ERROR' && activeStats.errorMessage && (
            <p role="alert" className="error sb-mt">{activeStats.errorMessage}</p>
          )}

          {!activeHandle ? (
            <div className="sb-empty-state">
              <h3>Connect your {activeMeta.name} account</h3>
              <p className="sb-muted">
                Add your {activeMeta.name} username on the Profile editor to automatically track your stats and rank.
              </p>
              <div className="sb-hero-actions">
                <Link className="primary" to="/student/handles">Add {activeMeta.name} Handle</Link>
                {activeMeta.signupUrl && (
                  <a className="secondary" href={activeMeta.signupUrl} target="_blank" rel="noreferrer">
                    Open {activeMeta.name} ↗
                  </a>
                )}
              </div>
            </div>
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
      )}
    </main>
  );
}
