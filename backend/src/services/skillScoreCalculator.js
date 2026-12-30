export const ACHIEVEMENT_MERIT_POINTS = 50;
export const ACHIEVEMENT_PARTICIPATION_POINTS = 20;
export const CERTIFICATION_POINTS = 30;
export const ACHIEVEMENT_POINTS_CAP = 500;
export const PROJECT_POINTS = 40;
export const PROJECT_POINTS_CAP = 400;

export const DEFAULT_GRADING_CONFIG = {
  lcEasy: 1,
  lcMedium: 2.5,
  lcHard: 5,
  lcContests: 8,
  lcRatingFactor: 0.15,
  lcBadges: 0,
  gfgSchool: 0.5,
  gfgBasic: 0.75,
  gfgEasy: 1,
  gfgMedium: 2.5,
  gfgHard: 5,
  gfgContests: 0,
  ccProblems: 2,
  ccContests: 8,
  ccRatingFactor: 0.12,
  ccStars: 0,
  ccBadges: 0,
  cfProblems: 2,
  cfContests: 8,
  cfRatingFactor: 0.18,
  acProblems: 2,
  acContests: 8,
  acRatingFactor: 0.12,
  hrStars: 10,
  hrBadges: 8,
  ghContributions: 0.4,
  ghRepositories: 4,
  ghStars: 2,
  streakPoints: 3,
  activeDayPoints: 0.5,
  achievementMerit: ACHIEVEMENT_MERIT_POINTS,
  achievementParticipation: ACHIEVEMENT_PARTICIPATION_POINTS,
  certificationPoints: CERTIFICATION_POINTS,
  projectPoints: PROJECT_POINTS,
};

export function normalizeGradingConfig(raw) {
  const out = { ...DEFAULT_GRADING_CONFIG };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULT_GRADING_CONFIG)) {
    const val = Number(raw[key]);
    if (Number.isFinite(val) && val >= 0 && val <= 1000) {
      out[key] = val;
    }
  }
  return out;
}

export const FORMULA_SUMMARY =
  'Problems (Easy×1, Medium×2.5, Hard×5, or Uncategorized×2; includes LC, CC, CF, GFG, AtCoder) + ' +
  'Ratings (LC×0.15, CC×0.12, CF×0.18, AtCoder×0.12) + Contests (×8) + ' +
  'Consistency (Streak×3 up to 100, Active days×0.5 up to 365) + ' +
  'GitHub (Contributions×0.4, Repos×4, Stars×2) + HackerRank (Stars×10, Badges×8) + ' +
  `Achievements & Certificates (Merit×${ACHIEVEMENT_MERIT_POINTS}, Certification×${CERTIFICATION_POINTS}, Participation×${ACHIEVEMENT_PARTICIPATION_POINTS}, cap ${ACHIEVEMENT_POINTS_CAP}) + ` +
  `Projects (×${PROJECT_POINTS}, cap ${PROJECT_POINTS_CAP})`;

const safe = n => Math.max(0, Number.isFinite(Number(n)) ? Number(n) : 0);
const round1 = n => Math.round(n * 10) / 10;

function parseCodeChefStars(label) {
  const m = String(label || '').match(/(\d)/);
  return m ? Number(m[1]) : 0;
}

