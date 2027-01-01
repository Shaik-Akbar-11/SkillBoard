import assert from 'node:assert/strict';
import test from 'node:test';
import { createManagementService, REQUEST_CATEGORIES } from '../src/services/managementService.js';
import { DEFAULT_GRADING_CONFIG, recalculateSkillScore } from '../src/services/skillScoreCalculator.js';

test('recalculateSkillScore respects custom grading configuration weights', () => {
  const profile = {
    platformStats: {
      leetcode: { totalSolved: 10, easySolved: 5, mediumSolved: 3, hardSolved: 2, contestsAttended: 2, currentRating: 1500 },
      codechef: { totalSolved: 4, contestsAttended: 1, currentRating: 1400, rankLabel: '2★' },
      github: { contributions: 20, repos: 3, stars: 1 },
      hackerrank: { badgesCount: 2, stars: 4 },
    },
    scoreBreakdown: {},
  };

  const custom = {
    ...DEFAULT_GRADING_CONFIG,
    lcEasy: 1,
    lcMedium: 2,
    lcHard: 3,
    lcContests: 2,
    lcRatingFactor: 0,
    ccProblems: 1,
    ccContests: 2,
    ccRatingFactor: 0,
    ccStars: 5,
    ghContributions: 1,
    ghRepositories: 5,
    ghStars: 0,
    hrBadges: 1,
    hrStars: 0,
  };

  recalculateSkillScore(profile, null, custom);
  // LC: 5*1 + 3*2 + 2*3 = 17, CC: 4*1 = 4 -> problems = 21
  assert.equal(profile.scoreBreakdown.problems, 21);
  // contests: (2 + 1) * 2 = 6
  assert.equal(profile.scoreBreakdown.contests, 6);
  // ratings: ccStars 2 * 5 = 10
  assert.equal(profile.scoreBreakdown.ratings, 10);
  // github: 20*1 + 3*5 = 35
  assert.equal(profile.scoreBreakdown.github, 35);
  // hackerrank: 2*1 = 2
  assert.equal(profile.scoreBreakdown.hackerrank, 2);
  assert.equal(profile.skillScore, 74);
});

test('managementService promotes semesters and enforces branch isolation on contact requests', async () => {
  const profiles = [
    {
      userId: 'u1',
      rollNumber: 'Y24CM001',
      fullName: 'Alice',
      branch: 'CSM',
      section: 'A',
      year: 1,
      semester: 1,
      skillScore: 200,
      totalProblemsSolved: 80,
      totalContestsAttended: 3,
      consistencyStreak: 5,
      leetcodeHandle: 'alice_lc',
      platformStats: { leetcode: { currentRating: 1450 } },
      async save() { return this; },
    },
    {
      userId: 'u2',
      rollNumber: 'Y24IT001',
      fullName: 'Bob',
      branch: 'IT',
      section: 'A',
      year: 1,
      semester: 2,
      skillScore: 20,
      totalProblemsSolved: 5,
      totalContestsAttended: 0,
      consistencyStreak: 0,
      platformStats: {},
      async save() { return this; },
    },
  ];

  const fakePool = {
    async query(sql) {
      if (/from public\.system_settings/i.test(sql)) return { rows: [{}] };
      if (/from public\.contact_requests where id = \$1/i.test(sql)) {
        return { rows: [{ id: 'req-1', branch: 'IT', status: 'OPEN', admin_note: '', resolved_by: null }] };
      }
      return { rows: [], rowCount: 1 };
    },
  };
  const fakeProfileModel = {
    find() {
      return {
        sort: async () => profiles,
        then: (res, rej) => Promise.resolve(profiles).then(res, rej),
      };
    },
    findOne: async () => null,
  };

  const svc = createManagementService({
    pool: fakePool,
    ProfileModel: fakeProfileModel,
    UserModel: {},
    RefreshTokenModel: {},
  });

  // Dry run promotion from Sem 1 -> Sem 2
  const dry = await svc.promoteSemester({ fromSemester: 1, toSemester: 2, dryRun: true });
  assert.equal(dry.matchedCount, 1);
  assert.equal(profiles[0].semester, 1);

  // Actual promotion from Sem 1 -> Sem 3 (auto-updates year -> 2)
  const promoted = await svc.promoteSemester({ fromSemester: 1, toSemester: 3 });
  assert.equal(promoted.promotedCount, 1);
  assert.equal(profiles[0].semester, 3);
  assert.equal(profiles[0].year, 2);

  // Placement eligibility check
  const placement = await svc.evaluatePlacement();
  assert.equal(placement.eligibleCount, 1);
  assert.equal(placement.notEligibleCount, 1);
  assert.equal(placement.students.find(s => s.userId === 'u1').eligible, true);
  assert.equal(placement.students.find(s => s.userId === 'u2').eligible, false);

  // HOD from CSM cannot update IT contact request
  await assert.rejects(
    () => svc.updateContactRequest('req-1', { email: 'csm@rvrjc.edu' }, { status: 'RESOLVED' }, { branch: 'CSM' }),
    /another branch/i
  );

  // Add department validation
  await assert.rejects(() => svc.addDepartment({ code: 'A', name: 'Bad' }), /at least 2/i);
  const dept = await svc.addDepartment({ code: 'csm', name: 'CSE (AI & ML)' });
  assert.deepEqual(dept, { code: 'CSM', name: 'CSE (AI & ML)' });

  // Request categories support Infrastructure, Subject, Placements, etc.
  assert.ok(REQUEST_CATEGORIES.includes('INFRASTRUCTURE'));
  assert.ok(REQUEST_CATEGORIES.includes('SUBJECT'));
  assert.ok(REQUEST_CATEGORIES.includes('PLACEMENTS'));

  // Placement criteria supports year filtering and allowedYears/allowedSemesters
  const yrPlacement = await svc.evaluatePlacement({ year: 2 });
  assert.equal(yrPlacement.totalInScope, 1);
  assert.equal(yrPlacement.students[0].userId, 'u1');
  const blockedPlacement = await svc.evaluatePlacement({ overrides: { allowedYears: [3, 4] } });
  assert.equal(blockedPlacement.eligibleCount, 0);
  assert.match(blockedPlacement.students.find(s => s.userId === 'u1').reasons.join(', '), /Year 2 not in Y3\/Y4/);

  // Placement Min CGPA enforcement
  profiles[0].cgpa = 6.8;
  const cgpaBlocked = await svc.evaluatePlacement({ overrides: { minCgpa: 7.5 } });
  assert.equal(cgpaBlocked.eligibleCount, 0);
  assert.match(cgpaBlocked.students.find(s => s.userId === 'u1').reasons.join(', '), /CGPA 6\.80\/7\.5/);
  const cgpaPass = await svc.evaluatePlacement({ overrides: { minCgpa: 6.5 } });
  assert.equal(cgpaPass.eligibleCount, 1);
});
