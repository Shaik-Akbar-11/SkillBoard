import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import { classTag, fmtDate, fmtNum, initialsOf, platformMeta } from '../studentConstants.js';
import PaginationBar from '../components/PaginationBar.jsx';
import './student.css';

const COMPARE_TABS = [
  { key: 'platform', label: 'Platform-wise Comparison' },
  { key: 'contest', label: 'Contest-wise Comparison' },
  { key: 'github', label: 'GitHub-wise Comparison' },
];

const PEERS_PER_PAGE = 6;
const SHARED_PER_PAGE = 8;

function MetricBarRow({ metric, meName, oppName }) {
  const max = Math.max(1, metric.me, metric.opponent);
  const mePct = Math.max(metric.me > 0 ? 4 : 0, (metric.me / max) * 100);
  const oppPct = Math.max(metric.opponent > 0 ? 4 : 0, (metric.opponent / max) * 100);
  const meWins = metric.me !== metric.opponent && (metric.lowerIsBetter ? metric.me < metric.opponent : metric.me > metric.opponent);
  const oppWins = metric.me !== metric.opponent && !meWins;

  return (
    <div className="sb-compare-row">
      <div className="sb-compare-val sb-right">
        <strong className={meWins ? 'sb-pos' : ''}>{fmtNum(metric.me)}</strong>
        <div className="sb-bar sb-bar-rev"><span style={{ width: `${mePct}%`, background: meWins ? '#085840' : '#126597' }} /></div>
      </div>
      <div className="sb-compare-label">
        <span>{metric.label}</span>
        <small className={metric.diff > 0 ? 'sb-pos' : metric.diff < 0 ? 'sb-neg' : 'sb-muted'}>
          {metric.diff === 0 ? 'Tie' : `${metric.diff > 0 ? '+' : ''}${fmtNum(metric.diff)}`}
        </small>
      </div>
      <div className="sb-compare-val">
        <strong className={oppWins ? 'sb-neg' : ''}>{fmtNum(metric.opponent)}</strong>
        <div className="sb-bar"><span style={{ width: `${oppPct}%`, background: oppWins ? '#c44536' : '#7ea8cc' }} /></div>
      </div>
      <span className="sr-only">{meName} vs {oppName}</span>
    </div>
  );
}

function WinnerPill({ winner, oppName }) {
  if (winner === 'ME') return <span className="sb-win-pill me">You lead</span>;
  if (winner === 'OPPONENT') return <span className="sb-win-pill opp">{oppName?.split(' ')[0] || 'Peer'} leads</span>;
  return <span className="sb-win-pill tie">Tied</span>;
}

