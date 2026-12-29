import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import { BRANCHES, SECTIONS, fmtNum, initialsOf } from '../studentConstants.js';
import PaginationBar from '../components/PaginationBar.jsx';
import './student.css';

const PAGE_SIZE = 15;

const SCOPES = [
  { key: 'section', label: 'Section' },
  { key: 'branch', label: 'Branch' },
  { key: 'college', label: 'College' },
];

export default function LeaderboardPage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);

  const [scope, setScope] = useState('college');
  const [branch, setBranch] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.getLeaderboard({ scope, branch, section });
      setData(res);
    } catch (e) {
      setError(e.message || 'Could not load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, [api, scope, branch, section]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [scope, branch, section, search]);

  const entries = (data?.entries || []).filter(({ student }) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return student.fullName?.toLowerCase().includes(q)
      || student.rollNumber?.toLowerCase().includes(q)
      || student.branch?.toLowerCase().includes(q);
  });

  const branchOptions = Array.from(new Set([...(data?.availableBranches || []), ...BRANCHES])).sort();
  const sectionOptions = Array.from(new Set([...(data?.availableSections || []), ...SECTIONS])).sort();
  const rankedOnly = (data?.entries || []).filter(e => e.isRanked !== false && e.rank !== null);
  const top3 = rankedOnly.slice(0, 3);
  const rankedCount = data?.rankedStudents ?? rankedOnly.length;
  const unrankedCount = data?.unrankedStudents ?? Math.max(0, (data?.totalStudents ?? 0) - rankedCount);
  const myEntry = (data?.entries || []).find(e => e.student?.isCurrentUser);
  const amIUnranked = Boolean(myEntry && myEntry.isRanked === false);
  const visibleEntries = entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Leaderboard</h1>
          <p>
            Fair tie rankings (1, 1, 3) across Section, Branch &amp; College. Students with no linked profiles are listed as <b>Unranked</b>.
          </p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Leaderboard scope">
            {SCOPES.map(s => (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={scope === s.key}
                aria-pressed={scope === s.key}
                onClick={() => setScope(s.key)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <span className="sb-stat-badge">
            <span>{scope.toUpperCase()} RANK</span>
            <strong>{data?.myRank ? `#${data.myRank}` : 'Unranked'}</strong>
            <span>{data?.myRank ? `/ ${rankedCount} ranked` : `(${unrankedCount} unranked)`}</span>
          </span>
        </div>
      </header>

      {!loading && amIUnranked && (
        <section className="sb-empty-cta sb-empty-cta-compact" aria-label="Unranked notice">
          <div className="sb-empty-cta-copy">
            <h3>You are currently Unranked</h3>
            <p>Connect at least one coding platform handle so SkillBoard can calculate your Skill Score and place you on the leaderboard.</p>
          </div>
          <Link className="sb-cta-btn" to="/student/platforms">+ Connect Coding Platforms</Link>
        </section>
      )}

      <section className="sb-card sb-filter-bar" style={{ padding: '14px 20px' }}>
        <div className="sb-filter-controls">
          {scope !== 'college' && (
            <select className="input" aria-label="Filter by branch" value={branch} onChange={e => setBranch(e.target.value)}>
              <option value="">My Branch ({data?.branch || 'All'})</option>
              {branchOptions.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          )}
          {scope === 'section' && (
            <select className="input" aria-label="Filter by section" value={section} onChange={e => setSection(e.target.value)}>
              <option value="">My Section ({data?.section || 'All'})</option>
              {sectionOptions.map(s => <option key={s} value={s}>Sec {s}</option>)}
            </select>
          )}
          <input
            className="input"
            type="search"
            placeholder="Search name or roll no…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <span className="sb-muted">
          <b>{rankedCount}</b> ranked · <b>{unrankedCount}</b> unranked · {entries.length} shown
        </span>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {!loading && top3.length > 0 && (
        <div className="sb-podium-grid">
          {top3.map(({ rank, isTied, student }) => (
            <article key={student.userId} className={`sb-podium-card sb-rank-${Math.min(3, rank)}`}>
              <div className="spread">
                <span className="sb-medal">
                  {rank === 1 ? '🥇 #1' : rank === 2 ? '🥈 #2' : rank === 3 ? '🥉 #3' : `#${rank}`}
                  {isTied && <span className="sb-tied-badge">Tied</span>}
                </span>
                <span className="sb-score-chip">{fmtNum(student.skillScore)} pts</span>
              </div>
              <div className="sb-podium-person">
                <div className="sb-avatar lg">{initialsOf(student.fullName)}</div>
                <div>
                  <h3>{student.fullName}{student.isCurrentUser ? ' (You)' : ''}</h3>
                  <small>{student.rollNumber || 'No roll'} · {student.branch || '—'}{student.section ? ' - ' + student.section : ''}</small>
                </div>
              </div>
              <div className="sb-podium-stats">
                <span><b>{fmtNum(student.totalProblemsSolved)}</b> Solved</span>
                <span><b>{fmtNum(student.totalContestsAttended)}</b> Contests</span>
                <span><b>{fmtNum(student.consistencyStreak)}d</b> Streak</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <section className="sb-card">
        {loading ? (
          <div className="sb-loading">Loading rankings…</div>
        ) : entries.length === 0 ? (
          <div className="sb-empty-state">
            <h3>No students found in this scope</h3>
            <p className="sb-muted">Try switching to Branch or College scope, or clearing the search filter.</p>
            <Link className="primary sb-inline-btn" to="/student/platforms">Connect Platforms</Link>
          </div>
        ) : (
          <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Student</th>
                  <th>Branch / Sec</th>
                  <th>Score</th>
                  <th>Solved</th>
                  <th>Contests</th>
                  <th>Streak</th>
                  <th>LC / CC / CF Rating</th>
                  <th>GitHub</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleEntries.map(({ rank, isRanked, isTied, student }) => {
                  const unranked = isRanked === false || rank === null;
                  return (
                    <tr key={student.userId} className={student.isCurrentUser ? 'sb-row-me' : unranked ? 'sb-row-unranked' : ''}>
                      <td>
                        {unranked ? (
                          <span className="sb-status sb-status-unranked">Unranked</span>
                        ) : (
                          <span className="sb-rank-cell">
                            <strong>#{rank}</strong>
                            {isTied && <span className="sb-tied-badge">Tied</span>}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="sb-table-person">
                          <b>{student.fullName} {student.isCurrentUser && <span className="sb-you-badge">You</span>}</b>
                          <small>{student.rollNumber || '—'}</small>
                        </div>
                      </td>
                      <td>{student.branch || '—'}{student.section ? ` / ${student.section}` : ''}</td>
                      <td><strong>{unranked ? '—' : fmtNum(student.skillScore)}</strong></td>
                      <td>{unranked ? '—' : fmtNum(student.totalProblemsSolved)}</td>
                      <td>{unranked ? '—' : fmtNum(student.totalContestsAttended)}</td>
                      <td>{unranked ? '—' : `${fmtNum(student.consistencyStreak)}d`}</td>
                      <td className="sb-nowrap">
                        {unranked
                          ? 'No linked data'
                          : `${student.leetcodeRating || '—'} / ${student.codechefRating || '—'} / ${student.codeforcesRating || '—'}`}
                      </td>
                      <td>{unranked ? '—' : fmtNum(student.githubContributions)}</td>
                      <td>
                        {student.isCurrentUser ? (
                          unranked ? (
                            <Link className="sb-link-pill" to="/student/platforms">Connect →</Link>
                          ) : (
                            <span className="sb-muted">—</span>
                          )
                        ) : (
                          <Link className="sb-link-pill" to={`/student/head-to-head?opponentId=${encodeURIComponent(student.userId)}`}>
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
            page={page}
            totalItems={entries.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="students"
          />
        </>)}
        {data?.scoringFormula && (
          <footer className="sb-table-foot">Scoring formula: {data.scoringFormula}</footer>
        )}
      </section>
    </main>
  );
}
