import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import {
  AUTO_SYNC_PLATFORMS, PLATFORMS,
  classTag, fmtDateTime, fmtNum, initialsOf,
} from '../studentConstants.js';
import './student.css';

function StatusPill({ status, linked }) {
  if (!linked) return <span className="sb-status sb-status-not_connected">Not connected</span>;
  const s = (status || 'PENDING').toUpperCase();
  const label = {
    SYNCED: 'Synced',
    LINKED: 'Linked',
    PENDING: 'Pending sync',
    ERROR: 'Sync error',
  }[s] || s;
  return <span className={`sb-status sb-status-${s.toLowerCase()}`}>{label}</span>;
}

export default function StudentProfilePage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);

  const [profile, setProfile] = useState(null);
  const [rankInfo, setRankInfo] = useState({ myRank: null, rankedStudents: 0, totalStudents: 0 });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pdfLabel, setPdfLabel] = useState('Download PDF');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [profileRes, lbRes] = await Promise.all([
        api.getProfile(),
        api.getLeaderboard({ scope: 'college' }),
      ]);
      setProfile(profileRes.profile);
      setRankInfo({
        myRank: lbRes?.myRank ?? null,
        rankedStudents: lbRes?.rankedStudents ?? 0,
        totalStudents: lbRes?.totalStudents ?? 0,
      });
    } catch (e) {
      setError(e.message || 'Could not load your profile.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  async function syncNow() {
    setError('');
    setNotice('');
    setSyncing(true);
    try {
      const [syncRes, lbRes] = await Promise.all([
        api.syncProfile(),
        api.getLeaderboard({ scope: 'college' }),
      ]);
      setProfile(syncRes.profile);
      setRankInfo({
        myRank: lbRes?.myRank ?? null,
        rankedStudents: lbRes?.rankedStudents ?? 0,
        totalStudents: lbRes?.totalStudents ?? 0,
      });
      const errors = AUTO_SYNC_PLATFORMS
        .map(p => ({ name: p.name, s: syncRes.profile?.platformStats?.[p.key] }))
        .filter(x => x.s?.status === 'ERROR');
      if (errors.length) {
        setNotice(`Synced with warnings: ${errors.map(x => `${x.name} (${x.s.errorMessage || 'failed'})`).join(', ')}`);
      } else {
        setNotice('All connected coding profiles synced successfully.');
      }
    } catch (err) {
      setError(err.message || 'Could not sync profiles right now.');
    } finally {
      setSyncing(false);
    }
  }

  async function downloadPdf() {
    if (!profile) return;
    setPdfLabel('Preparing…');
    try {
      const [{ exportStudentPdf }, achRes, projRes, boardRes] = await Promise.all([
        import('./report.js'),
        authorized('/student/achievements').catch(() => ({ achievements: [] })),
        authorized('/student/projects').catch(() => ({ projects: [] })),
        api.getLeaderboard({ scope: 'college' }).catch(() => null),
      ]);
      exportStudentPdf(profile, {
        achievements: achRes?.achievements || [],
        projects: projRes?.projects || [],
        rank: boardRes?.myRank ?? null,
        totalStudents: boardRes?.totalStudents || 0,
      });
      setPdfLabel('Download PDF');
    } catch {
      setPdfLabel('Retry PDF');
    }
  }

  if (loading) {
    return (
      <main className="sb-page">
        <div className="sb-card sb-loading">Loading your profile…</div>
      </main>
    );
  }

  const connectedPlatforms = PLATFORMS.filter(p => Boolean(profile?.[p.key + 'Handle']));
  const unconnectedPlatforms = PLATFORMS.filter(p => !profile?.[p.key + 'Handle']);
  const connectedCount = connectedPlatforms.length;
  const syncedCount = connectedPlatforms.filter(p => ['SYNCED', 'LINKED'].includes(profile?.platformStats?.[p.key]?.status)).length;
  const errorCount = connectedPlatforms.filter(p => profile?.platformStats?.[p.key]?.status === 'ERROR').length;
  const pendingCount = connectedPlatforms.filter(p => {
    const st = profile?.platformStats?.[p.key]?.status;
    return !st || st === 'PENDING';
  }).length;

  return (
    <main className="sb-page">
      <header className="sb-compact-head">
        <div>
          <h1>Student Profile</h1>
          <p>Identity details, connected coding handles, sync health &amp; quick account controls.</p>
        </div>
        <div className="sb-compact-right">
          <Link className="secondary" to="/student/platforms">
            {connectedCount === 0 ? 'Connect Platforms' : 'Manage Platforms'}
          </Link>
          <button type="button" className="primary" onClick={syncNow} disabled={syncing || connectedCount === 0}>
            {syncing ? 'Syncing…' : '↻ Sync Profiles'}
          </button>
          <button type="button" className="secondary" onClick={downloadPdf} disabled={!profile || pdfLabel === 'Preparing…'}>
            ↓ {pdfLabel}
          </button>
        </div>
      </header>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      <section className="sb-profile-top-grid">
        <article className="sb-card sb-identity-card">
          <div className="sb-identity-head">
            <div className="sb-hero-avatar">{initialsOf(profile?.fullName)}</div>
            <div className="sb-identity-copy">
              <span className="sb-eyebrow">RVR &amp; JC Student</span>
              <h2 className="sb-identity-name">{profile?.fullName || 'Student'}</h2>
              <p className="sb-muted">{classTag(profile)}</p>
            </div>
          </div>

          <dl className="sb-identity-dl">
            <div><dt>Roll Number</dt><dd>{profile?.rollNumber || '—'}</dd></div>
            <div className="sb-dl-wide"><dt>Email</dt><dd className="sb-break">{profile?.email || '—'}</dd></div>
            <div><dt>Branch</dt><dd>{profile?.branch || '—'}</dd></div>
            <div><dt>Section</dt><dd>{profile?.section ? `Section ${profile.section}` : '—'}</dd></div>
            <div><dt>Year</dt><dd>{profile?.year ? `Year ${profile.year}` : '—'}</dd></div>
            <div><dt>CGPA</dt><dd>{profile?.cgpa !== null && profile?.cgpa !== undefined ? `${Number(profile.cgpa).toFixed(2)} / 10` : '—'}</dd></div>
            <div>
              <dt>College Rank</dt>
              <dd>
                {rankInfo.myRank
                  ? `#${rankInfo.myRank} of ${rankInfo.rankedStudents}`
                  : <span className="sb-status sb-status-unranked">Unranked</span>}
              </dd>
            </div>
          </dl>
        </article>

        <article className="sb-card sb-sync-card">
          <div className="spread">
            <div>
              <span className="sb-eyebrow">Connection &amp; Sync Status</span>
              <h2>{connectedCount}/{PLATFORMS.length} Platforms Connected</h2>
            </div>
            <span className={`sb-status ${connectedCount === 0 ? 'sb-status-unranked' : errorCount > 0 ? 'sb-status-error' : 'sb-status-synced'}`}>
              {connectedCount === 0 ? 'No accounts linked' : errorCount > 0 ? `${errorCount} need attention` : 'Ready'}
            </span>
          </div>

          <div className="sb-sync-metrics">
            <div><strong>{fmtNum(syncedCount)}</strong><span>Synced / Linked</span></div>
            <div><strong>{fmtNum(pendingCount)}</strong><span>Pending Sync</span></div>
            <div><strong>{fmtNum(errorCount)}</strong><span>Sync Errors</span></div>
            <div><strong>{fmtNum(profile?.skillScore || 0)}</strong><span>Skill Score</span></div>
          </div>

          <div className="sb-sync-foot">
            <span className="sb-muted">Last synced: <b>{fmtDateTime(profile?.lastSyncedAt)}</b></span>
            <div className="sb-hero-actions">
              <button type="button" className="primary" onClick={syncNow} disabled={syncing || connectedCount === 0}>
                {syncing ? 'Syncing…' : '↻ Sync Now'}
              </button>
              <Link className="secondary" to="/student/platforms">Open Platforms →</Link>
            </div>
          </div>
        </article>
      </section>

      {connectedCount === 0 ? (
        <section className="sb-empty-cta" aria-label="Connect coding handles call to action">
          <div className="sb-empty-cta-copy">
            <span className="sb-eyebrow">Get Started on SkillKrama</span>
            <h2>Connect Your First Coding Profile</h2>
            <p>
              You currently have <b>0 coding profiles connected</b>, so you are marked <b>Unranked</b> on the leaderboards.
              Link your LeetCode, CodeChef, Codeforces, GeeksforGeeks, HackerRank, GitHub, or AtCoder handle to start tracking your score, contests, and college rank.
            </p>
            <div className="sb-empty-cta-platforms">
              {PLATFORMS.slice(0, 7).map(p => (
                <span key={p.key} className="sb-mini-chip" style={{ borderColor: p.color, color: '#061b3d' }}>
                  <i style={{ background: p.color }} />{p.name}
                </span>
              ))}
            </div>
          </div>
          <div className="sb-empty-cta-actions">
            <Link className="sb-cta-btn" to="/student/platforms">
              + Connect Coding Handles
            </Link>
            <Link className="secondary" to="/student/leaderboard">
              View Leaderboard →
            </Link>
          </div>
        </section>
      ) : (
        <section className="sb-card">
          <div className="spread">
            <div>
              <h2>Connected Coding Handles ({connectedCount})</h2>
              <p className="sb-muted">Live handles linked to your SkillKrama account and their latest sync status.</p>
            </div>
            <Link className="secondary" to="/student/platforms">Edit / Add Platforms</Link>
          </div>

          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Handle</th>
                  <th>Mode</th>
                  <th>Status</th>
                  <th>Last Synced</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {connectedPlatforms.map(meta => {
                  const handle = profile?.[meta.key + 'Handle'];
                  const stats = profile?.platformStats?.[meta.key] || {};
                  return (
                    <tr key={meta.key}>
                      <td>
                        <div className="sb-handle-title">
                          <span className="sb-mono-logo sm" style={{ background: meta.color, color: '#fff' }}>{meta.short}</span>
                          <div>
                            <b>{meta.name}</b>
                            <small className="sb-table-sub">{meta.category}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <a
                          href={meta.urlPrefix + encodeURIComponent(handle)}
                          target="_blank"
                          rel="noreferrer"
                          className="sb-ext-link"
                        >
                          @{handle} ↗
                        </a>
                      </td>
                      <td>{meta.mode === 'sync' ? 'Auto-Sync' : 'Profile Link'}</td>
                      <td>
                        <StatusPill status={stats.status} linked />
                        {stats.status === 'ERROR' && stats.errorMessage && (
                          <small className="sb-error-sub">{stats.errorMessage}</small>
                        )}
                      </td>
                      <td>{fmtDateTime(stats.lastSyncedAt)}</td>
                      <td>
                        <Link className="sb-link-pill" to={`/student/platforms?platform=${meta.key}`}>
                          View →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {unconnectedPlatforms.length > 0 && connectedCount > 0 && (
        <section className="sb-card sb-unconnected-strip">
          <div className="spread">
            <div>
              <h3>More Platforms Available ({unconnectedPlatforms.length})</h3>
              <p className="sb-muted">Boost your Skill Score and showcase more coding work by connecting additional profiles.</p>
            </div>
            <Link className="primary" to="/student/platforms">+ Connect More</Link>
          </div>
          <div className="sb-empty-cta-platforms sb-mt">
            {unconnectedPlatforms.map(p => (
              <span key={p.key} className="sb-mini-chip">
                <i style={{ background: p.color }} />{p.name}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="sb-card">
        <div className="spread">
          <div>
            <h2>How Skill Score Is Calculated</h2>
            <p className="sb-muted">Every category below contributes to your total Skill Score on leaderboards.</p>
          </div>
          <span className="sb-score-chip">Total: {fmtNum(profile?.skillScore || 0)} pts</span>
        </div>
        <div className="sb-showcase-grid sb-mt">
          {[
            ['Problems Solved', 'School ×0.5 · Basic ×0.75 · Easy ×1 · Medium ×2.5 · Hard ×5 · Uncategorized ×2 (LC, CC, CF, GFG, AtCoder)', profile?.scoreBreakdown?.problems || 0, '#126597'],
            ['Contest Ratings', 'LeetCode ×0.15 · CodeChef ×0.12 · Codeforces ×0.18 · AtCoder ×0.12', profile?.scoreBreakdown?.ratings || 0, '#e99820'],
            ['Contest Participation', 'Each rated contest attended ×8 pts (LC, CC, CF, AtCoder)', profile?.scoreBreakdown?.contests || 0, '#21817c'],
            ['Consistency', 'Best active streak ×3 (up to 100d) + Active days ×0.5 (up to 365d)', profile?.scoreBreakdown?.consistency || 0, '#16af68'],
            ['GitHub Activity', 'Contributions ×0.4 (cap 1000) + Repos ×4 (cap 50) + Stars ×2 (cap 100)', profile?.scoreBreakdown?.github || 0, '#181717'],
            ['HackerRank', 'Stars ×10 pts + Badges ×8 pts', profile?.scoreBreakdown?.hackerrank || 0, '#059669'],
            ['Achievements & Certificates', 'Merit: +50 pts · Certificate: +30 pts · Participation: +20 pts (cap 500 pts)', profile?.scoreBreakdown?.achievements || 0, '#086342'],
            ['Projects', 'Each posted project with GitHub & Demo URL: +40 pts (cap 400 pts)', profile?.scoreBreakdown?.projects || 0, '#3730a3'],
          ].map(([title, rule, earned, color]) => (
            <article key={title} className="sb-showcase-card sb-showcase-compact" style={{ borderLeftColor: color }}>
              <div className="spread">
                <b>{title}</b>
                <span className="sb-score-chip">{fmtNum(earned)} pts</span>
              </div>
              <p className="sb-muted">{rule}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
