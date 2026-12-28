import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import { BRANCHES, SECTIONS, fmtNum, initialsOf } from '../studentConstants.js';
import './student.css';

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

  const entries = (data?.entries || []).filter(({ student }) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return student.fullName?.toLowerCase().includes(q)
      || student.rollNumber?.toLowerCase().includes(q)
      || student.branch?.toLowerCase().includes(q);
  });

  const branchOptions = Array.from(new Set([...(data?.availableBranches || []), ...BRANCHES])).sort();
  const sectionOptions = Array.from(new Set([...(data?.availableSections || []), ...SECTIONS])).sort();
  const top3 = (data?.entries || []).slice(0, 3);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Leaderboard</h1>
          <p>Rankings across Section, Branch, and College based on problems, ratings, contests &amp; consistency.</p>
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
            <strong>{data?.myRank ? `#${data.myRank}` : '—'}</strong>
            <span>/ {data?.totalStudents ?? 0}</span>
          </span>
        </div>
      </header>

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
        <span className="sb-muted">{entries.length} students shown</span>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      {!loading && top3.length > 0 && (
        <div className="sb-podium-grid">
          {top3.map(({ rank, student }) => (
            <article key={student.userId} className={`sb-podium-card sb-rank-${rank}`}>
              <div className="spread">
                <span className="sb-medal">{rank === 1 ? '🥇 #1' : rank === 2 ? '🥈 #2' : '🥉 #3'}</span>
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
            <p className="sb-muted">Make sure your branch & section are set on the Profile tab, or switch to College scope.</p>
            <Link className="primary sb-inline-btn" to="/student">Go to Profile</Link>
          </div>
        ) : (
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
                {entries.map(({ rank, student }) => (
                  <tr key={student.userId} className={student.isCurrentUser ? 'sb-row-me' : ''}>
                    <td><strong>#{rank}</strong></td>
                    <td>
                      <div className="sb-table-person">
                        <b>{student.fullName} {student.isCurrentUser && <span className="sb-you-badge">You</span>}</b>
                        <small>{student.rollNumber || '—'}</small>
                      </div>
                    </td>
                    <td>{student.branch || '—'}{student.section ? ` / ${student.section}` : ''}</td>
                    <td><strong>{fmtNum(student.skillScore)}</strong></td>
                    <td>{fmtNum(student.totalProblemsSolved)}</td>
                    <td>{fmtNum(student.totalContestsAttended)}</td>
                    <td>{fmtNum(student.consistencyStreak)}d</td>
                    <td className="sb-nowrap">
                      {student.leetcodeRating || '—'} / {student.codechefRating || '—'} / {student.codeforcesRating || '—'}
                    </td>
                    <td>{fmtNum(student.githubContributions)}</td>
                    <td>
                      {student.isCurrentUser ? (
                        <span className="sb-muted">—</span>
                      ) : (
                        <Link className="sb-link-pill" to={`/student/head-to-head?opponentId=${encodeURIComponent(student.userId)}`}>
                          Compare →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data?.scoringFormula && (
          <footer className="sb-table-foot">Scoring formula: {data.scoringFormula}</footer>
        )}
      </section>
    </main>
  );
}
