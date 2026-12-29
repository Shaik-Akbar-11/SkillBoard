import { useCallback, useEffect, useRef, useState } from 'react';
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
  category: 'AWARD',
  organizer: '',
  position: 'Merit',
  achievedOn: '',
  description: '',
};

const EMPTY_CERTIFICATE = {
  title: '',
  category: 'CERTIFICATION',
  organizer: '',
  position: 'Certification',
  achievedOn: '',
  description: '',
};

function initialTab(param) {
  if (param === 'certificates') return 'certificates';
  if (param === 'projects') return 'projects';
  return 'achievements';
}

export default function ProjectsPage() {
  const { authorized, authorizedFetch } = useAuth();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(() => initialTab(params.get('tab')));
  const [projects, setProjects] = useState([]);
  const [allRecords, setAllRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // 3-bar add dropdown menu
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const addMenuRef = useRef(null);

  const [showProjForm, setShowProjForm] = useState(false);
  const [editingProjId, setEditingProjId] = useState(null);
  const [projForm, setProjForm] = useState(EMPTY_PROJECT);

  const [showAchForm, setShowAchForm] = useState(false);
  const [editingAchId, setEditingAchId] = useState(null);
  const [achForm, setAchForm] = useState(EMPTY_ACHIEVEMENT);
  const [achCertFile, setAchCertFile] = useState(null);

  const [showCertForm, setShowCertForm] = useState(false);
  const [editingCertId, setEditingCertId] = useState(null);
  const [certForm, setCertForm] = useState(EMPTY_CERTIFICATE);
  const [courseCertFile, setCourseCertFile] = useState(null);

  const achievements = allRecords.filter(a => a.category !== 'CERTIFICATION');
  const certificates = allRecords.filter(a => a.category === 'CERTIFICATION');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pRes, aRes] = await Promise.all([
        authorized('/student/projects'),
        authorized('/student/achievements'),
      ]);
      setProjects(pRes.projects || []);
      setAllRecords(aRes.achievements || []);
    } catch (err) {
      setError(err.message || 'Could not load showcase records.');
    } finally {
      setLoading(false);
    }
  }, [authorized]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (!addMenuOpen) return undefined;
    function onDocClick(e) {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target)) {
        setAddMenuOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setAddMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [addMenuOpen]);

  function switchTab(next) {
    setTab(next);
    setAddMenuOpen(false);
    setError('');
    setNotice('');
    setParams(next === 'achievements' ? {} : { tab: next });
  }

  function closeAllForms() {
    setShowProjForm(false);
    setShowAchForm(false);
    setShowCertForm(false);
  }

  function openNewProject() {
    closeAllForms();
    switchTab('projects');
    setEditingProjId(null);
    setProjForm(EMPTY_PROJECT);
    setShowProjForm(true);
  }

  function openEditProject(p) {
    closeAllForms();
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
      const body = { ...projForm, teamSize: Number(projForm.teamSize) || 1 };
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
    closeAllForms();
    switchTab('achievements');
    setEditingAchId(null);
    setAchForm(EMPTY_ACHIEVEMENT);
    setAchCertFile(null);
    setShowAchForm(true);
  }

  function openEditAchievement(a) {
    closeAllForms();
    setEditingAchId(a.id);
    setAchForm({
      title: a.title || '',
      category: a.category && a.category !== 'CERTIFICATION' ? a.category : 'AWARD',
      organizer: a.organizer || '',
      position: a.position === 'Participation' ? 'Participation' : 'Merit',
      achievedOn: a.achievedOn || '',
      description: a.description || '',
    });
    setAchCertFile(null);
    setShowAchForm(true);
    setError('');
    setNotice('');
  }

  async function saveAchievement(e) {
    e.preventDefault();
    if (!editingAchId && !achCertFile) {
      setError('Upload your certificate PDF file (.pdf, max 2 MB).');
      return;
    }
    if (achCertFile && achCertFile.size > 2 * 1024 * 1024) {
      setError('Certificate PDF must be 2 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const fd = new FormData();
      fd.append('title', achForm.title);
      fd.append('category', achForm.category || 'AWARD');
      fd.append('organizer', achForm.organizer);
      fd.append('position', achForm.position);
      fd.append('achievedOn', achForm.achievedOn);
      fd.append('description', achForm.description);
      if (achCertFile) fd.append('certificate', achCertFile);

      if (editingAchId) {
        const res = await authorized(`/student/achievements/${encodeURIComponent(editingAchId)}`, { method: 'PUT', body: fd });
        setAllRecords(prev => prev.map(a => (a.id === editingAchId ? res.achievement : a)));
        setNotice('Achievement updated.');
      } else {
        const res = await authorized('/student/achievements', { method: 'POST', body: fd });
        setAllRecords(prev => [res.achievement, ...prev]);
        setNotice('Achievement added — now visible to your HOD and Admin.');
      }
      setShowAchForm(false);
      setEditingAchId(null);
      setAchForm(EMPTY_ACHIEVEMENT);
      setAchCertFile(null);
    } catch (err) {
      setError(err.message || 'Could not save achievement.');
    } finally {
      setBusy(false);
    }
  }

  function openNewCertificate() {
    closeAllForms();
    switchTab('certificates');
    setEditingCertId(null);
    setCertForm(EMPTY_CERTIFICATE);
    setCourseCertFile(null);
    setShowCertForm(true);
  }

  function openEditCertificate(c) {
    closeAllForms();
    setEditingCertId(c.id);
    setCertForm({
      title: c.title || '',
      category: 'CERTIFICATION',
      organizer: c.organizer || '',
      position: 'Certification',
      achievedOn: c.achievedOn || '',
      description: c.description || '',
    });
    setCourseCertFile(null);
    setShowCertForm(true);
    setError('');
    setNotice('');
  }

  async function saveCertificate(e) {
    e.preventDefault();
    if (!editingCertId && !courseCertFile) {
      setError('Upload your certificate PDF file (.pdf, max 2 MB).');
      return;
    }
    if (courseCertFile && courseCertFile.size > 2 * 1024 * 1024) {
      setError('Certificate PDF must be 2 MB or smaller.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const fd = new FormData();
      fd.append('title', certForm.title);
      fd.append('category', 'CERTIFICATION');
      fd.append('organizer', certForm.organizer);
      fd.append('position', 'Certification');
      fd.append('achievedOn', certForm.achievedOn);
      fd.append('description', certForm.description);
      if (courseCertFile) fd.append('certificate', courseCertFile);

      if (editingCertId) {
        const res = await authorized(`/student/achievements/${encodeURIComponent(editingCertId)}`, { method: 'PUT', body: fd });
        setAllRecords(prev => prev.map(a => (a.id === editingCertId ? res.achievement : a)));
        setNotice('Certificate updated.');
      } else {
        const res = await authorized('/student/achievements', { method: 'POST', body: fd });
        setAllRecords(prev => [res.achievement, ...prev]);
        setNotice('Certificate added — now visible to your HOD and Admin.');
      }
      setShowCertForm(false);
      setEditingCertId(null);
      setCertForm(EMPTY_CERTIFICATE);
      setCourseCertFile(null);
    } catch (err) {
      setError(err.message || 'Could not save certificate.');
    } finally {
      setBusy(false);
    }
  }

  async function openCertificatePdf(a) {
    setError('');
    try {
      const res = await authorizedFetch(`/student/achievements/${encodeURIComponent(a.id)}/certificate`);
      if (!res.ok) throw new Error('Could not open certificate PDF.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err.message || 'Could not open certificate PDF.');
    }
  }

  async function deleteRecord(id, label = 'Achievement') {
    setError('');
    setNotice('');
    try {
      await authorized(`/student/achievements/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setAllRecords(prev => prev.filter(a => a.id !== id));
      setNotice(`${label} deleted.`);
    } catch (err) {
      setError(err.message || `Could not delete ${label.toLowerCase()}.`);
    }
  }

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Achievements, Certificates &amp; Projects</h1>
          <p>Showcase hackathon winnings, learning certificates, and built projects to your HOD and Admin.</p>
        </div>
        <div className="sb-compact-right">
          <div className="sb-segmented" role="tablist" aria-label="Switch Achievements, Certificates, or Projects">
            <button type="button" role="tab" aria-pressed={tab === 'achievements'} onClick={() => switchTab('achievements')}>
              Achievements ({achievements.length})
            </button>
            <button type="button" role="tab" aria-pressed={tab === 'certificates'} onClick={() => switchTab('certificates')}>
              Certificates ({certificates.length})
            </button>
            <button type="button" role="tab" aria-pressed={tab === 'projects'} onClick={() => switchTab('projects')}>
              Projects ({projects.length})
            </button>
          </div>
          <div className="sb-add-menu-wrap" ref={addMenuRef}>
            <button
              type="button"
              className="sb-hamburger-btn"
              aria-label="Open add menu"
              aria-haspopup="menu"
              aria-expanded={addMenuOpen}
              onClick={() => setAddMenuOpen(v => !v)}
            >
              <span />
              <span />
              <span />
            </button>
            {addMenuOpen && (
              <div className="sb-add-dropdown" role="menu">
                <button type="button" role="menuitem" onClick={openNewAchievement}>
                  <span>+ Add Achievement</span>
                  <small>Merit / Participation · +50 / +20 pts</small>
                </button>
                <button type="button" role="menuitem" onClick={openNewCertificate}>
                  <span>+ Add Certificate</span>
                  <small>Course / Learning PDF · +30 pts</small>
                </button>
                <button type="button" role="menuitem" onClick={openNewProject}>
                  <span>+ New Project</span>
                  <small>GitHub &amp; Live Demo · +40 pts</small>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {loading ? (
        <div className="sb-card sb-loading">Loading your achievements, certificates, and projects…</div>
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
                <p className="sb-muted">Use the menu icon (☰) at the top right to post your first project.</p>
                <button type="button" className="primary sb-inline-btn" onClick={openNewProject}>+ Post Your First Project</button>
              </section>
            )
          ) : (
            <div className="sb-showcase-grid">
              {projects.map(p => (
                <article key={p.id} className="sb-showcase-card">
                  <div className="spread">
                    <h3>{p.title}</h3>
                    <div className="sb-hero-actions" style={{ gap: 6 }}>
                      <span className="sb-score-chip">+40 pts</span>
                      <span className="sb-status sb-status-linked">Team of {p.teamSize}</span>
                    </div>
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
      ) : tab === 'certificates' ? (
        <>
          {showCertForm && (
            <section className="sb-card">
              <div className="spread">
                <h2>{editingCertId ? 'Edit Certificate' : 'Add a Learning Certificate'}</h2>
                <button type="button" className="sb-link-pill" onClick={() => setShowCertForm(false)}>Cancel</button>
              </div>
              <form className="sb-profile-split-form" onSubmit={saveCertificate}>
                <div className="sb-form-grid">
                  <label className="field">
                    Course / Certificate Title
                    <input className="input" required minLength={2} maxLength={140} placeholder="e.g. NPTEL Cloud Computing / AWS Practitioner" value={certForm.title} onChange={e => setCertForm({ ...certForm, title: e.target.value })} />
                  </label>
                  <label className="field">
                    Issuer / Platform
                    <input className="input" required minLength={2} maxLength={140} placeholder="e.g. NPTEL, Coursera, AWS, Google, Infosys" value={certForm.organizer} onChange={e => setCertForm({ ...certForm, organizer: e.target.value })} />
                  </label>
                  <label className="field">
                    Completion Date
                    <input className="input" type="date" required value={certForm.achievedOn} onChange={e => setCertForm({ ...certForm, achievedOn: e.target.value })} />
                  </label>
                  <label className="field">
                    {editingCertId ? 'Replace Certificate PDF (optional, max 2 MB)' : 'Certificate PDF (max 2 MB)'}
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf,.pdf"
                      required={!editingCertId}
                      onChange={e => setCourseCertFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <label className="field">
                  Description / Skills Learned
                  <textarea className="input" rows={3} required minLength={5} maxLength={1000} placeholder="Briefly describe what you learned or the certification scope." value={certForm.description} onChange={e => setCertForm({ ...certForm, description: e.target.value })} />
                </label>
                <div className="sb-form-actions">
                  <button type="button" className="secondary" onClick={() => setShowCertForm(false)}>Cancel</button>
                  <button type="submit" className="primary" disabled={busy}>
                    {busy ? 'Saving…' : (editingCertId ? 'Save Changes' : 'Add Certificate')}
                  </button>
                </div>
              </form>
            </section>
          )}

          {certificates.length === 0 ? (
            showCertForm ? null : (
              <section className="sb-card sb-empty-state">
                <h3>No certificates added yet</h3>
                <p className="sb-muted">Upload NPTEL, Coursera, AWS, Google, Udemy, or other learning certificates as PDF files.</p>
                <button type="button" className="primary sb-inline-btn" onClick={openNewCertificate}>+ Add Your First Certificate</button>
              </section>
            )
          ) : (
            <div className="sb-showcase-grid">
              {certificates.map(c => (
                <article key={c.id} className="sb-showcase-card sb-cert-card">
                  <div className="spread">
                    <div className="sb-hero-actions" style={{ gap: 6 }}>
                      <span className="sb-status sb-status-pending">Certificate</span>
                      <span className="sb-score-chip">+30 pts</span>
                    </div>
                    <small className="sb-muted">{c.achievedOn ? fmtDate(c.achievedOn) : 'Date N/A'}</small>
                  </div>
                  <h3>{c.title}</h3>
                  {c.organizer && (
                    <p className="sb-ach-meta"><span>{c.organizer}</span></p>
                  )}
                  {c.description && <p className="sb-muted">{c.description}</p>}
                  <div className="sb-showcase-foot">
                    <div className="sb-hero-actions">
                      {c.hasCertificatePdf ? (
                        <button type="button" className="sb-link-pill" onClick={() => openCertificatePdf(c)}>
                          Certificate PDF ↗
                        </button>
                      ) : c.proofUrl ? (
                        <a className="sb-link-pill" href={c.proofUrl} target="_blank" rel="noreferrer">Certificate ↗</a>
                      ) : null}
                    </div>
                    <div className="sb-hero-actions">
                      <button type="button" className="sb-link-pill" onClick={() => openEditCertificate(c)}>Edit</button>
                      <button type="button" className="sb-link-pill sb-pill-danger" onClick={() => deleteRecord(c.id, 'Certificate')}>Delete</button>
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
                <div className="sb-form-grid">
                  <label className="field">
                    Title / Event Name
                    <input className="input" required minLength={2} maxLength={140} placeholder="e.g. Smart India Hackathon 2026" value={achForm.title} onChange={e => setAchForm({ ...achForm, title: e.target.value })} />
                  </label>
                  <label className="field">
                    Organizer / Host
                    <input className="input" required minLength={2} maxLength={140} placeholder="e.g. Ministry of Education / RVR & JC" value={achForm.organizer} onChange={e => setAchForm({ ...achForm, organizer: e.target.value })} />
                  </label>
                  <div className="field">
                    <span>Result Type</span>
                    <div className="sb-segmented" role="tablist" aria-label="Result type">
                      {['Merit', 'Participation'].map(opt => (
                        <button
                          key={opt}
                          type="button"
                          role="tab"
                          aria-pressed={achForm.position === opt}
                          onClick={() => setAchForm({ ...achForm, position: opt })}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label className="field">
                    Date
                    <input className="input" type="date" required value={achForm.achievedOn} onChange={e => setAchForm({ ...achForm, achievedOn: e.target.value })} />
                  </label>
                  <label className="field">
                    {editingAchId ? 'Replace Certificate PDF (optional, max 2 MB)' : 'Certificate PDF (max 2 MB)'}
                    <input
                      className="input"
                      type="file"
                      accept="application/pdf,.pdf"
                      required={!editingAchId}
                      onChange={e => setAchCertFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <label className="field">
                  Description
                  <textarea className="input" rows={3} required minLength={5} maxLength={1000} placeholder="Briefly describe what you won, built, or achieved." value={achForm.description} onChange={e => setAchForm({ ...achForm, description: e.target.value })} />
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
                <p className="sb-muted">Record your hackathon winnings, coding competition prizes, and event participations.</p>
                <button type="button" className="primary sb-inline-btn" onClick={openNewAchievement}>+ Add Your First Achievement</button>
              </section>
            )
          ) : (
            <div className="sb-showcase-grid">
              {achievements.map(a => {
                const isMerit = a.position === 'Merit';
                return (
                  <article key={a.id} className="sb-showcase-card sb-ach-card">
                    <div className="spread">
                      <div className="sb-hero-actions" style={{ gap: 6 }}>
                        <span className={`sb-status ${isMerit ? 'sb-status-synced' : 'sb-status-linked'}`}>
                          {a.position || 'Merit'}
                        </span>
                        <span className="sb-score-chip">{isMerit ? '+50 pts' : '+20 pts'}</span>
                      </div>
                      <small className="sb-muted">{a.achievedOn ? fmtDate(a.achievedOn) : 'Date N/A'}</small>
                    </div>
                    <h3>{a.title}</h3>
                    {a.organizer && (
                      <p className="sb-ach-meta"><span>{a.organizer}</span></p>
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
                      <div className="sb-hero-actions">
                        <button type="button" className="sb-link-pill" onClick={() => openEditAchievement(a)}>Edit</button>
                        <button type="button" className="sb-link-pill sb-pill-danger" onClick={() => deleteRecord(a.id, 'Achievement')}>Delete</button>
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
