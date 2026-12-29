import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import { BRANCHES, fmtDate } from '../../features/student/studentConstants.js';
import { ACHIEVEMENT_TYPES, achievementMeta } from '../../features/student/pages/ProjectsPage.jsx';
import PaginationBar from '../../features/student/components/PaginationBar.jsx';
import StudentDetailDrawer from './StudentDetailDrawer.jsx';
import '../../features/student/pages/student.css';

const PAGE_SIZE = 12;

export default function RoleShowcasePage({ role }) {
  const isAdmin = role === 'ADMIN';
  const { authorized, authorizedFetch } = useAuth();

  const [tab, setTab] = useState('achievements');
  const [branchLabel, setBranchLabel] = useState('');
  const [availableBranches, setAvailableBranches] = useState([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');
  const [projects, setProjects] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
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
      if (isAdmin && branchFilter) qs.set('branch', branchFilter);
      if (sectionFilter) qs.set('section', sectionFilter);
      if (categoryFilter) qs.set('category', categoryFilter);
      if (search.trim()) qs.set('q', search.trim());
      const endpoint = (isAdmin ? '/admin/showcase' : '/hod/showcase') + (qs.toString() ? '?' + qs.toString() : '');
      const requests = [authorized(endpoint)];
      if (isAdmin) requests.push(authorized('/admin/overview'));
      const [res, ov] = await Promise.all(requests);
      setProjects(res.projects || []);
      setAchievements(res.achievements || []);
      if (res.branch) setBranchLabel(res.branch);
      if (ov?.branches) setAvailableBranches(ov.branches.map(b => b.branch));
      setPage(1);
    } catch (err) {
      setError(err.message || 'Could not load student showcase.');
    } finally {
      setLoading(false);
    }
  }, [authorized, isAdmin, branchFilter, sectionFilter, categoryFilter, search]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  async function openStudent(userId) {
    if (!userId) return;
    setSelectedStudent(null);
    setSelectedProjects([]);
    setSelectedAchievements([]);
    setDetailError('');
    setDetailLoading(true);
    try {
      const res = await authorized(`${isAdmin ? '/admin/students' : '/hod/students'}/${encodeURIComponent(userId)}`);
      setSelectedStudent(res.student);
      setSelectedProjects(res.projects || []);
      setSelectedAchievements(res.achievements || []);
    } catch (err) {
      setDetailError(err.message || 'Could not load student details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function openCertificatePdf(a) {
    setError('');
    try {
      const prefix = isAdmin ? '/admin' : '/hod';
      const res = await authorizedFetch(`${prefix}/achievements/${encodeURIComponent(a.id)}/certificate`);
      if (!res.ok) throw new Error('Could not open certificate PDF.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err.message || 'Could not open certificate PDF.');
    }
  }

  const branchChoices = Array.from(new Set([...availableBranches, ...BRANCHES])).sort();
  const activeItems = tab === 'projects' ? projects : achievements;
  const visible = activeItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>{isAdmin ? 'College Achievements & Projects' : `${branchLabel || 'Department'} Achievements & Projects`}</h1>
          <p>Review hackathon winnings, competition results, participations, and projects posted by students.</p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Switch Achievements or Projects">
            <button type="button" role="tab" aria-pressed={tab === 'achievements'} onClick={() => { setTab('achievements'); setPage(1); }}>
              Achievements ({achievements.length})
            </button>
            <button type="button" role="tab" aria-pressed={tab === 'projects'} onClick={() => { setTab('projects'); setPage(1); }}>
              Projects ({projects.length})
            </button>
          </div>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}

      <section className="sb-card sb-lb-controls">
        <div className="sb-lb-row sb-lb-row-split">
          <div className="sb-filter-controls">
            {isAdmin && (
              <div className="sb-segmented" role="tablist" aria-label="Filter by branch">
                <button type="button" role="tab" aria-pressed={branchFilter === ''} onClick={() => setBranchFilter('')}>All Branches</button>
                {branchChoices.filter(b => availableBranches.includes(b) || b === branchFilter).map(b => (
                  <button key={b} type="button" role="tab" aria-pressed={branchFilter === b} onClick={() => setBranchFilter(b)}>{b}</button>
                ))}
              </div>
            )}
            <div className="sb-segmented" role="tablist" aria-label="Filter by section">
              <button type="button" role="tab" aria-pressed={sectionFilter === ''} onClick={() => setSectionFilter('')}>All Sec</button>
              {['A', 'B', 'C', 'D'].map(sec => (
                <button key={sec} type="button" role="tab" aria-pressed={sectionFilter === sec} onClick={() => setSectionFilter(sec)}>{sec}</button>
              ))}
            </div>
          </div>
          <input
            className="input sb-lb-search"
            type="search"
            placeholder="Search title, tech, roll no, or name…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {tab === 'achievements' && (
          <div className="sb-lb-row">
            <span className="sb-lb-label">Category</span>
            <div className="sb-segmented" role="tablist" aria-label="Filter by achievement category">
              <button type="button" role="tab" aria-pressed={categoryFilter === ''} onClick={() => setCategoryFilter('')}>All</button>
              {ACHIEVEMENT_TYPES.map(t => (
                <button key={t.key} type="button" role="tab" aria-pressed={categoryFilter === t.key} onClick={() => setCategoryFilter(t.key)}>
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {loading ? (
        <div className="sb-card sb-loading">Loading submissions…</div>
      ) : activeItems.length === 0 ? (
        <section className="sb-card sb-empty-state">
          <h3>No {tab} posted yet</h3>
          <p className="sb-muted">Submissions from students matching this filter will appear here automatically.</p>
        </section>
      ) : (
        <section className="sb-card">
          <div className="sb-showcase-grid">
            {tab === 'projects'
              ? visible.map(p => (
                  <article key={p.id} className="sb-showcase-card">
                    <div className="spread">
                      <span className="sb-status sb-status-linked">Team of {p.teamSize}</span>
                      <small className="sb-muted">{p.createdAt ? fmtDate(p.createdAt) : ''}</small>
                    </div>
                    <h3>{p.title}</h3>
                    <button type="button" className="sb-inline-link" onClick={() => openStudent(p.student?.userId)}>
                      {p.student?.fullName} ({p.student?.rollNumber || '—'} · {p.student?.branch}{p.student?.section ? `/${p.student.section}` : ''})
                    </button>
                    <p className="sb-muted">{p.summary}</p>
                    {p.techStack?.length > 0 && (
                      <div className="sb-chip-row">
                        {p.techStack.map(t => <span key={t} className="sb-mini-chip">{t}</span>)}
                      </div>
                    )}
                    <div className="sb-showcase-foot">
                      <div className="sb-hero-actions">
                        {p.repoUrl && <a className="sb-link-pill" href={p.repoUrl} target="_blank" rel="noreferrer">GitHub ↗</a>}
                        {p.liveUrl && <a className="sb-link-pill" href={p.liveUrl} target="_blank" rel="noreferrer">Live Demo ↗</a>}
                      </div>
                      <button type="button" className="sb-link-pill" onClick={() => openStudent(p.student?.userId)}>View Student →</button>
                    </div>
                  </article>
                ))
              : visible.map(a => {
                  const meta = achievementMeta(a.category);
                  return (
                    <article key={a.id} className="sb-showcase-card sb-ach-card">
                      <div className="spread">
                        <span className={`sb-status sb-status-${meta.tone}`}>{meta.label}</span>
                        <small className="sb-muted">{a.achievedOn ? fmtDate(a.achievedOn) : 'Date N/A'}</small>
                      </div>
                      <h3>{a.title}</h3>
                      <button type="button" className="sb-inline-link" onClick={() => openStudent(a.student?.userId)}>
                        {a.student?.fullName} ({a.student?.rollNumber || '—'} · {a.student?.branch}{a.student?.section ? `/${a.student.section}` : ''})
                      </button>
                      {(a.position || a.organizer) && (
                        <p className="sb-ach-meta">
                          {a.position && <strong>{a.position}</strong>}
                          {a.position && a.organizer && <span> · </span>}
                          {a.organizer && <span>{a.organizer}</span>}
                        </p>
                      )}
                      {a.description && <p className="sb-muted">{a.description}</p>}
                      <div className="sb-showcase-foot">
                        <div className="sb-hero-actions">
                          {a.hasCertificatePdf ? (
                            <button type="button" className="sb-link-pill" onClick={() => openCertificatePdf(a)}>
                              Certificate PDF ↗
                            </button>
                          ) : a.proofUrl ? (
                            <a className="sb-link-pill" href={a.proofUrl} target="_blank" rel="noreferrer">Certificate ↗</a>
                          ) : null}
                        </div>
                        <button type="button" className="sb-link-pill" onClick={() => openStudent(a.student?.userId)}>View Student →</button>
                      </div>
                    </article>
                  );
                })}
          </div>
          <PaginationBar
            page={page}
            totalItems={activeItems.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel={tab}
          />
        </section>
      )}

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
