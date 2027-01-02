import { AppError } from '../middleware/auth.js';
import {
  ALL_PLATFORMS,
  CONTEST_PLATFORMS,
  contestKeyOf,
  createNotConnectedStats,
} from '../models/StudentProfile.js';
import { isValidHandle } from './platformFetcherService.js';
import { FORMULA_SUMMARY, recalculateSkillScore } from './skillScoreCalculator.js';

const SYNC_COOLDOWN_MS = 30_000;

const clean = v => (v == null ? '' : String(v).trim());
const emptyToNull = v => {
  const c = clean(v);
  return c ? c : null;
};

function statsOf(profile, platform) {
  return profile?.platformStats?.[platform] || createNotConnectedStats(platform);
}

function handleOf(profile, platform) {
  return profile?.[`${platform}Handle`] || null;
}

function ratingOf(profile, platform) {
  return statsOf(profile, platform).currentRating || 0;
}

function countForPlatform(profile, filter) {
  if (filter === 'all') return profile?.totalContestsAttended || 0;
  return statsOf(profile, filter).contestsAttended || 0;
}

function connectedPlatformsCount(profile) {
  return ALL_PLATFORMS.filter(pl => Boolean(handleOf(profile, pl))).length;
}

function hasLinkedData(profile) {
  return (
    connectedPlatformsCount(profile) > 0 ||
    (profile?.skillScore || 0) > 0 ||
    (profile?.totalProblemsSolved || 0) > 0 ||
    (profile?.totalContestsAttended || 0) > 0
  );
}

function toSummary(profile, currentUserId) {
  return {
    userId: profile.userId,
    fullName: profile.fullName,
    rollNumber: profile.rollNumber || null,
    branch: profile.branch || null,
    section: profile.section || null,
    year: profile.year ?? null,
    cgpa: profile.cgpa !== null && profile.cgpa !== undefined ? Number(profile.cgpa) : null,
    skillScore: profile.skillScore || 0,
    totalProblemsSolved: profile.totalProblemsSolved || 0,
    totalContestsAttended: profile.totalContestsAttended || 0,
    consistencyStreak: profile.consistencyStreak || 0,
    leetcodeRating: ratingOf(profile, 'leetcode'),
    codechefRating: ratingOf(profile, 'codechef'),
    codeforcesRating: ratingOf(profile, 'codeforces'),
    githubContributions: statsOf(profile, 'github').contributions || 0,
    connectedCount: connectedPlatformsCount(profile),
    hasLinkedData: hasLinkedData(profile),
    handles: Object.fromEntries(ALL_PLATFORMS.map(pl => [pl, profile[`${pl}Handle`] || ''])),
    isCurrentUser: Boolean(currentUserId && currentUserId === profile.userId),
  };
}

function metric(label, me, opponent, lowerIsBetter = false) {
  const a = Number(me) || 0;
  const b = Number(opponent) || 0;
  return {
    label,
    me: a,
    opponent: b,
    diff: Math.round((a - b) * 10) / 10,
    lowerIsBetter,
  };
}

function tallyWinner(metrics) {
  let meWins = 0;
  let oppWins = 0;
  for (const m of metrics) {
    if (m.me === m.opponent) continue;
    const meBetter = m.lowerIsBetter ? m.me < m.opponent : m.me > m.opponent;
    if (meBetter) meWins += 1;
    else oppWins += 1;
  }
  return meWins > oppWins ? 'ME' : oppWins > meWins ? 'OPPONENT' : 'TIE';
}

function serializeProfile(doc) {
  return typeof doc?.toObject === 'function' ? doc.toObject() : doc;
}

