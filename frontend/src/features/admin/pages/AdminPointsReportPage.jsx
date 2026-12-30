import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtNum } from '../../student/studentConstants.js';
import PaginationBar from '../../student/components/PaginationBar.jsx';
import StudentDetailDrawer from '../../../components/common/StudentDetailDrawer.jsx';
import '../admin.css';
import '../../student/pages/student.css';

const PAGE_SIZE = 20;

export default function AdminPointsReportPage() {
  const { authorized } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [selectedAchievements, setSelectedAchievements] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authorized('/admin/analytics');
      setData(res);
    } catch (err) {
      setError(err.message || 'Could not load points report.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { load(); }, [load]);

  const students = data?.students || [];
  const branches = data?.branches || [];
  const sections = (data?.sections || []).map(s => s.section).filter(s => s && s !== '—');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter(s => {
      if (deptFilter && (s.branch || '').toUpperCase() !== deptFilter) return false;
      if (sectionFilter && (s.section || '').toUpperCase() !== sectionFilter) return false;
      if (q && ![s.rollNumber, s.fullName, s.branch, s.section].some(v => String(v || '').toLowerCase().includes(q))) return false;
      return true;
    });
  }, [students, deptFilter, sectionFilter, search]);

  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function openStudent(userId) {
    if (!userId) return;
    setSelectedStudent(null);
    setSelectedProjects([]);
    setSelectedAchievements([]);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await authorized(`/admin/students/${encodeURIComponent(userId)}`);
      setSelectedStudent(res.student);
      setSelectedProjects(res.projects || []);
      setSelectedAchievements(res.achievements || []);
    } catch (err) {
      setDetailError(err.message || 'Could not load student details.');
    } finally {
      setDetailLoading(false);
    }
  }

  function exportCsv() {
    if (!filtered.length) return;
    const header = [
      'Roll No', 'Full Name', 'Branch', 'Section', 'Total Score',
      'Problems Pts', 'Ratings Pts', 'Contests Pts', 'Consistency Pts',
      'GitHub Pts', 'HackerRank Pts', 'Ach/Cert Pts', 'Projects Pts',
    ];
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      header.join(','),
      ...filtered.map(s => {
        const b = s.scoreBreakdown || {};
        return [
          s.rollNumber, s.fullName, s.branch, s.section, s.skillScore,
          b.problems || 0, b.ratings || 0, b.contests || 0, b.consistency || 0,
          b.github || 0, b.hackerrank || 0, b.achievements || 0, b.projects || 0,
        ].map(esc).join(',');
      }),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skillboard-points-report-${deptFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="sb-page">
      <header className="sb-la-head">
        <div>
          <h1>Points Report</h1>
          <div className="sb-la-live-row">
            <span>Detailed Skill Score component breakdown across all students.</span>
          </div>
        </div>
        <button type="button" className="sb-sync-blue-btn" onClick={exportCsv} disabled={!filtered.length}>
          <span>↓ Export Points CSV</span>
        </button>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      <section className="sb-card sb-filter-bar" style={{ padding: '14px 20px' }}>
        <div className="sb-filter-controls">
          <div className="sb-segmented" role="tablist" aria-label="Filter by department">
            <button type="button" role="tab" aria-pressed={deptFilter === ''} onClick={() => { setDeptFilter(''); setPage(1); }}>All Depts</button>
            {branches.map(b => (
              <button key={b.branch} type="button" role="tab" aria-pressed={deptFilter === b.branch} onClick={() => { setDeptFilter(b.branch); setPage(1); }}>
                {b.branch}
              </button>
            ))}
          </div>
          <div className="sb-segmented" role="tablist" aria-label="Filter by section">
            <button type="button" role="tab" aria-pressed={sectionFilter === ''} onClick={() => { setSectionFilter(''); setPage(1); }}>All Sec</button>
            {sections.map(sec => (
              <button key={sec} type="button" role="tab" aria-pressed={sectionFilter === sec} onClick={() => { setSectionFilter(sec); setPage(1); }}>
                {sec}
              </button>
            ))}
          </div>
        </div>
        <input
          className="input"
          type="search"
          placeholder="Search roll no or name…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </section>

      <section className="sb-card">
        {loading ? (
          <div className="sb-loading">Loading points report…</div>
        ) : filtered.length === 0 ? (
          <div className="sb-empty-state">
            <h3>No students match this filter</h3>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Roll No</th>
                    <th>Student Name</th>
                    <th>Dept / Sec</th>
                    <th>Problems</th>
                    <th>Ratings</th>
                    <th>Contests</th>
                    <th>Streak</th>
                    <th>GitHub</th>
                    <th>HR</th>
                    <th>Ach/Cert</th>
                    <th>Projects</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map(s => {
                    const b = s.scoreBreakdown || {};
                    return (
                      <tr key={s.userId} className="sb-row-clickable" onClick={() => openStudent(s.userId)}>
                        <td><strong>{s.rollNumber || '—'}</strong></td>
                        <td>{s.fullName}</td>
                        <td>{s.branch || '—'}{s.section ? ` / ${s.section}` : ''}</td>
                        <td>{fmtNum(b.problems || 0)}</td>
                        <td>{fmtNum(b.ratings || 0)}</td>
                        <td>{fmtNum(b.contests || 0)}</td>
                        <td>{fmtNum(b.consistency || 0)}</td>
                        <td>{fmtNum(b.github || 0)}</td>
                        <td>{fmtNum(b.hackerrank || 0)}</td>
                        <td>{fmtNum(b.achievements || 0)}</td>
                        <td>{fmtNum(b.projects || 0)}</td>
                        <td><strong>{fmtNum(s.skillScore || 0)}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={page}
              totalItems={filtered.length}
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
          onClose={() => {
            setSelectedStudent(null);
            setSelectedProjects([]);
            setSelectedAchievements([]);
            setDetailError('');
            setDetailLoading(false);
          }}
        />
      )}
    </main>
  );
}
