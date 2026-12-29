import { fmtNum } from '../studentConstants.js';

function PlatformLogo({ platform }) {
  switch (platform) {
    case 'leetcode':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
          <path d="M13.48 2.43a1.3 1.3 0 0 0-1.84.08L5.39 9.15a1.3 1.3 0 0 0 0 1.79l6.25 6.64a1.3 1.3 0 0 0 1.9-1.78L8.14 10.05l5.4-5.74a1.3 1.3 0 0 0-.06-1.88Z" fill="#061b3d" />
          <path d="M16.1 6.72a1.3 1.3 0 0 0-1.84.03L11.7 9.4a1.3 1.3 0 0 0 0 1.84l2.56 2.65a1.3 1.3 0 0 0 1.87-1.8l-1.68-1.74 1.68-1.79a1.3 1.3 0 0 0-.03-1.84Z" fill="#e99820" />
          <rect x="9.5" y="10.2" width="10.5" height="2.6" rx="1.3" fill="#061b3d" />
        </svg>
      );
    case 'codechef':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
          <path d="M7.5 11.5a4.5 4.5 0 0 1 9 0v2h-9v-2Z" fill="#875a40" fillOpacity="0.16" stroke="#875a40" strokeWidth="1.8" />
          <path d="M6.5 13.5h11v4a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-4Z" fill="#ffffff" stroke="#875a40" strokeWidth="1.8" />
          <path d="M9.5 16.5h5" stroke="#875a40" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="12" cy="6.2" r="2.2" fill="#d96b27" />
        </svg>
      );
    case 'codeforces':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
          <rect x="3" y="11" width="4.5" height="9" rx="1.2" fill="#f5b301" />
          <rect x="9.75" y="5" width="4.5" height="15" rx="1.2" fill="#1d72b8" />
          <rect x="16.5" y="9" width="4.5" height="11" rx="1.2" fill="#d64550" />
        </svg>
      );
    case 'gfg':
      return (
        <svg viewBox="0 0 32 24" width="32" height="24" aria-hidden="true">
          <path d="M14.5 12a5 5 0 1 1-1.5-3.6M14.5 12H9.5" fill="none" stroke="#16a34a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17.5 12a5 5 0 1 0 1.5-3.6M17.5 12h5" fill="none" stroke="#16a34a" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'hackerrank':
      return (
        <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
          <rect x="3" y="4" width="4" height="16" rx="1" fill="#061b3d" />
          <rect x="10.5" y="4" width="3" height="16" rx="1" fill="#061b3d" />
          <rect x="7" y="10.5" width="3.5" height="3" fill="#061b3d" />
          <rect x="15.5" y="4" width="5.5" height="16" rx="1" fill="#16a34a" />
        </svg>
      );
    case 'github':
      return (
        <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
          <path
            fill="#181717"
            d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.53 2.36 1.09 2.94.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.5 9.5 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.94.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"
          />
        </svg>
      );
    case 'atcoder':
      return <span className="sb-mono-logo" style={{ background: '#0f172a', color: '#fff' }}>AC</span>;
    case 'codewars':
      return <span className="sb-mono-logo" style={{ background: '#b1361e', color: '#fff' }}>CW</span>;
    case 'neetcode':
      return <span className="sb-mono-logo" style={{ background: '#4f46e5', color: '#fff' }}>NC</span>;
    case 'cses':
      return <span className="sb-mono-logo" style={{ background: '#0e7490', color: '#fff' }}>CS</span>;
    case 'exercism':
      return <span className="sb-mono-logo" style={{ background: '#604fcd', color: '#fff' }}>EX</span>;
    case 'hackerearth':
      return <span className="sb-mono-logo" style={{ background: '#3730a3', color: '#fff' }}>HE</span>;
    case 'codingninjas':
      return <span className="sb-mono-logo" style={{ background: '#ea580c', color: '#fff' }}>CN</span>;
    case 'interviewbit':
      return <span className="sb-mono-logo" style={{ background: '#2563eb', color: '#fff' }}>IB</span>;
    default:
      return (
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
          <path d="M4 17l5-5 4 4 7-8" fill="none" stroke="#a8d7f7" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export default function PlatformActiveCard({
  platformKey,
  name,
  subtitle,
  primaryValue,
  primaryUnit,
  accentColor,
  statsPairs = [],
  selected = false,
  selectMode = false,
  resetSelected = false,
  dark = false,
  notConnected = false,
  badgeText,
  footerHint,
  onClick,
}) {
  const effectiveBadge = selectMode ? (resetSelected ? 'Remove' : 'Select') : badgeText;
  const badgeClass = selectMode
    ? (resetSelected ? ' remove' : ' select')
    : (notConnected ? ' unlinked' : badgeText === 'Error' ? ' err' : badgeText === 'Pending' ? ' pending' : '');

  return (
    <button
      type="button"
      aria-pressed={selectMode ? resetSelected : undefined}
      className={
        'sb-active-card' +
        (selected ? ' selected' : '') +
        (selectMode ? ' reset-mode' : '') +
        (resetSelected ? ' reset-selected' : '') +
        (dark ? ' dark' : '') +
        (notConnected ? ' unlinked' : '')
      }
      style={{ borderLeftColor: accentColor }}
      onClick={onClick}
    >
      <div className="sb-active-head">
        <div>
          <h3>{name}</h3>
          <p>{subtitle}</p>
        </div>
        <div className="sb-active-logo">
          <PlatformLogo platform={platformKey} />
        </div>
      </div>

      <div className="sb-active-metric">
        <strong>{primaryValue}</strong>
        {primaryUnit && <span>{primaryUnit}</span>}
        {effectiveBadge && (
          <em className={'sb-active-badge' + badgeClass}>
            {effectiveBadge}
          </em>
        )}
      </div>

      {!notConnected && (
        <>
          <div className="sb-active-divider" />

          <div className="sb-active-kv-grid">
            {statsPairs.map(([label, value]) => (
              <div className="sb-active-kv" key={label}>
                <span>{label}</span>
                <b>{value}</b>
              </div>
            ))}
          </div>
        </>
      )}

      {footerHint && <div className="sb-active-hint">{footerHint}</div>}
    </button>
  );
}

export function buildPlatformCardData(meta, profile, mode = 'profile') {
  const s = profile?.platformStats?.[meta.key] || {};
  const handle = profile?.[meta.key + 'Handle'];
  const notConnected = !handle;
  const statusBadge = notConnected
    ? 'Connect'
    : s.status === 'SYNCED'
      ? 'Synced'
      : s.status === 'LINKED'
        ? 'Linked'
        : s.status === 'ERROR'
          ? 'Error'
          : 'Pending';

  if (mode === 'contest') {
    return {
      platformKey: meta.key,
      name: meta.name,
      subtitle: handle ? `@${handle}` : 'Available to connect',
      primaryValue: handle ? fmtNum(s.contestsAttended || 0) : '—',
      primaryUnit: handle ? 'Contests' : '',
      accentColor: meta.color,
      badgeText: statusBadge,
      notConnected,
      statsPairs: [
        ['Current Rating', s.currentRating > 0 ? fmtNum(s.currentRating) : '—'],
        ['Highest Rating', s.maxRating > 0 ? fmtNum(s.maxRating) : '—'],
        ['Problems Solved', fmtNum(s.totalSolved || 0)],
        ['Rank / Tier', s.rankLabel || '—'],
      ],
    };
  }

  switch (meta.key) {
    case 'leetcode':
      return {
        platformKey: 'leetcode',
        name: 'LeetCode',
        subtitle: handle ? 'Problems Solved' : 'Connect to track DSA & contests',
        primaryValue: handle ? fmtNum(s.totalSolved || 0) : 'Not Linked',
        accentColor: '#f59e0b',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['Easy', fmtNum(s.easySolved || 0)],
          ['Medium', fmtNum(s.mediumSolved || 0)],
          ['Hard', fmtNum(s.hardSolved || 0)],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rating', s.currentRating > 0 ? fmtNum(s.currentRating) : '—'],
          ['Highest', s.maxRating > 0 ? fmtNum(s.maxRating) : '—'],
        ],
      };
    case 'codechef':
      return {
        platformKey: 'codechef',
        name: 'CodeChef',
        subtitle: handle ? 'Problems Solved' : 'Connect to track ratings & stars',
        primaryValue: handle ? fmtNum(s.totalSolved || 0) : 'Not Linked',
        accentColor: '#ea580c',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rating', s.currentRating > 0 ? fmtNum(s.currentRating) : '—'],
          ['Stars / Tier', s.rankLabel || '—'],
          ['Highest', s.maxRating > 0 ? fmtNum(s.maxRating) : '—'],
        ],
      };
    case 'codeforces':
      return {
        platformKey: 'codeforces',
        name: 'Codeforces',
        subtitle: handle ? 'Current Rating' : 'Connect to track rounds & rank',
        primaryValue: handle ? (s.currentRating > 0 ? fmtNum(s.currentRating) : '—') : 'Not Linked',
        accentColor: '#1d72b8',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['Solved', fmtNum(s.totalSolved || 0)],
          ['Max Rating', s.maxRating > 0 ? fmtNum(s.maxRating) : '—'],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rank / Tier', s.rankLabel || '—'],
          ['Active Days', fmtNum(s.activeDays || 0)],
          ['Streak', `${fmtNum(s.currentStreak || 0)}d`],
        ],
      };
    case 'gfg':
      return {
        platformKey: 'gfg',
        name: 'GeeksforGeeks',
        subtitle: handle ? 'Problems Solved' : 'Connect to track coding score',
        primaryValue: handle ? fmtNum(s.totalSolved || 0) : 'Not Linked',
        accentColor: '#16a34a',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['School', fmtNum(s.schoolSolved || 0)],
          ['Basic', fmtNum(s.basicSolved || 0)],
          ['Easy', fmtNum(s.easySolved || 0)],
          ['Medium', fmtNum(s.mediumSolved || 0)],
          ['Hard', fmtNum(s.hardSolved || 0)],
          ['Score', fmtNum(s.codingScore || 0)],
        ],
      };
    case 'hackerrank': {
      const badgeRows = (s.badges || []).slice(0, 6).map(b => [b.name, `${b.stars || 0} ★`]);
      return {
        platformKey: 'hackerrank',
        name: 'HackerRank',
        subtitle: handle ? `${fmtNum(s.stars || 0)} Total Stars` : 'Connect to track skill badges',
        primaryValue: handle ? fmtNum(s.badgesCount || 0) : 'Not Linked',
        primaryUnit: handle ? 'Badges' : '',
        accentColor: '#059669',
        badgeText: statusBadge,
        notConnected,
        statsPairs: badgeRows.length
          ? badgeRows
          : [
              ['Total Stars', fmtNum(s.stars || 0)],
              ['Badges', fmtNum(s.badgesCount || 0)],
              ['Solved', fmtNum(s.totalSolved || 0)],
            ],
      };
    }
    case 'github':
      return {
        platformKey: 'github',
        name: 'GitHub',
        subtitle: handle ? 'Public Repositories' : 'Connect to track repos & commits',
        primaryValue: handle ? fmtNum(s.repos || 0) : 'Not Linked',
        accentColor: '#181717',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['Contributions', fmtNum(s.contributions || 0)],
          ['Total Stars', fmtNum(s.stars || 0)],
          ['Followers', fmtNum(s.followers || 0)],
          ['Commits', fmtNum(s.recentCommits || 0)],
          ['Active Days', fmtNum(s.activeDays || 0)],
          ['Streak', `${fmtNum(s.currentStreak || 0)}d`],
        ],
      };
    case 'codewars':
      return {
        platformKey: 'codewars',
        name: 'Codewars',
        subtitle: handle ? 'Kata Completed' : 'Connect to track kata & kyu rank',
        primaryValue: handle ? fmtNum(s.totalSolved || 0) : 'Not Linked',
        accentColor: '#b1361e',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['Rank', s.rankLabel || '—'],
          ['Honor', fmtNum(s.codingScore || 0)],
          ['Score', s.currentRating > 0 ? fmtNum(s.currentRating) : '—'],
          ['Authored', fmtNum(s.badgesCount || 0)],
        ],
      };
    case 'atcoder':
      return {
        platformKey: 'atcoder',
        name: 'AtCoder',
        subtitle: handle ? 'Current Rating' : 'Connect to track ABC/ARC rounds',
        primaryValue: handle ? (s.currentRating > 0 ? fmtNum(s.currentRating) : fmtNum(s.totalSolved || 0)) : 'Not Linked',
        accentColor: '#0f172a',
        badgeText: statusBadge,
        notConnected,
        statsPairs: [
          ['AC Solved', fmtNum(s.totalSolved || 0)],
          ['Max Rating', s.maxRating > 0 ? fmtNum(s.maxRating) : '—'],
          ['Contests', fmtNum(s.contestsAttended || 0)],
          ['Rank / Tier', s.rankLabel || '—'],
        ],
      };
    default:
      return {
        platformKey: meta.key,
        name: meta.name,
        subtitle: handle ? `@${handle}` : meta.category || 'Connect profile link',
        primaryValue: handle ? 'Linked' : 'Not Linked',
        accentColor: meta.color,
        badgeText: handle ? 'Linked' : 'Connect',
        notConnected,
        statsPairs: [
          ['Category', meta.category || 'Coding'],
          ['Tracking', 'Profile Link'],
        ],
      };
  }
}