export function createStudentService({ ProfileModel, fetcher, showcaseService = null }) {
  const lastSyncAttempt = new Map();

  async function getOrCreateProfile(user) {
    const userId = String(user._id);
    let profile = await ProfileModel.findOne({ userId });
    if (!profile) {
      profile = {
        userId,
        fullName: user.fullName,
        email: user.email,
        rollNumber: null,
        branch: null,
        section: null,
        year: null,
        cgpa: null,
        ...Object.fromEntries(ALL_PLATFORMS.map(pl => [`${pl}Handle`, null])),
        platformStats: Object.fromEntries(ALL_PLATFORMS.map(pl => [pl, createNotConnectedStats(pl)])),
        contests: [],
        totalProblemsSolved: 0,
        totalContestsAttended: 0,
        consistencyStreak: 0,
        skillScore: 0,
        scoreBreakdown: { problems: 0, ratings: 0, contests: 0, consistency: 0, github: 0, hackerrank: 0 },
        lastSyncedAt: null,
      };
      recalculateSkillScore(profile);
      return serializeProfile(await ProfileModel.create(profile));
    }
    if (profile.fullName !== user.fullName || profile.email !== user.email) {
      profile.fullName = user.fullName;
      profile.email = user.email;
      await profile.save();
    }
    return serializeProfile(profile);
  }

  return {
    FORMULA_SUMMARY,
    getOrCreateProfile,

    async updateProfile(user, body = {}) {
      const userId = String(user._id);
      const profile = await getOrCreateProfile(user);

      // Validate academic fields
      let roll = clean(body.rollNumber);
      if (roll.length > 30) throw new AppError(400, 'Roll number is too long.');
      if (roll) {
        roll = roll.toUpperCase();
        const existing = await ProfileModel.findOne({ rollNumber: new RegExp(`^${roll.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
        if (existing && existing.userId !== userId) {
          throw new AppError(409, 'That roll number is already registered by another student.');
        }
      }

      const branch = clean(body.branch);
      if (branch.length > 30) throw new AppError(400, 'Branch is too long.');
      const section = clean(body.section);
      if (section.length > 10) throw new AppError(400, 'Section is too long.');

      let year = null;
      if (body.year !== null && body.year !== undefined && body.year !== '') {
        year = Number(body.year);
        if (!Number.isInteger(year) || year < 1 || year > 4) {
          throw new AppError(400, 'Year must be between 1 and 4.');
        }
      }

      // Validate and update platform handles
      const nextPlatformStats = { ...(profile.platformStats || {}) };
      const removed = new Set();

      for (const pl of ALL_PLATFORMS) {
        const key = `${pl}Handle`;
        const newHandle = emptyToNull(body[key]);
        if (newHandle && !isValidHandle(newHandle)) {
          throw new AppError(400, `Invalid ${pl} handle format.`);
        }
        const oldHandle = emptyToNull(profile[key]);
        profile[key] = newHandle;
        if (!newHandle) {
          nextPlatformStats[pl] = createNotConnectedStats(pl);
          removed.add(pl);
        } else if (!oldHandle || newHandle.toLowerCase() !== oldHandle.toLowerCase()) {
          nextPlatformStats[pl] = {
            ...createNotConnectedStats(pl),
            handle: newHandle,
            connected: true,
            status: 'PENDING',
          };
        }
      }

      profile.rollNumber = roll || null;
      profile.branch = branch ? branch.toUpperCase() : null;
      profile.section = section ? section.toUpperCase() : null;
      profile.year = year;
      profile.platformStats = nextPlatformStats;
      if (removed.size) {
        profile.contests = (profile.contests || []).filter(c => !removed.has(c.platform));
      }

      lastSyncAttempt.delete(userId);
      recalculateSkillScore(profile);

      const saved = await ProfileModel.findOneAndUpdate({ userId }, { $set: profile }, { new: true, upsert: true });
      return serializeProfile(saved);
    },

    async syncMyProfile(user) {
      const userId = String(user._id);
      const now = Date.now();
      const prev = lastSyncAttempt.get(userId);
      if (prev && now - prev < SYNC_COOLDOWN_MS) {
        const waitSec = Math.ceil((SYNC_COOLDOWN_MS - (now - prev)) / 1000);
        throw new AppError(429, `Please wait ${waitSec}s before refreshing again.`);
      }
      lastSyncAttempt.set(userId, now);

      const profile = await getOrCreateProfile(user);
      const nextStats = { ...(profile.platformStats || {}) };
      const allContests = [];
      const allCertificates = [];

      for (const pl of ALL_PLATFORMS) {
        const handle = handleOf(profile, pl);
        if (!handle) {
          nextStats[pl] = createNotConnectedStats(pl);
          continue;
        }
        const { stats, contests, certificates = [] } = await fetcher.fetch(pl, handle);
        const existing = nextStats[pl];
        if (
          stats.status === 'ERROR' &&
          existing &&
          existing.status === 'SYNCED' &&
          existing.handle &&
          existing.handle.toLowerCase() === handle.toLowerCase()
        ) {
          nextStats[pl] = { ...existing, status: 'ERROR', errorMessage: stats.errorMessage };
          allContests.push(...(profile.contests || []).filter(c => c.platform === pl));
        } else {
          nextStats[pl] = stats;
          allContests.push(...contests);
          if (certificates.length) allCertificates.push(...certificates);
        }
      }

      allContests.sort((a, b) => new Date(b.contestDate || 0) - new Date(a.contestDate || 0));
      profile.platformStats = nextStats;
      profile.contests = allContests;
      profile.lastSyncedAt = new Date(now);
      recalculateSkillScore(profile);

      let saved = await ProfileModel.findOneAndUpdate({ userId }, { $set: profile }, { new: true, upsert: true });
      if (allCertificates.length && showcaseService?.syncPlatformCertificates) {
        try {
          const { insertedCount } = await showcaseService.syncPlatformCertificates(userId, allCertificates);
          if (insertedCount > 0) {
            const refreshed = await ProfileModel.findOne({ userId });
            if (refreshed) saved = refreshed;
          }
        } catch { /* non-fatal: keep platform stats synced even if cert insert fails */ }
      }
      return serializeProfile(saved);
    },

    async getLeaderboard(user, scopeRaw = 'college', branchParam = '', sectionParam = '') {
      const userId = String(user._id);
      const me = await getOrCreateProfile(user);
      let scope = clean(scopeRaw).toLowerCase();
      if (!['section', 'branch', 'college'].includes(scope)) scope = 'college';

      const targetBranch = clean(branchParam).toUpperCase() || clean(me.branch).toUpperCase();
      const targetSection = clean(sectionParam).toUpperCase() || clean(me.section).toUpperCase();

      const all = (await ProfileModel.find().sort({ skillScore: -1 })).map(serializeProfile);
      const availableBranches = [...new Set(all.map(p => p.branch).filter(Boolean))].sort();
      const availableSections = [...new Set(all.map(p => p.section).filter(Boolean))].sort();

      let filtered = all;
      if (scope === 'branch') {
        filtered = all.filter(p => !targetBranch || (p.branch || '').toUpperCase() === targetBranch);
      } else if (scope === 'section') {
        filtered = all
          .filter(p => !targetBranch || (p.branch || '').toUpperCase() === targetBranch)
          .filter(p => !targetSection || (p.section || '').toUpperCase() === targetSection);
      }

      const rankedProfiles = filtered
        .filter(p => hasLinkedData(p))
        .sort(
          (a, b) =>
            (b.skillScore || 0) - (a.skillScore || 0) ||
            (b.totalProblemsSolved || 0) - (a.totalProblemsSolved || 0) ||
            String(a.fullName || '').localeCompare(String(b.fullName || ''), undefined, { sensitivity: 'base' })
        );

      const unrankedProfiles = filtered
        .filter(p => !hasLinkedData(p))
        .sort(
          (a, b) =>
            String(a.rollNumber || '').localeCompare(String(b.rollNumber || ''), undefined, { sensitivity: 'base' }) ||
            String(a.fullName || '').localeCompare(String(b.fullName || ''), undefined, { sensitivity: 'base' })
        );

      // Standard competition ranking (1, 1, 3) for tied skillScore values among linked students
      const scoreCounts = new Map();
      for (const p of rankedProfiles) {
        const key = Number((p.skillScore || 0).toFixed(1));
        scoreCounts.set(key, (scoreCounts.get(key) || 0) + 1);
      }

      let myRank = null;
      let prevScore = null;
      let currentRank = 0;
      const entries = [];

      for (let i = 0; i < rankedProfiles.length; i += 1) {
        const p = rankedProfiles[i];
        const scoreKey = Number((p.skillScore || 0).toFixed(1));
        if (prevScore === null || scoreKey !== prevScore) {
          currentRank = i + 1;
          prevScore = scoreKey;
        }
        const isTied = (scoreCounts.get(scoreKey) || 0) > 1;
        if (p.userId === userId) myRank = currentRank;
        entries.push({
          rank: currentRank,
          isRanked: true,
          isTied,
          student: toSummary(p, userId),
        });
      }

      for (const p of unrankedProfiles) {
        entries.push({
          rank: null,
          isRanked: false,
          isTied: false,
          student: toSummary(p, userId),
        });
      }

      return {
        scope,
        branch: targetBranch || null,
        section: targetSection || null,
        totalStudents: entries.length,
        rankedStudents: rankedProfiles.length,
        unrankedStudents: unrankedProfiles.length,
        myRank,
        entries,
        availableBranches,
        availableSections,
        scoringFormula: FORMULA_SUMMARY,
      };
    },

    async getContests(user, platformRaw = 'all', contestKeyRaw = '') {
      const userId = String(user._id);
      const me = await getOrCreateProfile(user);
      let platformFilter = clean(platformRaw).toLowerCase();
      if (!CONTEST_PLATFORMS.includes(platformFilter)) platformFilter = 'all';

      const myContests = (me.contests || [])
        .filter(c => platformFilter === 'all' || c.platform === platformFilter)
        .sort((a, b) => new Date(b.contestDate || 0) - new Date(a.contestDate || 0));

      const contestCountsByPlatform = {};
      for (const p of CONTEST_PLATFORMS) {
        contestCountsByPlatform[p] = statsOf(me, p).contestsAttended || 0;
      }

      const all = (await ProfileModel.find().sort({ skillScore: -1 })).map(serializeProfile);
      const byContest = new Map();
      const meta = new Map();

      for (const p of all) {
        for (const c of p.contests || []) {
          if (platformFilter !== 'all' && c.platform !== platformFilter) continue;
          const key = contestKeyOf(c);
          if (!meta.has(key)) meta.set(key, c);
          if (!byContest.has(key)) byContest.set(key, []);
          byContest.get(key).push({ profile: p, record: c });
        }
      }

      const availableContests = [...byContest.entries()]
        .map(([key, parts]) => {
          const c = meta.get(key);
          return {
            contestKey: key,
            platform: c.platform,
            contestName: c.contestName,
            contestDate: c.contestDate || null,
            participantCount: parts.length,
          };
        })
        .sort((a, b) => b.participantCount - a.participantCount || new Date(b.contestDate || 0) - new Date(a.contestDate || 0))
        .slice(0, 100);

      let selectedContestKey = clean(contestKeyRaw);
      let contestLeaderboard = [];

      if (selectedContestKey && byContest.has(selectedContestKey)) {
        const parts = [...byContest.get(selectedContestKey)].sort((a, b) => {
          const ar = a.record.rank > 0 ? a.record.rank : Number.MAX_SAFE_INTEGER;
          const br = b.record.rank > 0 ? b.record.rank : Number.MAX_SAFE_INTEGER;
          return ar - br || (b.record.rating || 0) - (a.record.rating || 0);
        });
        contestLeaderboard = parts.map(({ profile: p, record: r }, idx) => ({
          position: idx + 1,
          userId: p.userId,
          fullName: p.fullName,
          rollNumber: p.rollNumber || null,
          branch: p.branch || null,
          section: p.section || null,
          platform: r.platform,
          contestRank: r.rank || 0,
          rating: r.rating || 0,
          ratingChange: r.ratingChange || 0,
          problemsSolved: r.problemsSolved || 0,
          totalContestsWritten: countForPlatform(p, r.platform),
          isCurrentUser: p.userId === userId,
        }));
      } else {
        selectedContestKey = 'overall';
        const rankedContesters = all
          .filter(p => countForPlatform(p, platformFilter) > 0)
          .sort(
            (a, b) =>
              countForPlatform(b, platformFilter) - countForPlatform(a, platformFilter) ||
              (b.skillScore || 0) - (a.skillScore || 0) ||
              String(a.fullName || '').localeCompare(String(b.fullName || ''), undefined, { sensitivity: 'base' })
          );
        const unrankedContesters = all
          .filter(p => countForPlatform(p, platformFilter) === 0)
          .sort((a, b) => String(a.rollNumber || '').localeCompare(String(b.rollNumber || ''), undefined, { sensitivity: 'base' }));

        const countFreq = new Map();
        for (const p of rankedContesters) {
          const c = countForPlatform(p, platformFilter);
          countFreq.set(c, (countFreq.get(c) || 0) + 1);
        }

        let prevCount = null;
        let currentPos = 0;
        contestLeaderboard = [
          ...rankedContesters.map((p, idx) => {
            const written = countForPlatform(p, platformFilter);
            if (prevCount === null || written !== prevCount) {
              currentPos = idx + 1;
              prevCount = written;
            }
            return {
              position: currentPos,
              isRanked: true,
              isTied: (countFreq.get(written) || 0) > 1,
              userId: p.userId,
              fullName: p.fullName,
              rollNumber: p.rollNumber || null,
              branch: p.branch || null,
              section: p.section || null,
              platform: platformFilter,
              contestRank: 0,
              rating:
                platformFilter === 'all'
                  ? Math.max(ratingOf(p, 'leetcode'), ratingOf(p, 'codechef'), ratingOf(p, 'codeforces'), ratingOf(p, 'atcoder'))
                  : ratingOf(p, platformFilter),
              ratingChange: 0,
              problemsSolved: 0,
              totalContestsWritten: written,
              isCurrentUser: p.userId === userId,
            };
          }),
          ...unrankedContesters.map(p => ({
            position: null,
            isRanked: false,
            isTied: false,
            userId: p.userId,
            fullName: p.fullName,
            rollNumber: p.rollNumber || null,
            branch: p.branch || null,
            section: p.section || null,
            platform: platformFilter,
            contestRank: 0,
            rating:
              platformFilter === 'all'
                ? Math.max(ratingOf(p, 'leetcode'), ratingOf(p, 'codechef'), ratingOf(p, 'codeforces'), ratingOf(p, 'atcoder'))
                : ratingOf(p, platformFilter),
            ratingChange: 0,
            problemsSolved: 0,
            totalContestsWritten: 0,
            isCurrentUser: p.userId === userId,
          })),
        ];
      }

      return {
        platformFilter,
        totalContestsAttended: me.totalContestsAttended || 0,
        contestCountsByPlatform,
        myContests,
        availableContests,
        selectedContestKey,
        contestLeaderboard,
      };
    },

    async searchPeers(user, qRaw = '', branchRaw = '', sectionRaw = '') {
      const userId = String(user._id);
      const q = clean(qRaw).toLowerCase();
      const b = clean(branchRaw).toUpperCase();
      const s = clean(sectionRaw).toUpperCase();

      const all = (await ProfileModel.find().sort({ skillScore: -1 })).map(serializeProfile);
      return all
        .filter(p => p.userId !== userId)
        .filter(p => !b || (p.branch || '').toUpperCase() === b)
        .filter(p => !s || (p.section || '').toUpperCase() === s)
        .filter(
          p =>
            !q ||
            [p.fullName, p.rollNumber, p.email, ...ALL_PLATFORMS.map(pl => p[`${pl}Handle`])].some(val =>
              String(val || '').toLowerCase().includes(q)
            )
        )
        .slice(0, 50)
        .map(p => toSummary(p, userId));
    },

    async compareHeadToHead(user, opponentUserId) {
      const oppId = clean(opponentUserId);
      if (!oppId) throw new AppError(400, 'Select a student to compare with.');
      const me = await getOrCreateProfile(user);
      const oppDoc = await ProfileModel.findOne({ userId: oppId });
      if (!oppDoc) throw new AppError(404, 'Student not found.');
      const opp = serializeProfile(oppDoc);

      // 1. Platform-wise comparison (all coding platforms except GitHub, which has its own tab)
      const COMPARE_PLATFORMS = [...CONTEST_PLATFORMS, 'gfg', 'hackerrank'];
      const platformComparison = COMPARE_PLATFORMS.map(pl => {
        const a = statsOf(me, pl);
        const b = statsOf(opp, pl);
        const metrics = [];
        if (pl === 'hackerrank') {
          metrics.push(
            metric('Total Stars', a.stars, b.stars),
            metric('Badges Earned', a.badgesCount, b.badgesCount),
            metric('Challenges Solved', a.totalSolved, b.totalSolved)
          );
        } else if (pl === 'gfg') {
          metrics.push(
            metric('Problems Solved', a.totalSolved, b.totalSolved),
            metric('Coding Score', a.codingScore, b.codingScore),
            metric('School', a.schoolSolved, b.schoolSolved),
            metric('Basic', a.basicSolved, b.basicSolved),
            metric('Easy', a.easySolved, b.easySolved),
            metric('Medium', a.mediumSolved, b.mediumSolved),
            metric('Hard', a.hardSolved, b.hardSolved),
            metric('Current Streak', a.currentStreak, b.currentStreak)
          );
        } else {
          metrics.push(metric('Problems Solved', a.totalSolved, b.totalSolved));
          if (pl === 'leetcode') {
            metrics.push(
              metric('Easy', a.easySolved, b.easySolved),
              metric('Medium', a.mediumSolved, b.mediumSolved),
              metric('Hard', a.hardSolved, b.hardSolved)
            );
          }
          metrics.push(
            metric('Current Rating', a.currentRating, b.currentRating),
            metric('Highest Rating', a.maxRating, b.maxRating),
            metric('Contests Attended', a.contestsAttended, b.contestsAttended),
            metric('Active Days', a.activeDays, b.activeDays),
            metric('Current Streak', a.currentStreak, b.currentStreak)
          );
        }
        return {
          platform: pl,
          myHandle: handleOf(me, pl),
          opponentHandle: handleOf(opp, pl),
          metrics,
          winner: tallyWinner(metrics),
        };
      });

      // 2. Contest-wise comparison
      const summary = [
        metric('Total Contests', me.totalContestsAttended, opp.totalContestsAttended),
        metric('LeetCode Contests', statsOf(me, 'leetcode').contestsAttended, statsOf(opp, 'leetcode').contestsAttended),
        metric('CodeChef Contests', statsOf(me, 'codechef').contestsAttended, statsOf(opp, 'codechef').contestsAttended),
        metric('Codeforces Contests', statsOf(me, 'codeforces').contestsAttended, statsOf(opp, 'codeforces').contestsAttended),
        metric('LeetCode Max Rating', statsOf(me, 'leetcode').maxRating, statsOf(opp, 'leetcode').maxRating),
        metric('CodeChef Max Rating', statsOf(me, 'codechef').maxRating, statsOf(opp, 'codechef').maxRating),
        metric('Codeforces Max Rating', statsOf(me, 'codeforces').maxRating, statsOf(opp, 'codeforces').maxRating),
      ];

      const oppMap = new Map();
      for (const c of opp.contests || []) {
        const key = contestKeyOf(c);
        if (!oppMap.has(key)) oppMap.set(key, c);
      }
      const sharedContests = [];
      for (const mine of me.contests || []) {
        const key = contestKeyOf(mine);
        const theirs = oppMap.get(key);
        if (!theirs) continue;
        let winner = 'TIE';
        if (mine.rank > 0 && theirs.rank > 0) {
          winner = mine.rank < theirs.rank ? 'ME' : theirs.rank < mine.rank ? 'OPPONENT' : 'TIE';
        } else if (mine.rating !== theirs.rating) {
          winner = mine.rating > theirs.rating ? 'ME' : 'OPPONENT';
        }
        sharedContests.push({
          contestKey: key,
          platform: mine.platform,
          contestName: mine.contestName,
          contestDate: mine.contestDate || null,
          myRank: mine.rank || 0,
          opponentRank: theirs.rank || 0,
          myRating: mine.rating || 0,
          opponentRating: theirs.rating || 0,
          winner,
        });
      }
      sharedContests.sort((a, b) => new Date(b.contestDate || 0) - new Date(a.contestDate || 0));

      // 3. GitHub-wise comparison
      const ghMe = statsOf(me, 'github');
      const ghOpp = statsOf(opp, 'github');
      const githubComparison = [
        metric('Public Repositories', ghMe.repos, ghOpp.repos),
        metric('Total Stars', ghMe.stars, ghOpp.stars),
        metric('Followers', ghMe.followers, ghOpp.followers),
        metric('Recent Commits', ghMe.recentCommits, ghOpp.recentCommits),
        metric('Contributions', ghMe.contributions, ghOpp.contributions),
        metric('Active Days', ghMe.activeDays, ghOpp.activeDays),
        metric('Current Streak', ghMe.currentStreak, ghOpp.currentStreak),
        metric('Max Streak', ghMe.maxStreak, ghOpp.maxStreak),
      ];

      const overallWinner = me.skillScore > opp.skillScore ? 'ME' : opp.skillScore > me.skillScore ? 'OPPONENT' : 'TIE';

      return {
        me,
        opponent: opp,
        overallWinner,
        platformComparison,
        contestComparison: {
          summary,
          sharedContests,
          myPlatforms: CONTEST_PLATFORMS,
          winner: tallyWinner(summary),
        },
        githubComparison,
      };
    },
  };
}
