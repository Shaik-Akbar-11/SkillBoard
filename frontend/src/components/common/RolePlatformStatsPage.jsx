import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { BRANCHES, SEMESTER_OPTIONS, fmtNum } from '../../features/student/studentConstants.js';
import '../../features/student/pages/student.css';

const PLATFORM_OPTIONS = [
  ['all', 'Overall'],
  ['leetcode', 'LeetCode'],
  ['gfg', 'GeeksforGeeks'],
  ['codechef', 'CodeChef'],
  ['codeforces', 'Codeforces'],
  ['hackerrank', 'HackerRank'],
  ['github', 'GitHub'],
  ['atcoder', 'AtCoder'],
  ['codewars', 'Codewars'],
];

function DifficultyBars({ items }) {
  const maxVal = Math.max(1, ...items.map(i => i.value));
  return (
    <div className="sb-breakdown-list sb-mt">
      {items.map(item => (
        <div key={item.label} className="sb-breakdown-row">
          <div className="spread">
            <span>{item.label}</span>
            <b>{fmtNum(item.value)}</b>
          </div>
          <div className="sb-bar">
            <span
              style={{
                width: `${item.value > 0 ? Math.max(3, (item.value / maxVal) * 100) : 0}%`,
                background: item.color,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RolePlatformStatsPage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { authorized, authorizedFetch } = useAuth();
  const prefix = isAdmin ? '/admin' : '/hod';

  const [tab, setTab] = useState('platforms');
  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [platform, setPlatform] = useState('all');
  const [availableBranches, setAvailableBranches] = useState([]);

  const [pData, setPData] = useState(null);
  const [wData, setWData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busySnap, setBusySnap] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (isAdmin && branch) qs.set('branch', branch);
      if (semester) qs.set('semester', semester);
      if (section) qs.set('section', section);
      if (tab === 'platforms' && platform !== 'all') qs.set('platform', platform);

      if (tab === 'platforms') {
        const reqs = [authorized(`${prefix}/platform-stats?${qs.toString()}`)];
        if (isAdmin) reqs.push(authorized('/admin/departments').catch(() => ({ departments: [] })));
        const [statsRes, deptRes] = await Promise.all(reqs);
        setPData(statsRes);
        if (deptRes?.departments) setAvailableBranches(deptRes.departments.map(d => d.code));
      } else {
        const reqs = [authorized(`${prefix}/weekly-progress?${qs.toString()}`)];
        if (isAdmin) reqs.push(authorized('/admin/departments').catch(() => ({ departments: [] })));
        const [weekRes, deptRes] = await Promise.all(reqs);
        setWData(weekRes);
        if (deptRes?.departments) setAvailableBranches(deptRes.departments.map(d => d.code));
      }
    } catch (err) {
      setError(err.message || 'Could not load statistics.');
    } finally {
      setLoading(false);
    }
  }, [authorized, prefix, isAdmin, tab, branch, semester, section, platform]);

  useEffect(() => { load(); }, [load]);

  async function captureSnapshot() {
    setBusySnap(true);
    setError('');
    setNotice('');
    try {
      const res = await authorized('/admin/weekly-progress/snapshot', { method: 'POST', body: {} });
      setNotice(`Weekly snapshot captured for ${res.capturedStudents} students (week of ${res.weekStart}).`);
      load();
    } catch (err) {
      setError(err.message || 'Could not capture snapshot.');
    } finally {
      setBusySnap(false);
    }
  }

  async function exportPlatformPdf() {
    if (!pData) return;
    try {
      const { jsPDF } = await import('jspdf');
      const { autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });
      doc.setFillColor(6, 27, 61).rect(0, 0, 210, 28, 'F');
      doc.setTextColor(255).setFontSize(16).text('SkillBoard - Platform Statistics Report', 14, 13);
      doc.setFontSize(9).setTextColor(200, 225, 245)
        .text(`Scope: ${isAdmin ? (branch || 'All Departments') : (pData.branch || 'Department')}  |  Students: ${pData.totalStudents}`, 14, 21);

      autoTable(doc, {
        startY: 36,
        head: [['Platform', 'Active', 'Solved', 'Contests', 'Avg Solved', 'Avg Rating']],
        body: (pData.platforms || []).map(p => [
          p.name, p.active, p.totalSolved, p.totalContests, p.avgSolved, p.avgRating || '-',
        ]),
        headStyles: { fillColor: [6, 27, 61] },
      });
      doc.save('SkillBoard-Platform-Statistics.pdf');
    } catch {
      setError('Could not export PDF.');
    }
  }

  async function exportWeeklyExcel() {
    if (!wData) return;
    setError('');
    try {
      const qs = new URLSearchParams();
      if (isAdmin && branch) qs.set('branch', branch);
      if (semester) qs.set('semester', semester);
      if (section) qs.set('section', section);
      const res = await authorizedFetch(`${prefix}/weekly-progress/export${qs.toString() ? `?${qs.toString()}` : ''}`);
      if (!res.ok) throw new Error('Could not export Excel report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `SkillBoard-Weekly-Progress-${wData.thisWeek.start}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Could not export Excel report.');
    }
  }

  const branchChoices = Array.from(new Set([...availableBranches, ...BRANCHES])).sort();
  const act = pData?.activeSummary || {};

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{tab === 'platforms' ? 'Platform Statistics' : 'Weekly Progress Reports'}</h1>
          <p>
            {tab === 'platforms'
              ? 'Aggregated cross-student analytics with dynamic filtering.'
              : 'Week-over-week growth (Monday to Sunday) with top performer tracking.'}
          </p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Statistics view">
            <button type="button" role="tab" aria-pressed={tab === 'platforms'} onClick={() => setTab('platforms')}>
              Platform Stats
            </button>
            <button type="button" role="tab" aria-pressed={tab === 'weekly'} onClick={() => setTab('weekly')}>
              Weekly Progress
            </button>
          </div>
          {tab === 'platforms' ? (
            <button type="button" className="secondary" onClick={exportPlatformPdf} disabled={!pData}>
              ↓ Export PDF
            </button>
          ) : (
            <>
              {isAdmin && (
                <button type="button" className="secondary" onClick={captureSnapshot} disabled={busySnap}>
                  {busySnap ? 'Capturing…' : 'Capture Snapshot'}
                </button>
              )}
              <button type="button" className="secondary" onClick={exportWeeklyExcel} disabled={!wData}>
                ↓ Download Excel
              </button>
            </>
          )}
          <button type="button" className="primary" onClick={load} disabled={loading}>
            ↻ Refresh
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <section className="sb-card sb-lb-controls">
        <div className="sb-lb-row sb-lb-row-split">
          <div className="sb-filter-controls">
            {isAdmin && (
              <label className="field sb-inline-field">
                <span>Department</span>
                <select className="input" value={branch} onChange={e => setBranch(e.target.value)}>
                  <option value="">Overall</option>
                  {branchChoices.map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
            )}
            <label className="field sb-inline-field">
              <span>Semester</span>
              <select className="input" value={semester} onChange={e => setSemester(e.target.value)}>
                <option value="">Overall</option>
                {SEMESTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="field sb-inline-field">
              <span>Section</span>
              <select className="input" value={section} onChange={e => setSection(e.target.value)}>
                <option value="">Overall</option>
                {['A', 'B', 'C', 'D'].map(s => <option key={s} value={s}>Sec {s}</option>)}
              </select>
            </label>
            {tab === 'platforms' && (
              <label className="field sb-inline-field">
                <span>Platform</span>
                <select className="input" value={platform} onChange={e => setPlatform(e.target.value)}>
                  {PLATFORM_OPTIONS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <div className="sb-card sb-loading">Loading analytics…</div>
      ) : tab === 'platforms' && pData ? (
        <>
          <div className="sb-kpi-grid">
            <article className="sb-kpi sb-kpi-dark">
              <span>Total Students</span>
              <strong>{fmtNum(pData.totalStudents)}</strong>
              <small>In selected scope</small>
            </article>
            <article className="sb-kpi">
              <span>LeetCode Active</span>
              <strong>{fmtNum(act.leetcode || 0)}</strong>
              <small>Linked accounts</small>
            </article>
            <article className="sb-kpi">
              <span>GFG Active</span>
              <strong>{fmtNum(act.gfg || 0)}</strong>
              <small>Linked accounts</small>
            </article>
            <article className="sb-kpi">
              <span>CodeChef Active</span>
              <strong>{fmtNum(act.codechef || 0)}</strong>
              <small>Linked accounts</small>
            </article>
            <article className="sb-kpi">
              <span>HackerRank / GH</span>
              <strong>{fmtNum((act.hackerrank || 0) + (act.github || 0))}</strong>
              <small>{fmtNum(act.hackerrank || 0)} HR · {fmtNum(act.github || 0)} GH</small>
            </article>
          </div>

          <div className={pData.platforms?.length === 1 ? 'sb-stats-single' : 'sb-stats-two-col'}>
            {(pData.platforms || []).map(p => (
              <article key={p.key} className="sb-card">
                <div className="spread">
                  <h2>{p.name}</h2>
                  <span className="sb-score-chip">{fmtNum(p.active)} active</span>
                </div>
                <div className={`sb-mini-kpi-grid sb-mt${pData.platforms?.length === 1 ? ' sb-mini-kpi-4' : ''}`}>
                  {p.key === 'github' ? (
                    <>
                      <div className="sb-mini-kpi"><span>Total Repos</span><strong>{fmtNum(p.repos)}</strong></div>
                      <div className="sb-mini-kpi"><span>Contributions</span><strong>{fmtNum(p.contributions)}</strong></div>
                      <div className="sb-mini-kpi"><span>Total Stars</span><strong>{fmtNum(p.stars)}</strong></div>
                      <div className="sb-mini-kpi"><span>Active Users</span><strong>{fmtNum(p.active)}</strong></div>
                    </>
                  ) : p.key === 'hackerrank' ? (
                    <>
                      <div className="sb-mini-kpi"><span>Total Badges</span><strong>{fmtNum(p.badges)}</strong></div>
                      <div className="sb-mini-kpi"><span>Total Stars</span><strong>{fmtNum(p.stars)}</strong></div>
                      <div className="sb-mini-kpi"><span>Challenges Solved</span><strong>{fmtNum(p.totalSolved)}</strong></div>
                      <div className="sb-mini-kpi"><span>Active Users</span><strong>{fmtNum(p.active)}</strong></div>
                    </>
                  ) : (
                    <>
                      <div className="sb-mini-kpi"><span>Total Solved</span><strong>{fmtNum(p.totalSolved)}</strong></div>
                      <div className="sb-mini-kpi"><span>Total Contests</span><strong>{fmtNum(p.totalContests)}</strong></div>
                      <div className="sb-mini-kpi"><span>Avg / Student</span><strong>{p.avgSolved}</strong></div>
                      <div className="sb-mini-kpi"><span>Avg Rating</span><strong>{p.avgRating ? fmtNum(p.avgRating) : '—'}</strong></div>
                    </>
                  )}
                </div>

                {p.key === 'leetcode' && (
                  <DifficultyBars
                    items={[
                      { label: 'Easy', value: p.easy, color: '#16af68' },
                      { label: 'Medium', value: p.medium, color: '#e99820' },
                      { label: 'Hard', value: p.hard, color: '#d64550' },
                    ]}
                  />
                )}
                {p.key === 'gfg' && (
                  <DifficultyBars
                    items={[
                      { label: 'School', value: p.school, color: '#64748b' },
                      { label: 'Basic', value: p.basic, color: '#0ea5e9' },
                      { label: 'Easy', value: p.easy, color: '#16a34a' },
                      { label: 'Medium', value: p.medium, color: '#e99820' },
                      { label: 'Hard', value: p.hard, color: '#d64550' },
                    ]}
                  />
                )}
              </article>
            ))}
          </div>
        </>
      ) : wData ? (
        <>
          <div className="sb-week-range-row">
            <span className="sb-status sb-status-linked">This Week: {wData.thisWeek.start} to {wData.thisWeek.end}</span>
            <span className="sb-status sb-status-not_connected">Last Week: {wData.lastWeek.start} to {wData.lastWeek.end}</span>
            {!wData.hasBaseline && (
              <span className="sb-muted">First week baseline recorded — week-over-week deltas populate automatically next week.</span>
            )}
          </div>

          <div className="sb-kpi-grid">
            <article className="sb-kpi sb-kpi-dark">
              <span>Students Active</span>
              <strong>{fmtNum(wData.summary.studentsActive)}</strong>
              <small>Of {fmtNum(wData.summary.studentsInScope)} in scope</small>
            </article>
            <article className="sb-kpi">
              <span>Problems Added</span>
              <strong>{fmtNum(wData.summary.problemsAdded)}</strong>
              <small>Weekly delta</small>
            </article>
            <article className="sb-kpi">
              <span>Contests Added</span>
              <strong>{fmtNum(wData.summary.contestsAdded)}</strong>
              <small>Weekly delta</small>
            </article>
            <article className="sb-kpi">
              <span>Improved</span>
              <strong>{fmtNum(wData.summary.studentsImproved)}</strong>
              <small>Positive growth</small>
            </article>
            <article className="sb-kpi">
              <span>Declined</span>
              <strong>{fmtNum(wData.summary.studentsDeclined)}</strong>
              <small>Negative delta</small>
            </article>
          </div>

          <div className="sb-stats-two-col">
            <section className="sb-card">
              <h2>Platform Growth Comparison</h2>
              <div className="table-scroll sb-mt">
                <table>
                  <thead>
                    <tr><th>Platform</th><th>Last Week</th><th>This Week</th><th>Growth</th></tr>
                  </thead>
                  <tbody>
                    {wData.problemGrowth.map(r => (
                      <tr key={r.platform}>
                        <td><strong>{r.platform}</strong></td>
                        <td>{fmtNum(r.lastWeek)}</td>
                        <td>{fmtNum(r.thisWeek)}</td>
                        <td className={r.growth > 0 ? 'sb-pos' : r.growth < 0 ? 'sb-neg' : ''}>
                          {r.growth > 0 ? `+${fmtNum(r.growth)}` : fmtNum(r.growth)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="sb-card">
              <h2>Contest Growth Comparison</h2>
              <div className="table-scroll sb-mt">
                <table>
                  <thead>
                    <tr><th>Platform</th><th>Last Week</th><th>This Week</th><th>Growth</th></tr>
                  </thead>
                  <tbody>
                    {wData.contestGrowth.map(r => (
                      <tr key={r.platform}>
                        <td><strong>{r.platform}</strong></td>
                        <td>{fmtNum(r.lastWeek)}</td>
                        <td>{fmtNum(r.thisWeek)}</td>
                        <td className={r.growth > 0 ? 'sb-pos' : r.growth < 0 ? 'sb-neg' : ''}>
                          {r.growth > 0 ? `+${fmtNum(r.growth)}` : fmtNum(r.growth)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="sb-card">
            <h2>Top 10 Weekly Performers</h2>
            {wData.topPerformers.length === 0 ? (
              <p className="sb-muted sb-mt">No active student records in this filter yet.</p>
            ) : (
              <div className="table-scroll sb-mt">
                <table>
                  <thead>
                    <tr>
                      <th>Rank</th><th>Roll No</th><th>Name</th><th>Dept</th><th>Year</th><th>Sec</th>
                      <th>Problems Δ</th><th>Contests Δ</th><th>Badges Δ</th><th>Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {wData.topPerformers.map(p => (
                      <tr key={p.userId}>
                        <td><strong>#{p.rank}</strong></td>
                        <td>{p.rollNumber || '—'}</td>
                        <td>{p.fullName}</td>
                        <td>{p.branch || '—'}</td>
                        <td>{p.year || '—'}</td>
                        <td>{p.section || '—'}</td>
                        <td className={p.problemsDelta > 0 ? 'sb-pos' : ''}>{p.problemsDelta > 0 ? `+${p.problemsDelta}` : p.problemsDelta}</td>
                        <td className={p.contestsDelta > 0 ? 'sb-pos' : ''}>{p.contestsDelta > 0 ? `+${p.contestsDelta}` : p.contestsDelta}</td>
                        <td className={p.badgesDelta > 0 ? 'sb-pos' : ''}>{p.badgesDelta > 0 ? `+${p.badgesDelta}` : p.badgesDelta}</td>
                        <td><strong>{fmtNum(p.activityScore)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