export function recalculateSkillScore(profile, showcaseCounts = null, gradingConfig = null) {
  const cfg = normalizeGradingConfig(gradingConfig);
  const stats = profile.platformStats || {};
  const lc = stats.leetcode || {};
  const cc = stats.codechef || {};
  const cf = stats.codeforces || {};
  const gh = stats.github || {};
  const gfg = stats.gfg || {};
  const hr = stats.hackerrank || {};
  const ac = stats.atcoder || {};

  const totalSolved = safe(lc.totalSolved) + safe(cc.totalSolved) + safe(cf.totalSolved) + safe(gfg.totalSolved) + safe(ac.totalSolved);
  const totalContests = safe(lc.contestsAttended) + safe(cc.contestsAttended) + safe(cf.contestsAttended) + safe(ac.contestsAttended);
  const bestStreak = Math.max(
    safe(lc.currentStreak),
    safe(cf.currentStreak),
    safe(cc.currentStreak),
    safe(gh.currentStreak),
    safe(gfg.currentStreak),
    safe(ac.currentStreak)
  );
  const activeDays = Math.max(
    safe(lc.activeDays),
    safe(cf.activeDays),
    safe(cc.activeDays),
    safe(gh.activeDays),
    safe(gfg.activeDays),
    safe(ac.activeDays)
  );

  const lcBreakdown = safe(lc.easySolved) + safe(lc.mediumSolved) + safe(lc.hardSolved);
  const lcProblems = lcBreakdown > 0
    ? safe(lc.easySolved) * cfg.lcEasy + safe(lc.mediumSolved) * cfg.lcMedium + safe(lc.hardSolved) * cfg.lcHard
    : safe(lc.totalSolved) * ((cfg.lcEasy + cfg.lcMedium) / 2 || 2);

  const gfgBreakdown = safe(gfg.schoolSolved) + safe(gfg.basicSolved) + safe(gfg.easySolved) + safe(gfg.mediumSolved) + safe(gfg.hardSolved);
  const gfgProblems = gfgBreakdown > 0
    ? safe(gfg.schoolSolved) * cfg.gfgSchool +
      safe(gfg.basicSolved) * cfg.gfgBasic +
      safe(gfg.easySolved) * cfg.gfgEasy +
      safe(gfg.mediumSolved) * cfg.gfgMedium +
      safe(gfg.hardSolved) * cfg.gfgHard
    : safe(gfg.totalSolved) * 2.0;

  const ccProblems = safe(cc.totalSolved) * cfg.ccProblems;
  const cfProblems = safe(cf.totalSolved) * cfg.cfProblems;
  const acProblems = safe(ac.totalSolved) * cfg.acProblems;

  const problems = lcProblems + gfgProblems + ccProblems + cfProblems + acProblems;
  const ratings =
    safe(lc.currentRating) * cfg.lcRatingFactor +
    safe(cc.currentRating) * cfg.ccRatingFactor +
    safe(cf.currentRating) * cfg.cfRatingFactor +
    safe(ac.currentRating) * cfg.acRatingFactor +
    parseCodeChefStars(cc.rankLabel) * cfg.ccStars +
    safe(lc.badgesCount) * cfg.lcBadges +
    safe(cc.badgesCount) * cfg.ccBadges;
  const contests =
    safe(lc.contestsAttended) * cfg.lcContests +
    safe(cc.contestsAttended) * cfg.ccContests +
    safe(cf.contestsAttended) * cfg.cfContests +
    safe(ac.contestsAttended) * cfg.acContests +
    safe(gfg.contestsAttended) * cfg.gfgContests;
  const consistency = Math.min(bestStreak, 100) * cfg.streakPoints + Math.min(activeDays, 365) * cfg.activeDayPoints;
  const github =
    Math.min(safe(gh.contributions), 1000) * cfg.ghContributions +
    Math.min(safe(gh.repos), 50) * cfg.ghRepositories +
    Math.min(safe(gh.stars), 100) * cfg.ghStars;
  const hackerrank = safe(hr.stars) * cfg.hrStars + safe(hr.badgesCount) * cfg.hrBadges;

  let achievements;
  let projects;
  if (showcaseCounts && typeof showcaseCounts === 'object') {
    const merit = safe(showcaseCounts.meritCount);
    const participation = safe(showcaseCounts.participationCount);
    const certifications = safe(showcaseCounts.certificationCount);
    achievements = Math.min(
      ACHIEVEMENT_POINTS_CAP,
      merit * cfg.achievementMerit +
        certifications * cfg.certificationPoints +
        participation * cfg.achievementParticipation
    );
    projects = Math.min(PROJECT_POINTS_CAP, safe(showcaseCounts.projectsCount) * cfg.projectPoints);
  } else {
    achievements = Math.min(ACHIEVEMENT_POINTS_CAP, safe(profile.scoreBreakdown?.achievements));
    projects = Math.min(PROJECT_POINTS_CAP, safe(profile.scoreBreakdown?.projects));
  }

  profile.totalProblemsSolved = totalSolved;
  profile.totalContestsAttended = totalContests;
  profile.consistencyStreak = bestStreak;
  profile.scoreBreakdown = {
    problems: round1(problems),
    ratings: round1(ratings),
    contests: round1(contests),
    consistency: round1(consistency),
    github: round1(github),
    hackerrank: round1(hackerrank),
    achievements: round1(achievements),
    projects: round1(projects),
  };
  profile.skillScore = round1(problems + ratings + contests + consistency + github + hackerrank + achievements + projects);
  return profile;
}
