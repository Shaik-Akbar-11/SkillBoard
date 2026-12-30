export const BRANCHES = ['CSE', 'CSM', 'CSD', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];
export const SECTIONS = ['A', 'B', 'C', 'D'];
export const YEARS = [1, 2, 3, 4];
export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function semesterYearOf(sem) {
  const n = Number(sem);
  return n >= 1 && n <= 8 ? Math.ceil(n / 2) : null;
}

export function semesterParityOf(sem) {
  const n = Number(sem);
  if (!(n >= 1 && n <= 8)) return '';
  return n % 2 === 1 ? 'Odd' : 'Even';
}

export function effectiveSemesterOf(profile, referenceDate = new Date()) {
  const sem = Number(profile?.semester || 0);
  if (sem >= 1 && sem <= 8) return sem;
  const yr = Number(profile?.year || 0);
  if (yr >= 1 && yr <= 4) {
    const isOddTerm = referenceDate.getUTCMonth() >= 5; // Jun–Dec = odd sem (1,3,5,7), Jan–May = even sem (2,4,6,8)
    return isOddTerm ? yr * 2 - 1 : yr * 2;
  }
  return null;
}

export function formatSemesterLabel(sem, { verbose = false } = {}) {
  const n = Number(sem);
  if (!(n >= 1 && n <= 8)) return '—';
  const yr = semesterYearOf(n);
  const parity = semesterParityOf(n);
  return verbose ? `Sem ${n} (Y${yr} · ${parity})` : `Sem ${n}`;
}

export const SEMESTER_OPTIONS = SEMESTERS.map(sem => ({
  value: String(sem),
  label: formatSemesterLabel(sem, { verbose: true }),
  short: `Sem ${sem}`,
  year: semesterYearOf(sem),
  parity: semesterParityOf(sem),
}));

