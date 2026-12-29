import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth.js';
import { createStudentApi } from '../student.api.js';
import {
  AUTO_SYNC_PLATFORMS, PLATFORMS,
  classTag, fmtDateTime, fmtNum, initialsOf,
} from '../studentConstants.js';
import './student.css';

export default function ProfilePage() {
  const { authorized } = useAuth();
  const api = useMemo(() => createStudentApi(authorized), [authorized]);

  const [profile, setProfile] = useState(null);
  const [collegeStanding, setCollegeStanding] = useState({ rank: null, total: 0, ranked: 0, loaded: false });
  const [formula, setFormula] = useState('');
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pdfLabel, setPdfLabel] = useState('Download PDF');

  const load = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const [profileRes, boardRes] = await Promise.allSettled([
        api.getProfile(),
        api.getLeaderboard({ scope: 'college' }),
      ]);
      if (profileRes.status === 'fulfilled') {
        setProfile(profileRes.value.profile);
        setFormula(profileRes.value.scoringFormula || '');
      } else {
        throw profileRes.reason;
      }
      if (boardRes.status === 'fulfilled') {
        setCollegeStanding({
          rank: boardRes.value.myRank ?? null,
          total: boardRes.value.totalStudents || 0,
          ranked: boardRes.value.rankedStudents || 0,
          loaded: true,
        });
      }
    } catch (e) {
      setError(e.message || 'Could not load your dashboard.');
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
      const res = await api.syncProfile();
      setProfile(res.profile);
      api.getLeaderboard({ scope: 'college' })
        .then(board => setCollegeStanding({
          rank: board.myRank ?? null,
          total: board.totalStudents || 0,
          ranked: board.rankedStudents || 0,
          loaded: true,
        }))
        .catch(() => {});
      const errors = AUTO_SYNC_PLATFORMS
        .map(p => ({ name: p.name, s: res.profile?.platformStats?.[p.key] }))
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
      const [{ exportStudentPdf }, achRes, projRes] = await Promise.all([
        import('./report.js'),
        authorized('/student/achievements').catch(() => ({ achievements: [] })),
        authorized('/student/projects').catch(() => ({ projects: [] })),
      ]);
      exportStudentPdf(profile, {
        achievements: achRes?.achievements || [],
        projects: projRes?.projects || [],
        rank: collegeStanding.rank,
        totalStudents: collegeStanding.total,
      });
      setPdfLabel('Download PDF');
    } catch {
      setPdfLabel('Retry PDF');
    }
  }

  if (loading) return <main className="sb-page"><div className="sb-card sb-loading">Loading your dashboard…</div></main>;

  const connectedPlatforms = PLATFORMS.filter(p => Boolean(profile?.[p.key + 'Handle']));
  const connectedCount = connectedPlatforms.length;
  const syncedCount = connectedPlatforms.filter(p => ['SYNCED', 'LINKED'].includes(profile?.platformStats?.[p.key]?.status)).length;
  const errorCount = connectedPlatforms.filter(p => profile?.platformStats?.[p.key]?.status === 'ERROR').length;
  const pendingCount = connectedPlatforms.filter(p => {
    const st = profile?.platformStats?.[p.key]?.status;
    return !st || st === 'PENDING';
  }).length;
  const breakdown = profile?.scoreBreakdown || {};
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

  const fullName = profile?.fullName || 'Student';
  const nameLen = fullName.length;
  const isVeryLongName = nameLen > 30;
  const heroNameClass =
    nameLen > 36 ? 'sb-hero-name-xs' : nameLen > 26 ? 'sb-hero-name-sm' : nameLen > 18 ? 'sb-hero-name-md' : '';

  return (
    <main className="sb-page">
      <section className={`sb-hero-card ${isVeryLongName ? 'sb-hero-stacked' : 'sb-hero-split'}`}>
        <div className="sb-hero-identity">
          <div className="sb-hero-avatar">{initialsOf(fullName)}</div>
          <div className="sb-hero-copy">
            <span className="sb-eyebrow">RVR &amp; JC · Student Dashboard</span>
            <h1 className={heroNameClass} title={fullName}>{fullName}</h1>
            <p className="sb-hero-sub">
              <span>{profile?.rollNumber || 'Add Roll Number'}</span>
              <span>·</span>
              <span>{classTag(profile)}</span>
            </p>
            <small className="sb-muted">
              {connectedCount}/{PLATFORMS.length} platforms connected · Last synced {fmtDateTime(profile?.lastSyncedAt)}
            </small>
            <div className="sb-sync-chips" aria-label="Profile sync statistics">
              <span className="sb-status sb-status-linked">{connectedCount}/{PLATFORMS.length} Linked</span>
              <span className="sb-status sb-status-synced">{syncedCount} Synced</span>
              {pendingCount > 0 && <span className="sb-status sb-status-pending">{pendingCount} Pending</span>}
              {errorCount > 0 && <span className="sb-status sb-status-error">{errorCount} Error{errorCount === 1 ? '' : 's'}</span>}
            </div>
          </div>
        </div>
        <div className="sb-hero-stats-grid" aria-label="College rank and overall score">
          <Link className="sb-hero-stat-card sb-hero-stat-rank" to="/student/leaderboard">
            <small>College Rank</small>
            <strong>
              {collegeStanding.rank != null
                ? `#${collegeStanding.rank}`
                : collegeStanding.loaded
                  ? 'Unranked'
                  : '—'}
            </strong>
            <span>
              {collegeStanding.rank != null
                ? `of ${fmtNum(collegeStanding.total)} students`
                : collegeStanding.loaded
                  ? 'Link a platform'
                  : 'Loading…'}
            </span>
          </Link>
          <Link className="sb-hero-stat-card sb-hero-stat-score" to="/student/leaderboard">
            <small>Overall Score</small>
            <strong>{fmtNum(profile?.skillScore)}</strong>
            <span>Skill Score</span>
          </Link>
        </div>
        <div className={`sb-hero-actions ${isVeryLongName ? 'sb-hero-actions-bar' : 'sb-hero-actions-grid'}`}>
          <Link className="secondary" to="/student/profile">My Profile</Link>
          <Link className="secondary" to="/student/platforms">
            {connectedCount === 0 ? '+ Connect Platforms' : `Platforms (${connectedCount}/${PLATFORMS.length})`}
          </Link>
          <button type="button" className="primary" onClick={syncNow} disabled={syncing || connectedCount === 0}>
            {syncing ? 'Syncing…' : '↻ Sync Profiles'}
          </button>
          <button type="button" className="secondary" onClick={downloadPdf} disabled={!profile || pdfLabel === 'Preparing…'}>
            ↓ {pdfLabel}
          </button>
        </div>
      </section>

      {error && <p role="alert" className="error sb-banner">{error}</p>}
      {notice && <p role="status" className="sb-notice sb-banner">{notice}</p>}

      {connectedCount === 0 && (
        <section className="sb-empty-cta" aria-label="No coding profiles connected">
          <div className="sb-empty-cta-copy">
            <span className="sb-eyebrow">Action Required</span>
            <h2>No Coding Profiles Connected Yet</h2>
            <p>
              Connect your LeetCode, CodeChef, Codeforces, GeeksforGeeks, HackerRank, GitHub, or AtCoder handle to unlock your Skill Score, contest history, and leaderboard rank. You are currently listed as <b>Unranked</b>.
            </p>
          </div>
          <div className="sb-empty-cta-actions">
            <Link className="sb-cta-btn" to="/student/platforms">+ Connect Coding Platforms</Link>
            <Link className="secondary" to="/student/profile">Open Profile View →</Link>
          </div>
        </section>
      )}

      <div className="sb-kpi-grid">
        <article className="sb-kpi sb-kpi-dark">
          <span>Skill Score</span>
          <strong>{fmtNum(profile?.skillScore)}</strong>
          <small>Weighted coding + consistency</small>
        </article>
        <article className="sb-kpi">
          <span>Problems Solved</span>
          <strong>{fmtNum(profile?.totalProblemsSolved)}</strong>
          <small>LC · CC · CF · GFG · AtCoder</small>
        </article>
        <article className="sb-kpi">
          <span>Contests Attended</span>
          <strong>{fmtNum(profile?.totalContestsAttended)}</strong>
          <small>Across coding platforms</small>
        </article>
        <article className="sb-kpi">
          <span>Active Streak</span>
          <strong>{fmtNum(profile?.consistencyStreak)}d</strong>
          <small>Best active streak</small>
        </article>
        <article className="sb-kpi">
          <span>GitHub &amp; HR</span>
          <strong>{fmtNum(profile?.platformStats?.github?.contributions || 0)}</strong>
          <small>{fmtNum(profile?.platformStats?.github?.repos || 0)} repos · {fmtNum(profile?.platformStats?.hackerrank?.stars || 0)} HR stars</small>
        </article>
      </div>

      <div className="sb-quick-grid">
        <Link className="sb-quick-card" to="/student/platforms">
          <span className="sb-eyebrow">Live Analytics</span>
          <h3>Platforms Overview</h3>
          <p className="sb-muted">Tap any of your {connectedCount} connected platforms to view complete stats, difficulty charts &amp; contest logs.</p>
          <b>Open Platforms →</b>
        </Link>
        <Link className="sb-quick-card" to="/student/projects">
          <span className="sb-eyebrow">Showcase</span>
          <h3>Achievements &amp; Projects</h3>
          <p className="sb-muted">Upload verified Merit/Participation PDF certificates and post projects with GitHub &amp; live demo links.</p>
          <b>Open Achievements →</b>
        </Link>
        <Link className="sb-quick-card" to="/student/leaderboard">
          <span className="sb-eyebrow">Rankings</span>
          <h3>College Leaderboard</h3>
          <p className="sb-muted">See where you stand in your Section, Branch, and across the whole College.</p>
          <b>View Rankings →</b>
        </Link>
        <Link className="sb-quick-card" to="/student/head-to-head">
          <span className="sb-eyebrow">Compare Peers</span>
          <h3>Head to Head Arena</h3>
          <p className="sb-muted">Compare Platform-wise, Contest-wise, and GitHub-wise against any classmate.</p>
          <b>Start Comparison →</b>
        </Link>
      </div>

      <section className="sb-card">
        <div className="spread">
          <div>
            <h2>Skill Score Breakdown</h2>
            <p className="sb-muted">{formula}</p>
          </div>
          <strong className="sb-score-big">{fmtNum(profile?.skillScore)} pts</strong>
        </div>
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
    </main>
  );
}
