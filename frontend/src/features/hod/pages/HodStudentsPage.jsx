import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum } from '../../student/studentConstants.js';
import PaginationBar from '../../student/components/PaginationBar.jsx';
import StudentDetailDrawer from '../../../components/common/StudentDetailDrawer.jsx';
import '../../student/pages/student.css';

const PAGE_SIZE = 15;

export default function HodStudentsPage() {
  const { authorized, authorizedFetch } = useAuth();
  const [params, setParams] = useSearchParams();
  const [branch, setBranch] = useState('');
  const [summary, setSummary] = useState(null);
  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);
  const [section, setSection] = useState(params.get('section') || '');
  const [yearFilter, setYearFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [selectedAchievements, setSelectedAchievements] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async (sec = '', q = '') => {
    setError('');
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sec) qs.set('section', sec);
      if (q.trim()) qs.set('q', q.trim());
      const res = await authorized('/hod/students' + (qs.toString() ? '?' + qs.toString() : ''));
      setBranch(res.branch);
      setSummary(res.summary);
      setSections(res.sections || []);
      setStudents(res.students || []);
      setPage(1);
    } catch (err) {
      setError(err.message || 'Could not load department students.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => {
    const t = setTimeout(() => load(section, search), 180);
    return () => clearTimeout(t);
  }, [section, search, load]);

  function selectSection(sec) {
    setSection(sec);
    setParams(sec ? { section: sec } : {});
  }

  async function openStudent(userId) {
    if (!userId) return;
    setSelectedStudent(null);
    setSelectedProjects([]);
    setSelectedAchievements([]);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await authorized(`/hod/students/${encodeURIComponent(userId)}`);
      setSelectedStudent(res.student);
      setSelectedProjects(res.projects || []);
      setSelectedAchievements(res.achievements || []);
    } catch (err) {
      setDetailError(err.message || 'Could not load student details.');
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDrawer() {
    setSelectedStudent(null);
    setDetailError('');
    setDetailLoading(false);
  }

  async function exportCsv() {
    setError('');
    try {
      const res = await authorizedFetch('/hod/students/export');
      if (!res.ok) throw new Error('Could not export CSV report.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rvrjc-${(branch || 'branch').toLowerCase()}-students.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  const filteredStudents = students.filter(s => {
    if (yearFilter && String(s.year || '') !== yearFilter) return false;
    if (semesterFilter && String(s.semester || '') !== semesterFilter) return false;
    return true;
  });
  const visible = filteredStudents.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{branch ? `${branch} Students` : 'Department Students'}</h1>
          <p>Tap any student row to view full stats and contact options.</p>
        </div>
        <div className="sb-compact-right">
          <span className="sb-stat-badge">
            <span>MATCHING</span>
            <strong>{fmtNum(students.length)}</strong>
          </span>
          <Link to="/hod/leaderboard" className="secondary sb-header-link-btn">
            Top 10 / 50 Rankings →
          </Link>
          <button type="button" className="primary" onClick={exportCsv} disabled={!branch || !students.length}>
            ↓ Export CSV
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      <section className="sb-card sb-filter-bar" style={{ padding: '14px 20px' }}>
        <div className="sb-segmented" role="tablist" aria-label="Filter by section">
          <button type="button" role="tab" aria-pressed={section === ''} onClick={() => selectSection('')}>
            All ({summary?.totalStudents ?? 0})
          </button>
          {sections.map(sec => (
            <button key={sec} type="button" role="tab" aria-pressed={section === sec} onClick={() => selectSection(sec)}>
              Sec {sec} ({summary?.sectionCounts?.[sec] ?? 0})
            </button>
          ))}
        </div>
        <div className="sb-filter-controls">
          <select className="input" value={yearFilter} onChange={e => { setYearFilter(e.target.value); setPage(1); }} style={{ maxWidth: 112 }}>
            <option value="">All Years</option>
            {[1, 2, 3, 4].map(y => <option key={y} value={String(y)}>Year {y}</option>)}
          </select>
          <select className="input" value={semesterFilter} onChange={e => { setSemesterFilter(e.target.value); setPage(1); }} style={{ maxWidth: 118 }}>
            <option value="">All Sems</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map(sm => <option key={sm} value={String(sm)}>Sem {sm}</option>)}
          </select>
          <input
            className="input"
            type="search"
            placeholder="Search roll no or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </section>

      <section className="sb-card">
        {loading ? (
          <div className="sb-loading">Loading {branch} students…</div>
        ) : students.length === 0 ? (
          <div className="sb-empty-state">
            <h3>No students found</h3>
            <p className="sb-muted">Clear the search query or pick another section filter above.</p>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Roll No</th>
                    <th>Student Name</th>
                    <th>Sec</th>
                    <th>Score</th>
                    <th>Solved</th>
                    <th>Contests</th>
                    <th>Streak</th>
                    <th>LC / CC / CF</th>
                    <th>GitHub</th>
                    <th>Portfolio</th>
                    <th>Handles</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((s, idx) => {
                    const num = (page - 1) * PAGE_SIZE + idx + 1;
                    return (
                      <tr key={s.userId} className="sb-row-clickable" onClick={() => openStudent(s.userId)}>
                        <td>{num}</td>
                        <td><strong>{s.rollNumber || '—'}</strong></td>
                        <td>{s.fullName}</td>
                        <td>{s.section || '—'}</td>
                        <td><strong>{s.connectedCount > 0 || s.skillScore > 0 ? fmtNum(s.skillScore) : '—'}</strong></td>
                        <td>{s.connectedCount > 0 ? fmtNum(s.totalProblemsSolved) : '—'}</td>
                        <td>{s.connectedCount > 0 ? fmtNum(s.totalContestsAttended) : '—'}</td>
                        <td>{s.connectedCount > 0 ? `${fmtNum(s.consistencyStreak)}d` : '—'}</td>
                        <td className="sb-nowrap">
                          {s.connectedCount > 0
                            ? `${s.leetcodeRating || '—'} / ${s.codechefRating || '—'} / ${s.codeforcesRating || '—'}`
                            : 'No linked data'}
                        </td>
                        <td>{s.connectedCount > 0 ? fmtNum(s.githubContributions) : '—'}</td>
                        <td className="sb-nowrap">
                          {(s.achievementsCount || 0) + (s.certificatesCount || 0) + (s.projectsCount || 0) > 0 ? (
                            <span className="sb-chip-row">
                              {s.achievementsCount > 0 && <span className="sb-mini-chip">{s.achievementsCount} Ach</span>}
                              {s.certificatesCount > 0 && <span className="sb-mini-chip">{s.certificatesCount} Cert</span>}
                              {s.projectsCount > 0 && <span className="sb-mini-chip">{s.projectsCount} Proj</span>}
                            </span>
                          ) : '—'}
                        </td>
                        <td>
                          <span className={`sb-status ${s.connectedCount > 0 ? 'sb-status-synced' : 'sb-status-unranked'}`}>
                            {s.connectedCount > 0 ? `${s.connectedCount} linked` : 'Unranked'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sb-link-pill"
                            onClick={e => {
                              e.stopPropagation();
                              openStudent(s.userId);
                            }}
                          >
                            View Stats →
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              totalItems={filteredStudents.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="students"
            />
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
          onClose={closeDrawer}
        />
      )}
    </main>
  );
}
