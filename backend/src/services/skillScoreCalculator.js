export const ACHIEVEMENT_MERIT_POINTS = 50;
export const ACHIEVEMENT_PARTICIPATION_POINTS = 20;
export const CERTIFICATION_POINTS = 30;
export const ACHIEVEMENT_POINTS_CAP = 500;
export const PROJECT_POINTS = 40;
export const PROJECT_POINTS_CAP = 400;

export const FORMULA_SUMMARY =
  'Problems (Easy×1, Medium×2.5, Hard×5, or Uncategorized×2; includes LC, CC, CF, GFG, AtCoder) + ' +
  'Ratings (LC×0.15, CC×0.12, CF×0.18, AtCoder×0.12) + Contests (×8) + ' +
  'Consistency (Streak×3 up to 100, Active days×0.5 up to 365) + ' +
  'GitHub (Contributions×0.4, Repos×4, Stars×2) + HackerRank (Stars×10, Badges×8) + ' +
  `Achievements & Certificates (Merit×${ACHIEVEMENT_MERIT_POINTS}, Certification×${CERTIFICATION_POINTS}, Participation×${ACHIEVEMENT_PARTICIPATION_POINTS}, cap ${ACHIEVEMENT_POINTS_CAP}) + ` +
  `Projects (×${PROJECT_POINTS}, cap ${PROJECT_POINTS_CAP})`;

const safe = n => Math.max(0, Number.isFinite(Number(n)) ? Number(n) : 0);
const round1 = n => Math.round(n * 10) / 10;

function platformProblemPoints(p) {
  if (!p) return 0;
  const breakdownSum = safe(p.schoolSolved) + safe(p.basicSolved) + safe(p.easySolved) + safe(p.mediumSolved) + safe(p.hardSolved);
  if (breakdownSum > 0) {
    return (
      safe(p.schoolSolved) * 0.5 +
      safe(p.basicSolved) * 0.75 +
      safe(p.easySolved) * 1.0 +
      safe(p.mediumSolved) * 2.5 +
      safe(p.hardSolved) * 5.0
    );
  }
  return safe(p.totalSolved) * 2.0;
}

export function recalculateSkillScore(profile, showcaseCounts = null) {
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

  const problems =
    platformProblemPoints(lc) +
    platformProblemPoints(cc) +
    platformProblemPoints(cf) +
    platformProblemPoints(gfg) +
    platformProblemPoints(ac);
  const ratings =
    safe(lc.currentRating) * 0.15 +
    safe(cc.currentRating) * 0.12 +
    safe(cf.currentRating) * 0.18 +
    safe(ac.currentRating) * 0.12;
  const contests = totalContests * 8.0;
  const consistency = Math.min(bestStreak, 100) * 3.0 + Math.min(activeDays, 365) * 0.5;
  const github = Math.min(safe(gh.contributions), 1000) * 0.4 + Math.min(safe(gh.repos), 50) * 4.0 + Math.min(safe(gh.stars), 100) * 2.0;
  const hackerrank = safe(hr.stars) * 10.0 + safe(hr.badgesCount) * 8.0;

  let achievements;
  let projects;
  if (showcaseCounts && typeof showcaseCounts === 'object') {
    const merit = safe(showcaseCounts.meritCount);
    const participation = safe(showcaseCounts.participationCount);
    const certifications = safe(showcaseCounts.certificationCount);
    achievements = Math.min(
      ACHIEVEMENT_POINTS_CAP,
      merit * ACHIEVEMENT_MERIT_POINTS +
        certifications * CERTIFICATION_POINTS +
        participation * ACHIEVEMENT_PARTICIPATION_POINTS
    );
    projects = Math.min(PROJECT_POINTS_CAP, safe(showcaseCounts.projectsCount) * PROJECT_POINTS);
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
