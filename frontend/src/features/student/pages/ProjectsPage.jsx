import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { fmtDate } from '../studentConstants.js';
import './student.css';

export const ACHIEVEMENT_TYPES = [
  { key: 'HACKATHON_WIN', label: 'Hackathon Win', tone: 'synced' },
  { key: 'COMPETITION_WIN', label: 'Competition Win', tone: 'pending' },
  { key: 'PARTICIPATION', label: 'Participation', tone: 'linked' },
  { key: 'CERTIFICATION', label: 'Certification', tone: 'linked' },
  { key: 'AWARD', label: 'Award', tone: 'synced' },
];

export function achievementMeta(key) {
  return ACHIEVEMENT_TYPES.find(t => t.key === key) || { key, label: key, tone: 'unranked' };
}

const EMPTY_PROJECT = {
  title: '',
  summary: '',
  techStack: '',
  repoUrl: '',
  liveUrl: '',
  teamSize: '1',
};

const EMPTY_ACHIEVEMENT = {
  title: '',
  category: 'HACKATHON_WIN',
  organizer: '',
  position: '',
  achievedOn: '',
  description: '',
  proofUrl: '',
};

export default function ProjectsPage() {
  const { authorized } = useAuth();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'projects' ? 'projects' : 'achievements');
  const [projects, setProjects] = useState([]);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [showProjForm, setShowProjForm] = useState(false);
  const [editingProjId, setEditingProjId] = useState(null);
  const [projForm, setProjForm] = useState(EMPTY_PROJECT);

  const [showAchForm, setShowAchForm] = useState(false);
  const [editingAchId, setEditingAchId] = useState(null);
  const [achForm, setAchForm] = useState(EMPTY_ACHIEVEMENT);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, aRes] = await Promise.all([
        authorized('/student/projects'),
        authorized('/student/achievements'),
      ]);
      setProjects(pRes.projects || []);
      setAchievements(aRes.achievements || []);
    } catch (err) {
      setError(err.message || 'Could not load projects and achievements.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { loadAll(); }, [loadAll]);

  function switchTab(next) {
    setTab(next);
    setError('');
    setNotice('');
    setParams(next === 'projects' ? { tab: 'projects' } : {});
  }

  function openNewProject() {
    setEditingProjId(null);
    setProjForm(EMPTY_PROJECT);
    setShowProjForm(true);
    setError('');
    setNotice('');
  }

  function openEditProject(p) {
    setEditingProjId(p.id);
    setProjForm({
      title: p.title || '',
      summary: p.summary || '',
      techStack: (p.techStack || []).join(', '),
      repoUrl: p.repoUrl || '',
      liveUrl: p.liveUrl || '',
      teamSize: String(p.teamSize || 1),
    });
    setShowProjForm(true);
    setError('');
    setNotice('');
  }

  async function saveProject(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body = {
        ...projForm,
        teamSize: Number(projForm.teamSize) || 1,
      };
      if (editingProjId) {
        const res = await authorized(`/student/projects/${encodeURIComponent(editingProjId)}`, { method: 'PUT', body });
        setProjects(prev => prev.map(p => (p.id === editingProjId ? res.project : p)));
        setNotice('Project updated — visible to your HOD and Admin.');
      } else {
        const res = await authorized('/student/projects', { method: 'POST', body });
        setProjects(prev => [res.project, ...prev]);
        setNotice('Project posted — now visible to your HOD and Admin.');
      }
      setShowProjForm(false);
      setEditingProjId(null);
      setProjForm(EMPTY_PROJECT);
    } catch (err) {
      setError(err.message || 'Could not save project.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject(id) {
    setError('');
    setNotice('');
    try {
      await authorized(`/student/projects/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setProjects(prev => prev.filter(p => p.id !== id));
      setNotice('Project deleted.');
    } catch (err) {
      setError(err.message || 'Could not delete project.');
    }
  }

  function openNewAchievement() {
    setEditingAchId(null);
    setAchForm(EMPTY_ACHIEVEMENT);
    setShowAchForm(true);
    setError('');
    setNotice('');
  }

  function openEditAchievement(a) {
    setEditingAchId(a.id);
    setAchForm({
      title: a.title || '',
      category: a.category || 'HACKATHON_WIN',
      organizer: a.organizer || '',
      position: a.position || '',
      achievedOn: a.achievedOn || '',
      description: a.description || '',
      proofUrl: a.proofUrl || '',
    });
    setShowAchForm(true);
    setError('');
    setNotice('');
  }

  async function saveAchievement(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (editingAchId) {
        const res = await authorized(`/student/achievements/${encodeURIComponent(editingAchId)}`, { method: 'PUT', body: achForm });
        setAchievements(prev => prev.map(a => (a.id === editingAchId ? res.achievement : a)));
        setNotice('Achievement updated.');
      } else {
        const res = await authorized('/student/achievements', { method: 'POST', body: achForm });
        setAchievements(prev => [res.achievement, ...prev]);
        setNotice('Achievement added — now visible to your HOD and Admin.');
      }
      setShowAchForm(false);
      setEditingAchId(null);
      setAchForm(EMPTY_ACHIEVEMENT);
    } catch (err) {
      setError(err.message || 'Could not save achievement.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAchievement(id) {
    setError('');
    setNotice('');
    try {
      await authorized(`/student/achievements/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setAchievements(prev => prev.filter(a => a.id !== id));
      setNotice('Achievement deleted.');
    } catch (err) {
      setError(err.message || 'Could not delete achievement.');
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Achievements &amp; Projects</h1>
          <p>Showcase your hackathon wins, competition results, participations, and built projects to your HOD and Admin.</p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Switch Achievements or Projects">
            <button type="button" role="tab" aria-pressed={tab === 'achievements'} onClick={() => switchTab('achievements')}>
              Achievements ({achievements.length})
            </button>
            <button type="button" role="tab" aria-pressed={tab === 'projects'} onClick={() => switchTab('projects')}>
              Projects ({projects.length})
            </button>
          </div>
          {tab === 'achievements' ? (
            <button type="button" className="primary" onClick={openNewAchievement}>+ Add Achievement</button>
          ) : (
            <button type="button" className="primary" onClick={openNewProject}>+ Post Project</button>
          )}
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {loading ? (
        <div className="sb-card sb-loading">Loading your projects and achievements…</div>
      ) : tab === 'projects' ? (
        <>
          {showProjForm && (
            <section className="sb-card">
              <div className="spread">
                <h2>{editingProjId ? 'Edit Project' : 'Post a New Project'}</h2>
                <button type="button" className="sb-link-pill" onClick={() => setShowProjForm(false)}>Cancel</button>
              </div>
              <form className="sb-profile-split-form" onSubmit={saveProject}>
                <div className="sb-form-grid">
                  <label className="field">
                    Project Title
                    <input className="input" required minLength={2} maxLength={120} placeholder="e.g. Campus Event Tracker" value={projForm.title} onChange={e => setProjForm({ ...projForm, title: e.target.value })} />
                  </label>
                  <label className="field">
                    Tech Stack (comma-separated)
                    <input className="input" maxLength={240} placeholder="e.g. React, Node.js, PostgreSQL" value={projForm.techStack} onChange={e => setProjForm({ ...projForm, techStack: e.target.value })} />
                  </label>
                  <label className="field">
                    Team Size
                    <input className="input" type="number" min="1" max="20" value={projForm.teamSize} onChange={e => setProjForm({ ...projForm, teamSize: e.target.value })} />
                  </label>
                  <label className="field">
                    GitHub / Repository URL
                    <input className="input" type="url" required placeholder="https://github.com/..." value={projForm.repoUrl} onChange={e => setProjForm({ ...projForm, repoUrl: e.target.value })} />
                  </label>
                  <label className="field">
                    Live Demo URL
                    <input className="input" type="url" required placeholder="https://your-demo.vercel.app" value={projForm.liveUrl} onChange={e => setProjForm({ ...projForm, liveUrl: e.target.value })} />
                  </label>
                </div>
                <label className="field">
                  Project Summary
                  <textarea className="input" rows={3} required minLength={10} maxLength={1000} placeholder="What problem does it solve and what did you build?" value={projForm.summary} onChange={e => setProjForm({ ...projForm, summary: e.target.value })} />
                </label>
                <div className="sb-form-actions">
                  <button type="button" className="secondary" onClick={() => setShowProjForm(false)}>Cancel</button>
                  <button type="submit" className="primary" disabled={busy}>
                    {busy ? 'Saving…' : (editingProjId ? 'Save Changes' : 'Post Project')}
                  </button>
                </div>
              </form>
            </section>
          )}

          {projects.length === 0 ? (
            showProjForm ? null : (
              <section className="sb-card sb-empty-state">
                <h3>No projects posted yet</h3>
                <p className="sb-muted">Share your web apps, AI/ML models, hardware builds, or hackathon projects so your HOD and Admin can review your work.</p>
                <button type="button" className="primary sb-inline-btn" onClick={openNewProject}>+ Post Your First Project</button>
              </section>
            )
          ) : (
            <div className="sb-showcase-grid">
              {projects.map(p => (
                <article key={p.id} className="sb-showcase-card">
                  <div className="spread">
                    <h3>{p.title}</h3>
                    <span className="sb-status sb-status-linked">Team of {p.teamSize}</span>
                  </div>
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
                    <div className="sb-hero-actions">
                      <button type="button" className="sb-link-pill" onClick={() => openEditProject(p)}>Edit</button>
                      <button type="button" className="sb-link-pill sb-pill-danger" onClick={() => deleteProject(p.id)}>Delete</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {showAchForm && (
            <section className="sb-card">
              <div className="spread">
                <h2>{editingAchId ? 'Edit Achievement' : 'Add an Achievement'}</h2>
                <button type="button" className="sb-link-pill" onClick={() => setShowAchForm(false)}>Cancel</button>
              </div>
              <form className="sb-profile-split-form" onSubmit={saveAchievement}>
                <div>
                  <span className="sb-eyebrow" style={{ marginBottom: 8 }}>Category</span>
                  <div className="sb-segmented" role="tablist" aria-label="Achievement category">
                    {ACHIEVEMENT_TYPES.map(t => (
                      <button key={t.key} type="button" role="tab" aria-pressed={achForm.category === t.key} onClick={() => setAchForm({ ...achForm, category: t.key })}>
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sb-form-grid">
                  <label className="field">
                    Title / Event Name
                    <input className="input" required minLength={2} maxLength={140} placeholder="e.g. Smart India Hackathon 2026" value={achForm.title} onChange={e => setAchForm({ ...achForm, title: e.target.value })} />
                  </label>
                  <label className="field">
                    Organizer / Host (optional)
                    <input className="input" maxLength={140} placeholder="e.g. Ministry of Education / RVR & JC" value={achForm.organizer} onChange={e => setAchForm({ ...achForm, organizer: e.target.value })} />
                  </label>
                  <label className="field">
                    Position / Result (optional)
                    <input className="input" maxLength={80} placeholder="e.g. 1st Place / Finalist / Participant" value={achForm.position} onChange={e => setAchForm({ ...achForm, position: e.target.value })} />
                  </label>
                  <label className="field">
                    Date (optional)
                    <input className="input" type="date" value={achForm.achievedOn} onChange={e => setAchForm({ ...achForm, achievedOn: e.target.value })} />
                  </label>
                  <label className="field">
                    Certificate / Proof URL (optional)
                    <input className="input" type="url" placeholder="https://drive.google.com/..." value={achForm.proofUrl} onChange={e => setAchForm({ ...achForm, proofUrl: e.target.value })} />
                  </label>
                </div>
                <label className="field">
                  Description (optional)
                  <textarea className="input" rows={3} maxLength={1000} placeholder="Briefly describe what you won, built, or achieved." value={achForm.description} onChange={e => setAchForm({ ...achForm, description: e.target.value })} />
                </label>
                <div className="sb-form-actions">
                  <button type="button" className="secondary" onClick={() => setShowAchForm(false)}>Cancel</button>
                  <button type="submit" className="primary" disabled={busy}>
                    {busy ? 'Saving…' : (editingAchId ? 'Save Changes' : 'Add Achievement')}
                  </button>
                </div>
              </form>
            </section>
          )}

          {achievements.length === 0 ? (
            showAchForm ? null : (
              <section className="sb-card sb-empty-state">
                <h3>No achievements added yet</h3>
                <p className="sb-muted">Record your hackathon winnings, coding competition prizes, participations, and certifications.</p>
                <button type="button" className="primary sb-inline-btn" onClick={openNewAchievement}>+ Add Your First Achievement</button>
              </section>
            )
          ) : (
            <div className="sb-showcase-grid">
              {achievements.map(a => {
                const meta = achievementMeta(a.category);
                return (
                  <article key={a.id} className="sb-showcase-card sb-ach-card">
                    <div className="spread">
                      <span className={`sb-status sb-status-${meta.tone}`}>{meta.label}</span>
                      <small className="sb-muted">{a.achievedOn ? fmtDate(a.achievedOn) : 'Date N/A'}</small>
                    </div>
                    <h3>{a.title}</h3>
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
                        {a.proofUrl && <a className="sb-link-pill" href={a.proofUrl} target="_blank" rel="noreferrer">Certificate ↗</a>}
                      </div>
                      <div className="sb-hero-actions">
                        <button type="button" className="sb-link-pill" onClick={() => openEditAchievement(a)}>Edit</button>
                        <button type="button" className="sb-link-pill sb-pill-danger" onClick={() => deleteAchievement(a.id)}>Delete</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </main>
  );
}
