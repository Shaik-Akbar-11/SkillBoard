import mongoose from 'mongoose';

export const AUTO_SYNC_PLATFORMS = ['leetcode', 'codechef', 'codeforces', 'github', 'gfg', 'hackerrank', 'atcoder'];
export const LINK_ONLY_PLATFORMS = ['kaggle', 'hackerearth', 'spoj', 'codingninjas', 'interviewbit'];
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

const platformStatsSchema = new mongoose.Schema(
  {
    platform: { type: String, required: true },
    handle: { type: String, default: null },
    connected: { type: Boolean, default: false },
    status: { type: String, enum: ['NOT_CONNECTED', 'PENDING', 'SYNCED', 'LINKED', 'ERROR'], default: 'NOT_CONNECTED' },
    errorMessage: { type: String, default: null },
    totalSolved: { type: Number, default: 0 },
    schoolSolved: { type: Number, default: 0 },
    basicSolved: { type: Number, default: 0 },
    easySolved: { type: Number, default: 0 },
    mediumSolved: { type: Number, default: 0 },
    hardSolved: { type: Number, default: 0 },
    currentRating: { type: Number, default: 0 },
    maxRating: { type: Number, default: 0 },
    rankLabel: { type: String, default: null },
    contestsAttended: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    maxStreak: { type: Number, default: 0 },
    activeDays: { type: Number, default: 0 },
    repos: { type: Number, default: 0 },
    stars: { type: Number, default: 0 },
    followers: { type: Number, default: 0 },
    recentCommits: { type: Number, default: 0 },
    contributions: { type: Number, default: 0 },
    badgesCount: { type: Number, default: 0 },
    codingScore: { type: Number, default: 0 },
    badges: { type: [{ name: String, stars: Number, solved: Number }], default: [] },
    lastSyncedAt: { type: Date, default: null },
  },
  { _id: false }
);

const contestRecordSchema = new mongoose.Schema(
  {
    platform: { type: String, required: true },
    contestId: { type: String, default: '' },
    contestName: { type: String, required: true },
    contestDate: { type: Date, default: null },
    rank: { type: Number, default: 0 },
    rating: { type: Number, default: 0 },
    ratingChange: { type: Number, default: 0 },
    problemsSolved: { type: Number, default: 0 },
  },
  { _id: false }
);

const studentProfileSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    rollNumber: { type: String, default: null, index: true },
    branch: { type: String, default: null, index: true },
    section: { type: String, default: null },
    year: { type: Number, min: 1, max: 4, default: null },

    leetcodeHandle: { type: String, default: null },
    codechefHandle: { type: String, default: null },
    codeforcesHandle: { type: String, default: null },
    githubHandle: { type: String, default: null },
    gfgHandle: { type: String, default: null },
    hackerrankHandle: { type: String, default: null },
    atcoderHandle: { type: String, default: null },
    kaggleHandle: { type: String, default: null },
    hackerearthHandle: { type: String, default: null },
    spojHandle: { type: String, default: null },
    codingninjasHandle: { type: String, default: null },
    interviewbitHandle: { type: String, default: null },

    platformStats: {
      leetcode: { type: platformStatsSchema, default: () => createNotConnectedStats('leetcode') },
      codechef: { type: platformStatsSchema, default: () => createNotConnectedStats('codechef') },
      codeforces: { type: platformStatsSchema, default: () => createNotConnectedStats('codeforces') },
      github: { type: platformStatsSchema, default: () => createNotConnectedStats('github') },
      gfg: { type: platformStatsSchema, default: () => createNotConnectedStats('gfg') },
      hackerrank: { type: platformStatsSchema, default: () => createNotConnectedStats('hackerrank') },
      atcoder: { type: platformStatsSchema, default: () => createNotConnectedStats('atcoder') },
      kaggle: { type: platformStatsSchema, default: () => createNotConnectedStats('kaggle') },
      hackerearth: { type: platformStatsSchema, default: () => createNotConnectedStats('hackerearth') },
      spoj: { type: platformStatsSchema, default: () => createNotConnectedStats('spoj') },
      codingninjas: { type: platformStatsSchema, default: () => createNotConnectedStats('codingninjas') },
      interviewbit: { type: platformStatsSchema, default: () => createNotConnectedStats('interviewbit') },
    },
    contests: { type: [contestRecordSchema], default: [] },

    totalProblemsSolved: { type: Number, default: 0 },
    totalContestsAttended: { type: Number, default: 0 },
    consistencyStreak: { type: Number, default: 0 },
    skillScore: { type: Number, default: 0 },
    scoreBreakdown: {
      problems: { type: Number, default: 0 },
      ratings: { type: Number, default: 0 },
      contests: { type: Number, default: 0 },
      consistency: { type: Number, default: 0 },
      github: { type: Number, default: 0 },
    },

    lastSyncedAt: { type: Date, default: null },
  },
  {
    collection: 'student_profiles',
    timestamps: true,
  }
);

studentProfileSchema.index({ branch: 1, section: 1, skillScore: -1 });

export function contestKeyOf(record) {
  const idPart = record?.contestId && String(record.contestId).trim() ? record.contestId : record?.contestName;
  return `${String(record?.platform || '').toLowerCase()}::${String(idPart || '').trim().toLowerCase()}`;
}

export const StudentProfile = mongoose.model('StudentProfile', studentProfileSchema);
