import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import { CONTEST_PLATFORMS, fmtDate, fmtNum, platformMeta } from '../studentConstants.js';
import RatingTrendChart from '../components/RatingTrendChart.jsx';
import PlatformActiveCard, { buildPlatformCardData } from '../components/PlatformActiveCard.jsx';
import PaginationBar from '../components/PaginationBar.jsx';
import './student.css';

const CONTEST_PAGE_SIZE = 12;

export default function ContestsPage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);
  const [params, setParams] = useSearchParams();
  const initialPlatform = params.get('platform') || 'all';

  const [platform, setPlatform] = useState(
    ['all', ...CONTEST_PLATFORMS.map(p => p.key)].includes(initialPlatform) ? initialPlatform : 'all'
  );
  const [contestKey, setContestKey] = useState('');
  const [subTab, setSubTab] = useState('history');
  const [historyPage, setHistoryPage] = useState(1);
  const [lbPage, setLbPage] = useState(1);
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [contestRes, profileRes] = await Promise.all([
        api.getContests({ platform, contestKey }),
        api.getProfile(),
      ]);
      setData(contestRes);
      setProfile(profileRes.profile);
    } catch (e) {
      setError(e.message || 'Could not load contest data.');
    } finally {
      setLoading(false);
    }
  }, [api, platform, contestKey]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setHistoryPage(1); setLbPage(1); }, [platform, contestKey, subTab]);

  function selectPlatform(key) {
    setPlatform(key);
    setContestKey('');
    setParams(key === 'all' ? {} : { platform: key });
  }

  const counts = data?.contestCountsByPlatform || {};
  const myContests = data?.myContests || [];
  const available = data?.availableContests || [];
  const leaderboard = data?.contestLeaderboard || [];
  const visibleContests = myContests.slice((historyPage - 1) * CONTEST_PAGE_SIZE, historyPage * CONTEST_PAGE_SIZE);
  const visibleLeaderboard = leaderboard.slice((lbPage - 1) * CONTEST_PAGE_SIZE, lbPage * CONTEST_PAGE_SIZE);
  const isSpecificContest = data?.selectedContestKey && data.selectedContestKey !== 'overall';
  const activeColor = platform === 'all' ? '#126597' : platformMeta(platform).color;

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Contests</h1>
          <p>Tap any platform card below to inspect its contest history, rating trend, and participant leaderboard.</p>
        </div>
        <div className="sb-compact-right">
          <span className="sb-stat-badge">
            <span>TOTAL WRITTEN</span>
            <strong>{fmtNum(data?.totalContestsAttended ?? 0)}</strong>
          </span>
        </div>
      </header>

      <section className="sb-section-head">
        <h2>Active Contest Platforms</h2>
        <span className="sb-muted">Click any card to filter contest history &amp; leaderboard</span>
      </section>

      <div className="sb-active-grid">
        <PlatformActiveCard
          platformKey="all"
          name="All Platforms"
          subtitle="Combined Contest Summary"
          primaryValue={fmtNum(data?.totalContestsAttended ?? 0)}
          primaryUnit="Contests"
          accentColor="#a8d7f7"
          badgeText="Overview"
          dark
          selected={platform === 'all'}
          onClick={() => selectPlatform('all')}
          statsPairs={[
            ['LeetCode', fmtNum(counts.leetcode ?? 0)],
            ['CodeChef', fmtNum(counts.codechef ?? 0)],
            ['Codeforces', fmtNum(counts.codeforces ?? 0)],
            ['Listed Contests', fmtNum(available.length)],
          ]}
        />

        {CONTEST_PLATFORMS.map(meta => (
          <PlatformActiveCard
            key={meta.key}
            {...buildPlatformCardData(meta, profile, 'contest')}
            selected={platform === meta.key}
            onClick={() => selectPlatform(meta.key)}
          />
        ))}
      </div>

      <section className="sb-card sb-filter-bar">
        <div className="sb-segmented" role="tablist" aria-label="Contest view">
          <button type="button" role="tab" aria-pressed={subTab === 'history'} onClick={() => setSubTab('history')}>
            My Contest History ({myContests.length})
          </button>
          <button type="button" role="tab" aria-pressed={subTab === 'leaderboard'} onClick={() => setSubTab('leaderboard')}>
            Contest Leaderboard ({leaderboard.length})
          </button>
        </div>

        <div className="sb-hero-actions">
          <Link className="secondary" to={`/student/platforms${platform !== 'all' ? `?platform=${platform}` : ''}`}>
            View Full Platform Data →
          </Link>
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {loading ? (
        <section className="sb-card sb-loading">Loading contests…</section>
      ) : subTab === 'history' ? (
        <section className="sb-card" style={platform !== 'all' ? { borderTop: `4px solid ${activeColor}` } : undefined}>
          <div className="spread">
            <h2>{platform === 'all' ? 'All Contest Participation' : `${platformMeta(platform).name} Contest History`}</h2>
            <span className="sb-muted">{myContests.length} contests listed</span>
          </div>

          {platform !== 'all' && (
            <RatingTrendChart title={`${platformMeta(platform).name} Rating Progression`} series={myContests} color={activeColor} />
          )}

          {myContests.length === 0 ? (
            <div className="sb-empty-state">
              <h3>No contest history synced yet</h3>
              <p className="sb-muted">Connect your LeetCode, CodeChef, or Codeforces handles and click Sync Profiles.</p>
              <Link className="primary sb-inline-btn" to="/student/platforms">Connect Handles</Link>
            </div>
          ) : (
            <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Platform</th>
                    <th>Contest Name</th>
                    <th>Date</th>
                    <th>Rank</th>
                    <th>Rating</th>
                    <th>Change</th>
                    <th>Solved</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleContests.map((c, idx) => {
                    const pm = platformMeta(c.platform);
                    return (
                      <tr key={c.contestId ? c.platform + c.contestId + idx : idx}>
                        <td><span className="sb-platform-badge" style={{ background: pm.color }}>{pm.name}</span></td>
                        <td>
                          <button
                            type="button"
                            className="sb-inline-link"
                            onClick={() => {
                              setContestKey(`${c.platform}::${(c.contestId || c.contestName).trim().toLowerCase()}`);
                              setSubTab('leaderboard');
                            }}
                          >
                            {c.contestName}
                          </button>
                        </td>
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
              page={historyPage}
              totalItems={myContests.length}
              pageSize={CONTEST_PAGE_SIZE}
              onPageChange={setHistoryPage}
              itemLabel="contests"
            />
          </>
          )}
        </section>
      ) : (
        <section className="sb-card" style={platform !== 'all' ? { borderTop: `4px solid ${activeColor}` } : undefined}>
          <div className="spread sb-wrap-gap">
            <div>
              <h2>{isSpecificContest ? 'Contest Participants Leaderboard' : 'Overall Contest Participation Leaderboard'}</h2>
              <p className="sb-muted">
                {isSpecificContest
                  ? 'Students who competed in this exact contest, ranked by contest rank.'
                  : 'All students ranked by total contests written in the selected platform.'}
              </p>
            </div>
            <label className="field sb-contest-select">
              Select Contest
              <select className="input" value={contestKey} onChange={e => setContestKey(e.target.value)}>
                <option value="">Overall Participation (All Contests)</option>
                {available.map(c => (
                  <option key={c.contestKey} value={c.contestKey}>
                    [{platformMeta(c.platform).short}] {c.contestName} ({c.participantCount} students)
                  </option>
                ))}
              </select>
            </label>
          </div>

          {leaderboard.length === 0 ? (
            <div className="sb-empty-state">
              <h3>No participants found</h3>
              <p className="sb-muted">Once students sync their profiles, contest participants will appear here automatically.</p>
            </div>
          ) : (
            <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Student</th>
                    <th>Branch / Sec</th>
                    {isSpecificContest ? (
                      <>
                        <th>Contest Rank</th>
                        <th>Rating</th>
                        <th>Change</th>
                        <th>Solved</th>
                      </>
                    ) : (
                      <>
                        <th>Contests Written</th>
                        <th>Best / Current Rating</th>
                      </>
                    )}
                    <th>Compare</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleLeaderboard.map(entry => {
                    const unranked = entry.isRanked === false || entry.position === null;
                    return (
                      <tr key={entry.userId} className={entry.isCurrentUser ? 'sb-row-me' : unranked ? 'sb-row-unranked' : ''}>
                        <td>
                          {unranked ? (
                            <span className="sb-status sb-status-unranked">Unranked</span>
                          ) : (
                            <span className="sb-rank-cell">
                              <strong>#{entry.position}</strong>
                              {entry.isTied && <span className="sb-tied-badge">Tied</span>}
                            </span>
                          )}
                        </td>
                      <td>
                        <div className="sb-table-person">
                          <b>{entry.fullName} {entry.isCurrentUser && <span className="sb-you-badge">You</span>}</b>
                          <small>{entry.rollNumber || '—'}</small>
                        </div>
                      </td>
                      <td>{entry.branch || '—'}{entry.section ? ` / ${entry.section}` : ''}</td>
                      {isSpecificContest ? (
                        <>
                          <td>{entry.contestRank > 0 ? '#' + entry.contestRank : '—'}</td>
                          <td>{entry.rating > 0 ? entry.rating : '—'}</td>
                          <td className={entry.ratingChange > 0 ? 'sb-pos' : entry.ratingChange < 0 ? 'sb-neg' : ''}>
                            {entry.ratingChange > 0 ? '+' + entry.ratingChange : entry.ratingChange}
                          </td>
                          <td>{entry.problemsSolved > 0 ? entry.problemsSolved : '—'}</td>
                        </>
                      ) : (
                        <>
                          <td><strong>{fmtNum(entry.totalContestsWritten)}</strong></td>
                          <td>{entry.rating > 0 ? entry.rating : '—'}</td>
                        </>
                      )}
                      <td>
                        {entry.isCurrentUser ? (
                          <span className="sb-muted">—</span>
                        ) : (
                          <Link className="sb-link-pill" to={`/student/head-to-head?opponentId=${encodeURIComponent(entry.userId)}`}>
                            Compare →
                          </Link>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={lbPage}
              totalItems={leaderboard.length}
              pageSize={CONTEST_PAGE_SIZE}
              onPageChange={setLbPage}
              itemLabel="students"
            />
          </>
          )}
        </section>
      )}
    </main>
  );
}
