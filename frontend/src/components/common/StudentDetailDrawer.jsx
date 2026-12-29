import { useEffect, useState } from 'react';
import { useAuth } from '../../hooks/useAuth.js';
import {
  PLATFORMS, classTag, fmtDate, fmtDateTime, fmtNum, initialsOf, platformMeta,
} from '../../features/student/studentConstants.js';
import PlatformActiveCard, { buildPlatformCardData } from '../../features/student/components/PlatformActiveCard.jsx';
import PaginationBar from '../../features/student/components/PaginationBar.jsx';
import '../../features/student/pages/student.css';

const CONTEST_PAGE = 8;

export default function StudentDetailDrawer({
  student,
  projects = [],
  achievements = [],
  rank = null,
  totalStudents = 0,
  loading = false,
  error = '',
  onClose,
  onResetPassword,
}) {
  const { user, authorizedFetch } = useAuth();
  const [copied, setCopied] = useState('');
  const [contestPage, setContestPage] = useState(1);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const [pdfLabel, setPdfLabel] = useState('Download PDF');

  useEffect(() => {
    setContestPage(1);
    setCopied('');
    setResetMsg('');
    setResetErr('');
    setPdfLabel('Download PDF');
  }, [student?.userId]);

  async function downloadStudentPdf() {
    if (!student) return;
    setPdfLabel('Preparing…');
    setResetErr('');
    try {
      const { exportStudentPdf } = await import('../../features/student/pages/report.js');
      exportStudentPdf(student, {
        achievements,
        projects,
        rank,
        totalStudents,
      });
      setPdfLabel('Download PDF');
    } catch {
      setPdfLabel('Retry PDF');
      setResetErr('Could not generate student PDF.');
    }
  }

  async function handleResetClick(rollNo) {
    if (!onResetPassword || !rollNo) return;
    setResetBusy(true);
    setResetMsg('');
    setResetErr('');
    try {
      await onResetPassword(rollNo);
      setResetMsg(`Password for ${rollNo} reset to the common default password.`);
    } catch (err) {
      setResetErr(err?.message || 'Could not reset password.');
    } finally {
      setResetBusy(false);
    }
  }

  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function copyText(text, key) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(''), 2000);
    } catch { /* ignore clipboard denial */ }
  }

  async function openCertificatePdf(a) {
    setResetErr('');
    try {
      const prefix = user?.role === 'ADMIN' ? '/admin' : user?.role === 'HOD' ? '/hod' : '/student';
      const res = await authorizedFetch(`${prefix}/achievements/${encodeURIComponent(a.id)}/certificate`);
      if (!res.ok) throw new Error('Could not open certificate PDF.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setResetErr(err?.message || 'Could not open certificate PDF.');
    }
  }

  const email = student?.email || '';
  const isPlaceholderEmail = !email || email.endsWith('@students.skillboard.local');
  const roll = student?.rollNumber || '';
  const mailSubject = encodeURIComponent(`SkillBoard — Coding Progress (${roll || student?.fullName || 'Student'})`);
  const mailBody = encodeURIComponent(
    `Hello ${student?.fullName || 'Student'},\n\nPlease review and update your SkillBoard coding profiles.\n\nRegards,\nRVR & JC College of Engineering`
  );

  const connectedPlatforms = student ? PLATFORMS.filter(p => Boolean(student[p.key + 'Handle'])) : [];
  const breakdown = student?.scoreBreakdown || {};
  const breakdownEntries = [
    ['Problems Solved', breakdown.problems || 0, '#126597'],
    ['Contest Ratings', breakdown.ratings || 0, '#e99820'],
    ['Contest Participation', breakdown.contests || 0, '#21817c'],
    ['Consistency', breakdown.consistency || 0, '#16af68'],
    ['GitHub Activity', breakdown.github || 0, '#181717'],
    ['HackerRank Badges & Stars', breakdown.hackerrank || 0, '#059669'],
    ['Achievements (Merit/Participation)', breakdown.achievements || 0, '#086342'],
    ['Projects', breakdown.projects || 0, '#3730a3'],
  ];
  const maxBreakdown = Math.max(1, ...breakdownEntries.map(([, v]) => v));

  const contests = student?.contests || [];
  const visibleContests = contests.slice((contestPage - 1) * CONTEST_PAGE, contestPage * CONTEST_PAGE);

  return (
    <div className="sb-drawer-backdrop" role="dialog" aria-modal="true" aria-label="Student full statistics" onClick={onClose}>
      <div className="sb-drawer-panel" onClick={e => e.stopPropagation()}>
        <div className="sb-drawer-head">
          <div className="sb-hero-identity">
            <div className="sb-hero-avatar">{initialsOf(student?.fullName || 'S')}</div>
            <div className="sb-identity-copy">
              <span className="sb-eyebrow">{roll || 'Student'} · {classTag(student)}</span>
              <h2>{loading ? 'Loading student…' : (student?.fullName || 'Student Details')}</h2>
              <small className="sb-muted">
                {student ? `${connectedPlatforms.length}/${PLATFORMS.length} platforms linked · Last synced ${fmtDateTime(student.lastSyncedAt)}` : ''}
              </small>
            </div>
          </div>
          <button type="button" className="sb-drawer-close" aria-label="Close details" onClick={onClose}>×</button>
        </div>

        {error && <p role="alert" className="error sb-mt">{error}</p>}

        {loading && !student ? (
          <div className="sb-loading">Loading full coding statistics…</div>
        ) : student ? (
          <div className="sb-drawer-body">
            {/* Contact Student Card */}
            <section className="sb-contact-card">
              <div>
                <span className="sb-eyebrow">Contact Student</span>
                <h3>{student.fullName}</h3>
                <p className="sb-muted">
                  {isPlaceholderEmail
                    ? 'No official email added yet — update via Excel roster import or contact by Roll Number.'
                    : email}
                </p>
              </div>
              <div className="sb-hero-actions">
                {!isPlaceholderEmail && (
                  <a className="primary" href={`mailto:${email}?subject=${mailSubject}&body=${mailBody}`}>
                    ✉ Email Student
                  </a>
                )}
                {!isPlaceholderEmail && (
                  <button type="button" className="secondary" onClick={() => copyText(email, 'email')}>
                    {copied === 'email' ? '✓ Email Copied' : 'Copy Email'}
                  </button>
                )}
                {roll && (
                  <button type="button" className="secondary" onClick={() => copyText(roll, 'roll')}>
                    {copied === 'roll' ? '✓ Roll Copied' : `Copy ${roll}`}
                  </button>
                )}
                <button
                  type="button"
                  className="primary"
                  disabled={pdfLabel === 'Preparing…'}
                  onClick={downloadStudentPdf}
                >
                  ↓ {pdfLabel}
                </button>
                {onResetPassword && roll && (
                  <button type="button" className="secondary" disabled={resetBusy} onClick={() => handleResetClick(roll)}>
                    {resetBusy ? 'Resetting…' : 'Reset Password'}
                  </button>
                )}
              </div>
            </section>
            {resetMsg && <p role="status" className="sb-notice sb-banner">{resetMsg}</p>}
            {resetErr && <p role="alert" className="error sb-banner">{resetErr}</p>}

            {/* Quick KPI Summary */}
            <div className="sb-kpi-grid">
              <article className="sb-kpi sb-kpi-dark">
                <span>Skill Score</span>
                <strong>{fmtNum(student.skillScore || 0)}</strong>
                <small>Weighted total</small>
              </article>
              <article className="sb-kpi">
                <span>Problems Solved</span>
                <strong>{fmtNum(student.totalProblemsSolved || 0)}</strong>
                <small>LC · CC · CF · GFG · AC</small>
              </article>
              <article className="sb-kpi">
                <span>Contests Written</span>
                <strong>{fmtNum(student.totalContestsAttended || 0)}</strong>
                <small>All rated platforms</small>
              </article>
              <article className="sb-kpi">
                <span>Active Streak</span>
                <strong>{fmtNum(student.consistencyStreak || 0)}d</strong>
                <small>Best active streak</small>
              </article>
              <article className="sb-kpi">
                <span>GitHub Contribs</span>
                <strong>{fmtNum(student.platformStats?.github?.contributions || 0)}</strong>
                <small>{fmtNum(student.platformStats?.github?.repos || 0)} repos · {fmtNum(student.platformStats?.github?.stars || 0)} stars</small>
              </article>
            </div>

            {/* Connected Platform Cards */}
            <section>
              <div className="spread">
                <h3>Connected Platforms ({connectedPlatforms.length})</h3>
                <span className="sb-muted">External links open in a new tab</span>
              </div>
              {connectedPlatforms.length === 0 ? (
                <div className="sb-empty-inline sb-mt">
                  This student has not connected any coding platform handles yet. Use the Contact section above to remind them.
                </div>
              ) : (
                <>
                  <div className="sb-active-grid sb-mt">
                    {connectedPlatforms.map(meta => (
                      <PlatformActiveCard
                        key={meta.key}
                        {...buildPlatformCardData(meta, student, 'profile')}
                        footerHint={`@${student[meta.key + 'Handle']} ↗`}
                        onClick={() => window.open(meta.urlPrefix + encodeURIComponent(student[meta.key + 'Handle']), '_blank', 'noopener,noreferrer')}
                      />
                    ))}
                  </div>
                </>
              )}
            </section>

            {/* Score Breakdown */}
            <section className="sb-card">
              <h3>Skill Score Breakdown</h3>
              <div className="sb-breakdown-list">
                {breakdownEntries.map(([label, val, color]) => (
                  <div key={label} className="sb-breakdown-row">
                    <div className="spread"><span>{label}</span><b>{fmtNum(val)} pts</b></div>
                    <div className="sb-bar">
                      <span style={{ width: `${Math.max(val > 0 ? 3 : 0, (val / maxBreakdown) * 100)}%`, background: color }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Contest History */}
            {contests.length > 0 && (
              <section className="sb-card">
                <div className="spread">
                  <h3>Contest History ({contests.length})</h3>
                </div>
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Platform</th>
                        <th>Contest Name</th>
                        <th>Date</th>
                        <th>Rank</th>
                        <th>Rating</th>
                        <th>Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleContests.map((c, idx) => {
                        const pm = platformMeta(c.platform);
                        return (
                          <tr key={c.contestId ? `${c.platform}-${c.contestId}-${idx}` : idx}>
                            <td><span className="sb-platform-badge" style={{ background: pm.color }}>{pm.short}</span></td>
                            <td>{c.contestName}</td>
                            <td>{fmtDate(c.contestDate)}</td>
                            <td>{c.rank > 0 ? '#' + c.rank : '—'}</td>
                            <td>{c.rating > 0 ? c.rating : '—'}</td>
                            <td className={c.ratingChange > 0 ? 'sb-pos' : c.ratingChange < 0 ? 'sb-neg' : ''}>
                              {c.ratingChange > 0 ? '+' + c.ratingChange : c.ratingChange}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  page={contestPage}
                  totalItems={contests.length}
                  pageSize={CONTEST_PAGE}
                  onPageChange={setContestPage}
                  itemLabel="contests"
                />
              </section>
            )}

            {/* Projects */}
            <section className="sb-card">
              <h3>Projects ({projects.length})</h3>
              {projects.length === 0 ? (
                <p className="sb-muted sb-mt">No projects posted by this student yet.</p>
              ) : (
                <div className="sb-showcase-grid sb-mt">
                  {projects.map(p => (
                    <article key={p.id} className="sb-showcase-card sb-showcase-compact">
                      <div className="spread">
                        <b>{p.title}</b>
                        <span className="sb-status sb-status-linked">Team {p.teamSize || 1}</span>
                      </div>
                      <p className="sb-muted">{p.summary}</p>
                      {p.techStack?.length > 0 && (
                        <div className="sb-chip-row">
                          {p.techStack.map(t => <span key={t} className="sb-mini-chip">{t}</span>)}
                        </div>
                      )}
                      {(p.repoUrl || p.liveUrl) && (
                        <div className="sb-hero-actions">
                          {p.repoUrl && <a className="sb-link-pill" href={p.repoUrl} target="_blank" rel="noreferrer">GitHub ↗</a>}
                          {p.liveUrl && <a className="sb-link-pill" href={p.liveUrl} target="_blank" rel="noreferrer">Live Demo ↗</a>}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Achievements */}
            <section className="sb-card">
              <h3>Achievements ({achievements.length})</h3>
              {achievements.length === 0 ? (
                <p className="sb-muted sb-mt">No achievements recorded by this student yet.</p>
              ) : (
                <div className="sb-showcase-grid sb-mt">
                  {achievements.map(a => (
                    <article key={a.id} className="sb-showcase-card sb-showcase-compact sb-ach-card">
                      <div className="spread">
                        <span className={`sb-status ${a.position === 'Merit' ? 'sb-status-synced' : 'sb-status-linked'}`}>
                          {a.position || 'Merit'}
                        </span>
                        <small className="sb-muted">{a.achievedOn ? fmtDate(a.achievedOn) : ''}</small>
                      </div>
                      <b>{a.title}</b>
                      {a.organizer && <small className="sb-ach-meta">{a.organizer}</small>}
                      {a.description && <p className="sb-muted">{a.description}</p>}
                      {a.hasCertificatePdf ? (
                        <div>
                          <button type="button" className="sb-link-pill" onClick={() => openCertificatePdf(a)}>
                            Certificate PDF ↗
                          </button>
                        </div>
                      ) : a.proofUrl ? (
                        <div><a className="sb-link-pill" href={a.proofUrl} target="_blank" rel="noreferrer">Certificate ↗</a></div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