export default function HeadToHeadPage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);
  const [params, setParams] = useSearchParams();
  const initialOpponent = params.get('opponentId') || '';

  const [tab, setTab] = useState('platform');
  const [selectedPlatform, setSelectedPlatform] = useState('leetcode');
  const [contestView, setContestView] = useState('summary');
  const [query, setQuery] = useState('');
  const [peers, setPeers] = useState([]);
  const [peerPage, setPeerPage] = useState(1);
  const [sharedPage, setSharedPage] = useState(1);
  const [opponentId, setOpponentId] = useState(initialOpponent);
  const [comparison, setComparison] = useState(null);
  const [loadingPeers, setLoadingPeers] = useState(true);
  const [loadingCompare, setLoadingCompare] = useState(false);
  const [error, setError] = useState('');

  const loadPeers = useCallback(async q => {
    setLoadingPeers(true);
    try {
      const res = await api.searchPeers({ q });
      setPeers(res.peers || []);
      setPeerPage(1);
    } catch (e) {
      setError(e.message || 'Could not load students.');
    } finally {
      setLoadingPeers(false);
    }
  }, [api]);

  useEffect(() => {
    const t = setTimeout(() => loadPeers(query), 180);
    return () => clearTimeout(t);
  }, [query, loadPeers]);

  const runCompare = useCallback(async id => {
    if (!id) {
      setComparison(null);
      return;
    }
    setError('');
    setLoadingCompare(true);
    try {
      const res = await api.headToHead(id);
      setComparison(res);
      setSharedPage(1);
      // Auto-pick the first platform where either student has a handle linked
      const firstLinked = (res.platformComparison || []).find(p => p.myHandle || p.opponentHandle);
      setSelectedPlatform(firstLinked ? firstLinked.platform : (res.platformComparison?.[0]?.platform || 'leetcode'));
    } catch (e) {
      setError(e.message || 'Could not compare with selected student.');
      setComparison(null);
    } finally {
      setLoadingCompare(false);
    }
  }, [api]);

  useEffect(() => {
    if (opponentId) runCompare(opponentId);
  }, [opponentId, runCompare]);

  function chooseOpponent(id) {
    setOpponentId(id);
    setParams(id ? { opponentId: id } : {});
  }

  const me = comparison?.me;
  const opp = comparison?.opponent;
  const visiblePeers = peers.slice((peerPage - 1) * PEERS_PER_PAGE, peerPage * PEERS_PER_PAGE);

  const platformList = comparison?.platformComparison || [];
  const activePlatformItem = platformList.find(p => p.platform === selectedPlatform) || platformList[0];
  const activePm = activePlatformItem ? platformMeta(activePlatformItem.platform) : null;
  const neitherLinked = activePlatformItem && !activePlatformItem.myHandle && !activePlatformItem.opponentHandle;

  const sharedContests = comparison?.contestComparison?.sharedContests || [];
  const visibleShared = sharedContests.slice((sharedPage - 1) * SHARED_PER_PAGE, sharedPage * SHARED_PER_PAGE);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Head to Head</h1>
          <p>Compare side-by-side across Coding Platforms, Contests, and GitHub activity.</p>
        </div>
        <div className="sb-compact-right" style={{ minWidth: 'min(360px, 100%)' }}>
          <input
            className="input"
            type="search"
            style={{ padding: '10px 14px', fontSize: 14 }}
            placeholder="Search student by name, roll no, or handle…"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </div>
      </header>

      <section className="sb-card sb-peer-strip">
        <div className="spread">
          <h2>Select Opponent</h2>
          <span className="sb-muted">{loadingPeers ? 'Searching…' : `${peers.length} students available`}</span>
        </div>
        {peers.length === 0 && !loadingPeers ? (
          <p className="sb-muted sb-mt">No other students found yet. Try another search query.</p>
        ) : (
          <>
            <div className="sb-peer-grid">
              {visiblePeers.map(p => (
                <button
                  key={p.userId}
                  type="button"
                  className={'sb-peer-chip' + (opponentId === p.userId ? ' active' : '')}
                  onClick={() => chooseOpponent(p.userId)}
                >
                  <span className="sb-avatar sm">{initialsOf(p.fullName)}</span>
                  <span className="sb-peer-copy">
                    <b>{p.fullName}</b>
                    <small>{p.rollNumber || p.branch || 'Student'} · {fmtNum(p.skillScore)} pts</small>
                  </span>
                </button>
              ))}
            </div>
            <PaginationBar
              page={peerPage}
              totalItems={peers.length}
              pageSize={PEERS_PER_PAGE}
              onPageChange={setPeerPage}
              itemLabel="students"
            />
          </>
        )}
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {loadingCompare && <section className="sb-card sb-loading">Running head-to-head comparison…</section>}

      {!loadingCompare && !comparison && (
        <section className="sb-card sb-empty-state">
          <h3>Pick a student above to start comparing</h3>
          <p className="sb-muted">Use the category and platform buttons to switch cleanly with no scrolling.</p>
        </section>
      )}

      {!loadingCompare && comparison && (
        <>
          <section className="sb-versus-card">
            <div className="sb-vs-side">
              <div className="sb-avatar xl">{initialsOf(me.fullName)}</div>
              <div>
                <span className="sb-eyebrow">You</span>
                <h2>{me.fullName}</h2>
                <small>{me.rollNumber || '—'} · {classTag(me)}</small>
                <strong className="sb-vs-score">{fmtNum(me.skillScore)} pts</strong>
              </div>
            </div>
            <div className="sb-vs-center">
              <span>VS</span>
              <WinnerPill winner={comparison.overallWinner} oppName={opp.fullName} />
            </div>
            <div className="sb-vs-side sb-vs-right">
              <div>
                <span className="sb-eyebrow">Opponent</span>
                <h2>{opp.fullName}</h2>
                <small>{opp.rollNumber || '—'} · {classTag(opp)}</small>
                <strong className="sb-vs-score">{fmtNum(opp.skillScore)} pts</strong>
              </div>
              <div className="sb-avatar xl opp">{initialsOf(opp.fullName)}</div>
            </div>
          </section>

          <section className="sb-card sb-subnav-wrap">
            <div className="sb-segmented sb-segmented-wide" role="tablist" aria-label="Comparison categories">
              {COMPARE_TABS.map(t => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.key}
                  aria-pressed={tab === t.key}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </section>

          {tab === 'platform' && (
            <section className="sb-stack">
              <div className="sb-h2h-platform-btns" role="tablist" aria-label="Select platform to compare">
                {platformList.map(item => {
                  const pm = platformMeta(item.platform);
                  const isActive = item.platform === activePlatformItem?.platform;
                  const linkedAny = Boolean(item.myHandle || item.opponentHandle);
                  return (
                    <button
                      key={item.platform}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-pressed={isActive}
                      className={'sb-h2h-plat-btn' + (isActive ? ' active' : '')}
                      style={{ borderLeftColor: pm.color }}
                      onClick={() => setSelectedPlatform(item.platform)}
                    >
                      <span className="sb-mono-logo sm" style={{ background: pm.color, color: '#fff' }}>{pm.short}</span>
                      <span className="sb-h2h-plat-copy">
                        <b>{pm.name}</b>
                        <small>{linkedAny ? (item.winner === 'ME' ? 'You lead' : item.winner === 'OPPONENT' ? 'Peer leads' : 'Tied') : 'Not linked'}</small>
                      </span>
                    </button>
                  );
                })}
              </div>

              {activePlatformItem && (
                <section className="sb-card" style={{ borderTop: `5px solid ${activePm.color}` }}>
                  <div className="spread">
                    <div>
                      <h2>{activePm.name}</h2>
                      <small className="sb-muted">
                        {activePlatformItem.myHandle ? '@' + activePlatformItem.myHandle : 'Not linked'} vs{' '}
                        {activePlatformItem.opponentHandle ? '@' + activePlatformItem.opponentHandle : 'Not linked'}
                      </small>
                    </div>
                    <WinnerPill winner={activePlatformItem.winner} oppName={opp.fullName} />
                  </div>

                  {neitherLinked ? (
                    <div className="sb-empty-state">
                      <h3>{activePm.name} is not linked by either student yet</h3>
                      <p className="sb-muted">Choose another platform button above, or connect handles on the Handles tab to compare live stats.</p>
                    </div>
                  ) : (
                    <div className="sb-compare-list">
                      {activePlatformItem.metrics.map(m => (
                        <MetricBarRow key={m.label} metric={m} meName={me.fullName} oppName={opp.fullName} />
                      ))}
                    </div>
                  )}
                </section>
              )}
            </section>
          )}

          {tab === 'contest' && (
            <section className="sb-card">
              <div className="spread sb-wrap-gap">
                <div className="sb-segmented" role="tablist" aria-label="Contest comparison view">
                  <button type="button" role="tab" aria-pressed={contestView === 'summary'} onClick={() => setContestView('summary')}>
                    Summary Metrics
                  </button>
                  <button type="button" role="tab" aria-pressed={contestView === 'shared'} onClick={() => setContestView('shared')}>
                    Shared Contests ({sharedContests.length})
                  </button>
                </div>
                <WinnerPill winner={comparison.contestComparison.winner} oppName={opp.fullName} />
              </div>

              {contestView === 'summary' ? (
                <div className="sb-compare-list">
                  {comparison.contestComparison.summary.map(m => (
                    <MetricBarRow key={m.label} metric={m} meName={me.fullName} oppName={opp.fullName} />
                  ))}
                </div>
              ) : sharedContests.length === 0 ? (
                <div className="sb-empty-inline sb-mt">No overlapping contests found yet between you and {opp.fullName}.</div>
              ) : (
                <>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Platform</th>
                          <th>Contest</th>
                          <th>Date</th>
                          <th>Your Rank</th>
                          <th>{opp.fullName.split(' ')[0]}’s Rank</th>
                          <th>Your Rating</th>
                          <th>Their Rating</th>
                          <th>Winner</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleShared.map(sc => {
                          const pm = platformMeta(sc.platform);
                          return (
                            <tr key={sc.contestKey}>
                              <td><span className="sb-platform-badge" style={{ background: pm.color }}>{pm.short}</span></td>
                              <td>{sc.contestName}</td>
                              <td>{fmtDate(sc.contestDate)}</td>
                              <td>{sc.myRank > 0 ? '#' + sc.myRank : '—'}</td>
                              <td>{sc.opponentRank > 0 ? '#' + sc.opponentRank : '—'}</td>
                              <td>{sc.myRating || '—'}</td>
                              <td>{sc.opponentRating || '—'}</td>
                              <td><WinnerPill winner={sc.winner} oppName={opp.fullName} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar
                    page={sharedPage}
                    totalItems={sharedContests.length}
                    pageSize={SHARED_PER_PAGE}
                    onPageChange={setSharedPage}
                    itemLabel="shared contests"
                  />
                </>
              )}
            </section>
          )}

          {tab === 'github' && (
            <section className="sb-card" style={{ borderTop: '5px solid #181717' }}>
              <div className="spread">
                <div>
                  <h2>GitHub Comparison</h2>
                  <small className="sb-muted">
                    {me.githubHandle ? '@' + me.githubHandle : 'Not linked'} vs {opp.githubHandle ? '@' + opp.githubHandle : 'Not linked'}
                  </small>
                </div>
                <span className="sb-score-chip">Repositories · Stars · Contributions · Streak</span>
              </div>
              {!me.githubHandle && !opp.githubHandle ? (
                <div className="sb-empty-state">
                  <h3>GitHub is not linked by either student yet</h3>
                  <p className="sb-muted">Connect GitHub usernames in the Handles tab to compare yearly contributions, repos, and streaks.</p>
                </div>
              ) : (
                <div className="sb-compare-list">
                  {comparison.githubComparison.map(m => (
                    <MetricBarRow key={m.label} metric={m} meName={me.fullName} oppName={opp.fullName} />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
