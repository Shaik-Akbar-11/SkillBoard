import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { BRANCHES, SEMESTER_OPTIONS, effectiveSemesterOf, fmtNum } from '../../features/student/studentConstants.js';
import PaginationBar from '../../features/student/components/PaginationBar.jsx';
import StudentDetailDrawer from './StudentDetailDrawer.jsx';
import '../../features/student/pages/student.css';

const PAGE_SIZE = 15;

export default function RolePlacementPage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { authorized } = useAuth();
  const prefix = isAdmin ? '/admin' : '/hod';

  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | eligible | ineligible
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [criteriaForm, setCriteriaForm] = useState(null);
  const [showCriteria, setShowCriteria] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [selectedAchievements, setSelectedAchievements] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (isAdmin && branch) qs.set('branch', branch);
      if (semester) qs.set('semester', semester);
      if (section) qs.set('section', section);
      if (search.trim()) qs.set('q', search.trim());
      const res = await authorized(`${prefix}/placement?${qs.toString()}`);
      setData(res);
      setCriteriaForm(res.criteria);
      setPage(1);
    } catch (err) {
      setError(err.message || 'Could not evaluate placement eligibility.');
    } finally {
      setLoading(false);
    }
  }, [authorized, prefix, isAdmin, branch, semester, section, search]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  async function saveCriteria(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await authorized('/admin/placement/criteria', { method: 'PUT', body: criteriaForm });
      setNotice('Placement eligibility criteria updated.');
      setShowCriteria(false);
      load();
    } catch (err) {
      setError(err.message || 'Could not save criteria.');
    } finally {
      setSaving(false);
    }
  }

  async function openStudent(userId) {
    setSelectedStudent(null);
    setSelectedProjects([]);
    setSelectedAchievements([]);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await authorized(`${prefix}/students/${encodeURIComponent(userId)}`);
      setSelectedStudent(res.student);
      setSelectedProjects(res.projects || []);
      setSelectedAchievements(res.achievements || []);
    } catch (err) {
      setDetailError(err.message || 'Could not load student details.');
    } finally {
      setDetailLoading(false);
    }
  }

  function exportEligibleCsv(onlyEligible = true) {
    const rows = (data?.students || []).filter(s => (!onlyEligible ? true : s.eligible));
    const header = ['Roll No', 'Name', 'Branch', 'Section', 'Semester', 'Score', 'Solved', 'Contests', 'LC Rating', 'CC Rating', 'CF Rating', 'GitHub Contribs', 'Status', 'Gaps'];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...rows.map(s => [
        s.rollNumber, s.fullName, s.branch, s.section, effectiveSemesterOf(s) ? `Sem ${effectiveSemesterOf(s)}` : '',
        s.skillScore, s.totalProblemsSolved, s.totalContestsAttended,
        s.leetcodeRating, s.codechefRating, s.codeforcesRating, s.githubContributions,
        s.eligible ? 'Eligible' : 'Not Eligible', s.reasons.join('; '),
      ].map(esc).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SkillBoard-Placement-${onlyEligible ? 'Eligible' : 'All'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const allStudents = data?.students || [];
  const filtered = statusFilter === 'eligible'
    ? allStudents.filter(s => s.eligible)
    : statusFilter === 'ineligible'
      ? allStudents.filter(s => !s.eligible)
      : allStudents;
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Placement Eligibility</h1>
          <p>{isAdmin ? 'Configure placement thresholds and shortlist eligible students across all branches.' : `Eligible students in ${data?.branch || 'your department'} based on admin placement criteria.`}</p>
        </div>
        <div className="sb-compact-right">
          {isAdmin && (
            <button type="button" className="secondary" onClick={() => setShowCriteria(v => !v)}>
              {showCriteria ? 'Close Criteria' : 'Edit Criteria'}
            </button>
          )}
          <button type="button" className="primary" onClick={() => exportEligibleCsv(true)} disabled={!data?.eligibleCount}>
            ↓ Export Eligible CSV ({data?.eligibleCount || 0})
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {isAdmin && showCriteria && criteriaForm && (
        <section className="sb-card">
          <h2>Placement Criteria Settings</h2>
          <form className="sb-form-grid sb-mt" onSubmit={saveCriteria}>
            {[
              ['minSkillScore', 'Min Skill Score'],
              ['minProblemsSolved', 'Min Problems Solved'],
              ['minContestsAttended', 'Min Contests'],
              ['minLeetCodeRating', 'Min LeetCode Rating'],
              ['minCodeChefRating', 'Min CodeChef Rating'],
              ['minCodeforcesRating', 'Min Codeforces Rating'],
              ['minGithubContributions', 'Min GitHub Contribs'],
              ['minStreak', 'Min Streak (days)'],
              ['minConnectedPlatforms', 'Min Linked Platforms'],
            ].map(([key, label]) => (
              <label key={key} className="field">
                {label}
                <input
                  className="input"
                  type="number"
                  min="0"
                  value={criteriaForm[key] ?? 0}
                  onChange={e => setCriteriaForm({ ...criteriaForm, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <div className="field" style={{ gridColumn: '1 / -1' }}>
              <span>Allowed Semesters (Odd: S1/S3/S5/S7 · Even: S2/S4/S6/S8)</span>
              <div className="sb-segmented">
                {[1, 2, 3, 4, 5, 6, 7, 8].map(sem => {
                  const currentList = criteriaForm.allowedSemesters?.length
                    ? criteriaForm.allowedSemesters
                    : (criteriaForm.allowedYears || [1, 2, 3, 4]).flatMap(y => [y * 2 - 1, y * 2]);
                  const active = currentList.includes(sem);
                  return (
                    <button
                      key={sem}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? currentList.filter(x => x !== sem) : [...currentList, sem].sort((a, b) => a - b);
                        const allowedSemesters = next.length ? next : [sem];
                        const allowedYears = [...new Set(allowedSemesters.map(s => Math.ceil(s / 2)))].sort((a, b) => a - b);
                        setCriteriaForm({ ...criteriaForm, allowedSemesters, allowedYears });
                      }}
                    >
                      S{sem}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              <button type="button" className="secondary" onClick={() => setShowCriteria(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save Criteria'}</button>
            </div>
          </form>
        </section>
      )}

      <div className="sb-kpi-grid sb-kpi-4">
        <article className="sb-kpi sb-kpi-dark">
          <span>Eligible Students</span>
          <strong>{fmtNum(data?.eligibleCount || 0)}</strong>
          <small>Meet all criteria</small>
        </article>
        <article className="sb-kpi">
          <span>Not Eligible</span>
          <strong>{fmtNum(data?.notEligibleCount || 0)}</strong>
          <small>Below threshold</small>
        </article>
        <article className="sb-kpi">
          <span>Total Evaluated</span>
          <strong>{fmtNum(data?.totalInScope || 0)}</strong>
          <small>Current filter scope</small>
        </article>
        <article className="sb-kpi">
          <span>Min Score / Solved</span>
          <strong>{data?.criteria ? `${data.criteria.minSkillScore} / ${data.criteria.minProblemsSolved}` : '—'}</strong>
          <small>Active thresholds</small>
        </article>
      </div>

      <section className="sb-card sb-lb-controls">
        <div className="sb-lb-row sb-lb-row-split">
          <div className="sb-filter-controls">
            <div className="sb-segmented" role="tablist">
              <button type="button" role="tab" aria-pressed={statusFilter === 'all'} onClick={() => { setStatusFilter('all'); setPage(1); }}>All ({allStudents.length})</button>
              <button type="button" role="tab" aria-pressed={statusFilter === 'eligible'} onClick={() => { setStatusFilter('eligible'); setPage(1); }}>Eligible ({data?.eligibleCount || 0})</button>
              <button type="button" role="tab" aria-pressed={statusFilter === 'ineligible'} onClick={() => { setStatusFilter('ineligible'); setPage(1); }}>Not Eligible ({data?.notEligibleCount || 0})</button>
            </div>
            {isAdmin && (
              <select className="input" value={branch} onChange={e => setBranch(e.target.value)} style={{ maxWidth: 160 }}>
                <option value="">All Branches</option>
                {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            )}
            <select className="input" value={semester} onChange={e => setSemester(e.target.value)} style={{ maxWidth: 165 }}>
              <option value="">All Semesters</option>
              {SEMESTER_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select className="input" value={section} onChange={e => setSection(e.target.value)} style={{ maxWidth: 120 }}>
              <option value="">All Sec</option>
              {['A', 'B', 'C', 'D'].map(s => <option key={s} value={s}>Sec {s}</option>)}
            </select>
          </div>
          <input className="input sb-lb-search" type="search" placeholder="Search roll no or name…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </section>

      <section className="sb-card">
        {loading ? (
          <div className="sb-loading">Evaluating placement eligibility…</div>
        ) : filtered.length === 0 ? (
          <div className="sb-empty-state"><h3>No students match this filter</h3></div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Roll No</th><th>Name</th><th>Dept / Sec</th><th>Semester</th><th>Score</th><th>Solved</th>
                    <th>Contests</th><th>LC / CC / CF</th><th>Status</th><th>Gap Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(s => (
                    <tr key={s.userId} className="sb-row-clickable" onClick={() => openStudent(s.userId)}>
                      <td><strong>{s.rollNumber || '—'}</strong></td>
                      <td>{s.fullName}</td>
                      <td>{s.branch}{s.section ? ` / ${s.section}` : ''}</td>
                      <td>{effectiveSemesterOf(s) ? `Sem ${effectiveSemesterOf(s)}` : '—'}</td>
                      <td><strong>{fmtNum(s.skillScore)}</strong></td>
                      <td>{fmtNum(s.totalProblemsSolved)}</td>
                      <td>{fmtNum(s.totalContestsAttended)}</td>
                      <td className="sb-nowrap">{`${s.leetcodeRating || '—'} / ${s.codechefRating || '—'} / ${s.codeforcesRating || '—'}`}</td>
                      <td>
                        <span className={`sb-status ${s.eligible ? 'sb-status-synced' : 'sb-status-error'}`}>
                          {s.eligible ? 'Eligible' : 'Not Eligible'}
                        </span>
                      </td>
                      <td className="sb-muted">{s.eligible ? 'All criteria met' : s.reasons.slice(0, 2).join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar page={page} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} itemLabel="students" />
          </>
        )}
      </section>

      {(selectedStudent || detailLoading || detailError) && (
        <StudentDetailDrawer
          student={selectedStudent}
          projects={selectedProjects}
          achievements={selectedAchievements}
          loading={detailLoading}
          error={detailError}
          onClose={() => { setSelectedStudent(null); setDetailError(''); setDetailLoading(false); }}
        />
      )}
    </main>
  );
}
