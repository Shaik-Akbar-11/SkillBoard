import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { BRANCHES, YEARS, fmtNum } from '../../features/student/studentConstants.js';
import PaginationBar from '../../features/student/components/PaginationBar.jsx';
import StudentDetailDrawer from './StudentDetailDrawer.jsx';
import '../../features/student/pages/student.css';

const PAGE_SIZE = 15;

export default function RolePlacementPage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { user, authorized } = useAuth();
  const canEditCriteria = isAdmin || ['HOD', 'DEPUTY_HOD'].includes(user?.role);
  const prefix = isAdmin ? '/admin' : '/hod';

  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [section, setSection] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | eligible | ineligible
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [availableBranches, setAvailableBranches] = useState([]);
  const [criteriaForm, setCriteriaForm] = useState(null);
  const [showCriteria, setShowCriteria] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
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
      if (year) qs.set('year', year);
      if (section) qs.set('section', section);
      if (search.trim()) qs.set('q', search.trim());
      const reqs = [authorized(`${prefix}/placement?${qs.toString()}`)];
      if (isAdmin) reqs.push(authorized('/admin/departments').catch(() => ({ departments: [] })));
      const [res, deptRes] = await Promise.all(reqs);
      setData(res);
      if (deptRes?.departments) setAvailableBranches(deptRes.departments.map(d => d.code));
      setCriteriaForm(res.criteria);
      setPage(1);
    } catch (err) {
      setError(err.message || 'Could not evaluate placement eligibility.');
    } finally {
      setLoading(false);
    }
  }, [authorized, prefix, isAdmin, branch, year, section, search]);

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
      const endpoint = isAdmin ? '/admin/placement/criteria' : '/hod/placement/criteria';
      await authorized(endpoint, { method: 'PUT', body: criteriaForm });
      setNotice(isAdmin ? 'College placement eligibility criteria updated.' : `${data?.branch || 'Department'} placement eligibility criteria updated.`);
      setShowCriteria(false);
      load();
    } catch (err) {
      setError(err.message || 'Could not save criteria.');
    } finally {
      setSaving(false);
    }
  }

  async function resetBranchCriteria() {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await authorized('/hod/placement/criteria', { method: 'DELETE' });
      setNotice(`${data?.branch || 'Department'} placement criteria reset to college defaults.`);
      setShowCriteria(false);
      load();
    } catch (err) {
      setError(err.message || 'Could not reset criteria.');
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
    const header = ['Roll No', 'Name', 'Branch', 'Section', 'Year', 'CGPA', 'Score', 'Solved', 'Contests', 'LC Rating', 'CC Rating', 'CF Rating', 'GitHub Contribs', 'Status', 'Gaps'];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [
      header.join(','),
      ...rows.map(s => [
        s.rollNumber, s.fullName, s.branch, s.section, s.year ? `Year ${s.year}` : '',
        s.cgpa !== null && s.cgpa !== undefined ? Number(s.cgpa).toFixed(2) : '',
        s.skillScore, s.totalProblemsSolved, s.totalContestsAttended,
        s.leetcodeRating, s.codechefRating, s.codeforcesRating, s.githubContributions,
        s.eligible ? 'Eligible' : 'Not Eligible', s.reasons.join('; '),
      ].map(esc).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SkillKrama-Placement-${onlyEligible ? 'Eligible' : 'All'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const branchChoices = Array.from(new Set([...availableBranches, ...BRANCHES])).sort();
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
          <p>{isAdmin ? 'Configure placement thresholds and shortlist eligible students across all branches.' : `Configure criteria and shortlist eligible students in ${data?.branch || 'your department'}.`}</p>
        </div>
        <div className="sb-compact-right">
          {canEditCriteria && (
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

      {canEditCriteria && showCriteria && criteriaForm && (
        <section className="sb-card">
          <h2>{isAdmin ? 'Placement Criteria Settings' : `${data?.branch || 'Department'} Placement Criteria Settings`}</h2>
          {!isAdmin && (
            <p className="sb-muted">
              {data?.isCustomCriteria
                ? `Custom thresholds active for ${data?.branch || 'your department'}. Other branches remain unaffected.`
                : `Currently using college default thresholds. Saving creates custom criteria for ${data?.branch || 'your department'} only.`}
            </p>
          )}
          <form className="sb-form-grid sb-mt" onSubmit={saveCriteria}>
            {[
              ['minCgpa', 'Min CGPA (0–10)'],
              ['minSkillScore', 'Min Skill Score'],
              ['minProblemsSolved', 'Min Problems Solved'],
              ['minContestsAttended', 'Min Contests'],
            ].map(([key, label]) => (
              <label key={key} className="field">
                {label}
                <input
                  className="input"
                  type="number"
                  min="0"
                  max={key === 'minCgpa' ? '10' : undefined}
                  step={key === 'minCgpa' ? '0.01' : '1'}
                  value={criteriaForm[key] ?? 0}
                  onChange={e => setCriteriaForm({ ...criteriaForm, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <div className="field">
              <span>Allowed Years</span>
              <div className="sb-segmented">
                {YEARS.map(yr => {
                  const cur = criteriaForm.allowedYears?.length ? criteriaForm.allowedYears : [1, 2, 3, 4];
                  const active = cur.includes(yr);
                  return (
                    <button
                      key={yr}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? cur.filter(x => x !== yr) : [...cur, yr].sort((a, b) => a - b);
                        const allowedYears = next.length ? next : [yr];
                        const allowedSemesters = allowedYears.flatMap(y => [y * 2 - 1, y * 2]).sort((a, b) => a - b);
                        setCriteriaForm({ ...criteriaForm, allowedYears, allowedSemesters });
                      }}
                    >
                      Y{yr}
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="sb-link-pill"
                aria-expanded={showAdvanced}
                onClick={() => setShowAdvanced(v => !v)}
              >
                {showAdvanced ? 'Hide Advanced Platform Thresholds' : 'Show Advanced Platform Thresholds'}
              </button>
              <span className="sb-muted">
                {(() => {
                  const parts = [];
                  if (criteriaForm.minLeetCodeRating > 0) parts.push(`LC ${criteriaForm.minLeetCodeRating}`);
                  if (criteriaForm.minCodeChefRating > 0) parts.push(`CC ${criteriaForm.minCodeChefRating}`);
                  if (criteriaForm.minCodeforcesRating > 0) parts.push(`CF ${criteriaForm.minCodeforcesRating}`);
                  if (criteriaForm.minGithubContributions > 0) parts.push(`GH ${criteriaForm.minGithubContributions}`);
                  if (criteriaForm.minStreak > 0) parts.push(`Streak ${criteriaForm.minStreak}d`);
                  if (criteriaForm.minConnectedPlatforms > 0) parts.push(`Linked ${criteriaForm.minConnectedPlatforms}`);
                  return parts.length ? `Active: ${parts.join(' · ')}` : 'No extra platform limits';
                })()}
              </span>
            </div>
            {showAdvanced && [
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
                  step="1"
                  value={criteriaForm[key] ?? 0}
                  onChange={e => setCriteriaForm({ ...criteriaForm, [key]: Number(e.target.value) })}
                />
              </label>
            ))}
            <div className="sb-form-actions" style={{ gridColumn: '1 / -1' }}>
              {!isAdmin && data?.isCustomCriteria && (
                <button type="button" className="secondary" onClick={resetBranchCriteria} disabled={saving}>
                  Reset to College Default
                </button>
              )}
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
          <span>CGPA / Score / Solved</span>
          <strong>
            {data?.criteria
              ? `${data.criteria.minCgpa > 0 ? Number(data.criteria.minCgpa).toFixed(2) : 'Any'} / ${data.criteria.minSkillScore} / ${data.criteria.minProblemsSolved}`
              : '—'}
          </strong>
          <small>{data?.isCustomCriteria ? `Custom for ${data?.branch || 'branch'}` : 'College default'}</small>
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
                {branchChoices.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            )}
            <select className="input" value={year} onChange={e => setYear(e.target.value)} style={{ maxWidth: 130 }}>
              <option value="">All Years</option>
              {YEARS.map(y => <option key={y} value={y}>Year {y}</option>)}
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
                    <th>Roll No</th><th>Name</th><th>Dept / Sec</th><th>Year</th><th>CGPA</th><th>Score</th><th>Solved</th>
                    <th>Contests</th><th>LC / CC / CF</th><th>Status</th><th>Gap Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(s => (
                    <tr key={s.userId} className="sb-row-clickable" onClick={() => openStudent(s.userId)}>
                      <td><strong>{s.rollNumber || '—'}</strong></td>
                      <td className="sb-col-name" title={s.fullName}>{s.fullName}</td>
                      <td>{s.branch}{s.section ? ` / ${s.section}` : ''}</td>
                      <td>{s.year ? `Y${s.year}` : '—'}</td>
                      <td className="sb-nowrap">{s.cgpa !== null && s.cgpa !== undefined ? Number(s.cgpa).toFixed(2) : '—'}</td>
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
