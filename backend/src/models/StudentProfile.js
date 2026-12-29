export const AUTO_SYNC_PLATFORMS = ['leetcode', 'codechef', 'codeforces', 'github', 'gfg', 'hackerrank', 'atcoder', 'codewars'];
export const LINK_ONLY_PLATFORMS = ['neetcode', 'cses', 'exercism', 'hackerearth', 'codingninjas', 'interviewbit'];
export const ALL_PLATFORMS = [...AUTO_SYNC_PLATFORMS, ...LINK_ONLY_PLATFORMS];
export const CONTEST_PLATFORMS = ['leetcode', 'codechef', 'codeforces', 'atcoder'];

export function createNotConnectedStats(platform) {
  return {
    platform,
    handle: null,
    connected: false,
    status: 'NOT_CONNECTED',
    errorMessage: null,
    totalSolved: 0,
    schoolSolved: 0,
    basicSolved: 0,
    easySolved: 0,
    mediumSolved: 0,
    hardSolved: 0,
    currentRating: 0,
    maxRating: 0,
    rankLabel: null,
    contestsAttended: 0,
    currentStreak: 0,
    maxStreak: 0,
    activeDays: 0,
    repos: 0,
    stars: 0,
    followers: 0,
    recentCommits: 0,
    contributions: 0,
    badgesCount: 0,
    codingScore: 0,
    badges: [],
    lastSyncedAt: null,
  };
}

export function createErrorStats(platform, handle, errorMessage) {
  return {
    ...createNotConnectedStats(platform),
    handle,
    connected: true,
    status: 'ERROR',
    errorMessage,
    lastSyncedAt: new Date(),
  };
}

export function contestKeyOf(record) {
  const idPart = record?.contestId && String(record.contestId).trim() ? record.contestId : record?.contestName;
  return `${String(record?.platform || '').toLowerCase()}::${String(idPart || '').trim().toLowerCase()}`;
}