export const PLATFORMS = [
  {
    key: 'leetcode', name: 'LeetCode', short: 'LC', color: '#f59e0b', mode: 'sync', category: 'DSA & Contests',
    description: 'Problems solved (Easy/Med/Hard), contest ratings & streaks.',
    placeholder: 'your leetcode username',
    urlPrefix: 'https://leetcode.com/u/', signupUrl: 'https://leetcode.com',
  },
  {
    key: 'codechef', name: 'CodeChef', short: 'CC', color: '#ea580c', mode: 'sync', category: 'Competitive',
    description: 'Problems solved, star tier, ratings & Starters contests.',
    placeholder: 'your codechef username',
    urlPrefix: 'https://www.codechef.com/users/', signupUrl: 'https://www.codechef.com',
  },
  {
    key: 'codeforces', name: 'Codeforces', short: 'CF', color: '#1d72b8', mode: 'sync', category: 'Competitive',
    description: 'Round history, rating, rank tier & accepted submissions.',
    placeholder: 'your codeforces username',
    urlPrefix: 'https://codeforces.com/profile/', signupUrl: 'https://codeforces.com',
  },
  {
    key: 'gfg', name: 'GeeksforGeeks', short: 'GFG', color: '#16a34a', mode: 'sync', category: 'DSA & CS',
    description: 'Coding score, institute rank & School→Hard difficulty counts.',
    placeholder: 'your gfg username',
    urlPrefix: 'https://www.geeksforgeeks.org/profile/', signupUrl: 'https://www.geeksforgeeks.org',
  },
  {
    key: 'hackerrank', name: 'HackerRank', short: 'HR', color: '#059669', mode: 'sync', category: 'Skills & Badges',
    description: 'Verified skill badges, star counts & track completions.',
    placeholder: 'your hackerrank username',
    urlPrefix: 'https://www.hackerrank.com/profile/', signupUrl: 'https://www.hackerrank.com',
  },
  {
    key: 'github', name: 'GitHub', short: 'GH', color: '#181717', mode: 'sync', category: 'Projects & OSS',
    description: 'Full-year contributions, repos, stars, followers & streaks.',
    placeholder: 'your github username',
    urlPrefix: 'https://github.com/', signupUrl: 'https://github.com',
  },
  {
    key: 'atcoder', name: 'AtCoder', short: 'AC', color: '#0f172a', mode: 'sync', category: 'Competitive',
    description: 'ABC/ARC/AGC contest history, rating & accepted AC count.',
    placeholder: 'your atcoder username',
    urlPrefix: 'https://atcoder.jp/users/', signupUrl: 'https://atcoder.jp',
  },
  {
    key: 'codewars', name: 'Codewars', short: 'CW', color: '#b1361e', mode: 'sync', category: 'Kata & Coding',
    description: 'Kata completed, Kyu/Dan rank, honor points & language mastery.',
    placeholder: 'your codewars username',
    urlPrefix: 'https://www.codewars.com/users/', signupUrl: 'https://www.codewars.com',
  },
  {
    key: 'neetcode', name: 'NeetCode', short: 'NC', color: '#4f46e5', mode: 'link', category: 'DSA Roadmap',
    description: 'NeetCode 150 / Blind 75 & structured interview prep progress.',
    placeholder: 'your neetcode display name',
    urlPrefix: 'https://neetcode.io/profile#', signupUrl: 'https://neetcode.io/practice',
  },
  {
    key: 'cses', name: 'CSES', short: 'CS', color: '#0e7490', mode: 'link', category: 'Competitive',
    description: 'Classic CSES Problem Set for algorithms & CP mastery.',
    placeholder: 'your cses user id',
    urlPrefix: 'https://cses.fi/user/', signupUrl: 'https://cses.fi/problemset/',
  },
  {
    key: 'exercism', name: 'Exercism', short: 'EX', color: '#604fcd', mode: 'link', category: 'Practice Tracks',
    description: 'Mentored coding practice across 70+ programming languages.',
    placeholder: 'your exercism username',
    urlPrefix: 'https://exercism.org/profiles/', signupUrl: 'https://exercism.org',
  },
  {
    key: 'hackerearth', name: 'HackerEarth', short: 'HE', color: '#3730a3', mode: 'link', category: 'Competitive',
    description: 'Hiring challenges, practice tracks & rated competitions.',
    placeholder: 'your hackerearth handle',
    urlPrefix: 'https://www.hackerearth.com/@', signupUrl: 'https://www.hackerearth.com',
  },
  {
    key: 'codingninjas', name: 'Code360 (Coding Ninjas)', short: 'CN', color: '#ea580c', mode: 'link', category: 'DSA & Prep',
    description: 'Guided interview paths, contests & streak showcase.',
    placeholder: 'your code360 username',
    urlPrefix: 'https://www.naukri.com/code360/profile/', signupUrl: 'https://www.naukri.com/code360',
  },
  {
    key: 'interviewbit', name: 'InterviewBit', short: 'IB', color: '#2563eb', mode: 'link', category: 'Interview Prep',
    description: 'Placement-focused coding topics & mock interview profile.',
    placeholder: 'your interviewbit handle',
    urlPrefix: 'https://www.interviewbit.com/profile/', signupUrl: 'https://www.interviewbit.com',
  },
];

export const AUTO_SYNC_PLATFORMS = PLATFORMS.filter(p => p.mode === 'sync');
export const LINK_ONLY_PLATFORMS = PLATFORMS.filter(p => p.mode === 'link');
export const CONTEST_PLATFORMS = PLATFORMS.filter(p => ['leetcode', 'codechef', 'codeforces', 'atcoder'].includes(p.key));

export function platformMeta(key) {
  return PLATFORMS.find(p => p.key === key) || { key, name: key, short: key?.toUpperCase() || '?', color: '#126597', urlPrefix: '', mode: 'link' };
}

export function fmtNum(val) {
  return Number.isFinite(val) ? val.toLocaleString('en-IN') : '0';
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function initialsOf(name) {
  if (!name) return 'S';
  return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || 'S';
}

export function classTag(profile) {
  const parts = [];
  if (profile?.branch) parts.push(profile.branch);
  if (profile?.section) parts.push('Sec ' + profile.section);
  const sem = effectiveSemesterOf(profile);
  if (sem) parts.push(formatSemesterLabel(sem, { verbose: true }));
  return parts.length ? parts.join(' · ') : 'Academic info not set';
}
