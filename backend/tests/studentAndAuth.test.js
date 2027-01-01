import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createAdminStudentService } from '../src/services/adminStudentService.js';
import { createAuthService } from '../src/services/authService.js';
import { createJwtService } from '../src/services/jwtService.js';
import { isValidHandle } from '../src/services/platformFetcherService.js';
import { createStudentService } from '../src/services/studentService.js';

function createInMemoryStore() {
  const users = new Map();
  const tokens = new Map();
  const profiles = new Map();

  function wrapUser(doc) {
    return {
      ...doc,
      toSafeJSON() {
        return { id: String(this._id), fullName: this.fullName, email: this.email, role: this.role };
      },
    };
  }

  const UserModel = {
    async create(data) {
      for (const u of users.values()) {
        if (u.email === data.email) {
          const e = new Error('Duplicate key');
          e.code = 11000;
          throw e;
        }
      }
      const _id = crypto.randomUUID();
      const doc = wrapUser({ _id, ...data });
      users.set(_id, doc);
      return doc;
    },
    async findOne(query) {
      for (const u of users.values()) {
        if (query.email && u.email === query.email) return u;
      }
      return null;
    },
    async findById(id) {
      return users.get(String(id)) || null;
    },
    async exists(query) {
      for (const u of users.values()) {
        if (query.role && u.role === query.role) return { _id: u._id };
      }
      return null;
    },
    async updateOne(filter, update) {
      const u = users.get(String(filter._id));
      if (!u || u.passwordHash !== filter.passwordHash) return { matchedCount: 0 };
      Object.assign(u, update.$set);
      return { matchedCount: 1 };
    },
  };

  const RefreshTokenModel = {
    async create(data) {
      tokens.set(data._id, { ...data });
      return data;
    },
    async exists(query) {
      const t = tokens.get(query._id);
      if (!t) return null;
      if (t.userId !== query.userId) return null;
      if (t.credentialVersion !== query.credentialVersion) return null;
      if (query.expiresAt?.$gt && t.expiresAt <= query.expiresAt.$gt) return null;
      return { _id: t._id };
    },
    async findOneAndUpdate(query, update) {
      const t = tokens.get(query._id);
      if (!t || t.tokenHash !== query.tokenHash) return null;
      if (query.expiresAt?.$gt && t.expiresAt <= query.expiresAt.$gt) return null;
      Object.assign(t, update.$set);
      return { ...t };
    },
    async deleteOne(query) {
      const t = tokens.get(query._id);
      if (!t) return;
      if (query.userId && t.userId !== query.userId) return;
      if (query.tokenHash && t.tokenHash !== query.tokenHash) return;
      tokens.delete(query._id);
    },
    async deleteMany(query) {
      for (const [k, v] of tokens.entries()) {
        if (query.userId && v.userId === query.userId) tokens.delete(k);
      }
    },
  };

  const ProfileModel = {
    async findOne(query) {
      if (query.userId) {
        const p = profiles.get(query.userId);
        if (!p) return null;
        return {
          ...structuredClone(p),
          toObject() {
            return structuredClone(p);
          },
          async save() {
            const { save, toObject, ...plain } = this;
            profiles.set(this.userId, structuredClone(plain));
          },
        };
      }
      if (query.rollNumber instanceof RegExp) {
        for (const p of profiles.values()) {
          if (p.rollNumber && query.rollNumber.test(p.rollNumber)) return structuredClone(p);
        }
        return null;
      }
      return null;
    },
    async create(data) {
      profiles.set(data.userId, structuredClone(data));
      return structuredClone(data);
    },
    async findOneAndUpdate(query, update) {
      const next = structuredClone(update.$set);
      profiles.set(query.userId, next);
      return structuredClone(next);
    },
    find() {
      return {
        async sort() {
          return [...profiles.values()]
            .map(p => structuredClone(p))
            .sort((a, b) => (b.skillScore || 0) - (a.skillScore || 0));
        },
      };
    },
  };

  return { UserModel, RefreshTokenModel, ProfileModel };
}

function buildTestApp() {
  const { UserModel, RefreshTokenModel, ProfileModel } = createInMemoryStore();
  const jwtService = createJwtService('a-very-strong-test-jwt-secret-key-at-least-32-chars');
  const authService = createAuthService({ UserModel, RefreshTokenModel, jwtService });
  const fakeFetcher = {
    async fetch(platform, handle) {
      if (platform === 'leetcode' && handle === 'alice_lc') {
        return {
          stats: {
            platform, handle, connected: true, status: 'SYNCED', errorMessage: null,
            totalSolved: 200, easySolved: 100, mediumSolved: 80, hardSolved: 20,
            currentRating: 1800, maxRating: 1850, rankLabel: '#12000', contestsAttended: 10,
            currentStreak: 14, maxStreak: 30, activeDays: 60, repos: 0, stars: 0, followers: 0,
            recentCommits: 0, contributions: 0, lastSyncedAt: new Date(),
          },
          contests: [
            { platform: 'leetcode', contestId: 'weekly-400', contestName: 'Weekly Contest 400', contestDate: new Date('2026-10-01'), rank: 1200, rating: 1800, ratingChange: 25, problemsSolved: 3 },
          ],
        };
      }
      if (platform === 'leetcode' && handle === 'bob_lc') {
        return {
          stats: {
            platform, handle, connected: true, status: 'SYNCED', errorMessage: null,
            totalSolved: 90, easySolved: 50, mediumSolved: 35, hardSolved: 5,
            currentRating: 1550, maxRating: 1560, rankLabel: '#45000', contestsAttended: 4,
            currentStreak: 3, maxStreak: 7, activeDays: 20, repos: 0, stars: 0, followers: 0,
            recentCommits: 0, contributions: 0, lastSyncedAt: new Date(),
          },
          contests: [
            { platform: 'leetcode', contestId: 'weekly-400', contestName: 'Weekly Contest 400', contestDate: new Date('2026-10-01'), rank: 3500, rating: 1550, ratingChange: -10, problemsSolved: 2 },
          ],
        };
      }
      if (platform === 'github') {
        const isAlice = handle === 'alice_gh';
        return {
          stats: {
            platform, handle, connected: true, status: 'SYNCED', errorMessage: null,
            totalSolved: 0, easySolved: 0, mediumSolved: 0, hardSolved: 0,
            currentRating: 0, maxRating: 0, rankLabel: isAlice ? '12 repos' : '4 repos', contestsAttended: 0,
            currentStreak: isAlice ? 5 : 1, maxStreak: isAlice ? 10 : 3, activeDays: isAlice ? 25 : 8,
            repos: isAlice ? 12 : 4, stars: isAlice ? 15 : 2, followers: isAlice ? 20 : 3,
            recentCommits: isAlice ? 45 : 10, contributions: isAlice ? 100 : 25, lastSyncedAt: new Date(),
          },
          contests: [],
        };
      }
      return {
        stats: { platform, handle, connected: true, status: 'ERROR', errorMessage: 'Not mocked' },
        contests: [],
      };
    },
  };
  const studentService = createStudentService({ ProfileModel, fetcher: fakeFetcher });
  const app = createApp({
    authService,
    studentService,
    jwtService,
    UserModel,
    RefreshTokenModel,
    allowPublicRegistration: true,
    dbHealthFn: () => 'UP',
  });
  return { app, authService };
}

test('health endpoint reports UP', async () => {
  const { app } = buildTestApp();
  const res = await request(app).get('/api/v1/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.database, 'UP');
});

test('CSRF guard rejects mutations without X-SkillBoard-Request header', async () => {
  const { app } = buildTestApp();
  const res = await request(app).post('/api/v1/auth/register').send({});
  assert.equal(res.status, 403);
});

test('public registration is disabled by default', async () => {
  const { UserModel, RefreshTokenModel } = createInMemoryStore();
  const jwtService = createJwtService('a-very-strong-test-jwt-secret-key-at-least-32-chars');
  const authService = createAuthService({ UserModel, RefreshTokenModel, jwtService });
  const app = createApp({ authService, jwtService, UserModel, RefreshTokenModel, dbHealthFn: () => 'UP' });
  const res = await request(app)
    .post('/api/v1/auth/register')
    .set('X-SkillBoard-Request', '1')
    .send({ fullName: 'Outsider', email: 'outsider@example.com', password: 'StrongPassword#123' });
  assert.equal(res.status, 403);
  assert.match(res.body.message, /disabled/i);
});

test('full JWT auth, role guard, and 4-tab student module workflow', async () => {
  const { app } = buildTestApp();

  // Register Alice & Bob
  const regA = await request(app)
    .post('/api/v1/auth/register')
    .set('X-SkillBoard-Request', '1')
    .send({ fullName: 'Alice Sharma', email: 'alice@college.edu', password: 'StrongPassword#123' });
  assert.equal(regA.status, 201);
  assert.equal(regA.body.role, 'STUDENT');

  const regB = await request(app)
    .post('/api/v1/auth/register')
    .set('X-SkillBoard-Request', '1')
    .send({ fullName: 'Bob Verma', email: 'bob@college.edu', password: 'StrongPassword#123' });
  assert.equal(regB.status, 201);

  // Login Alice
  const loginA = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ email: 'alice@college.edu', password: 'StrongPassword#123' });
  assert.equal(loginA.status, 200);
  const tokenA = loginA.body.accessToken;
  const cookieA = loginA.headers['set-cookie'];
  assert.ok(tokenA);
  assert.ok(cookieA?.some(c => c.startsWith('skillboard_refresh=')));

  // Role isolation: student cannot access HOD or Admin dashboards
  const hodRes = await request(app).get('/api/v1/hod/dashboard').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(hodRes.status, 403);
  const adminRes = await request(app).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(adminRes.status, 403);

  // Login Bob
  const loginB = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ email: 'bob@college.edu', password: 'StrongPassword#123' });
  const tokenB = loginB.body.accessToken;

  // Update profiles
  const updA = await request(app)
    .put('/api/v1/student/profile')
    .set('Authorization', `Bearer ${tokenA}`)
    .set('X-SkillBoard-Request', '1')
    .send({ rollNumber: '22cs101', branch: 'cse', section: 'a', year: 3, leetcodeHandle: 'alice_lc', githubHandle: 'alice_gh' });
  assert.equal(updA.status, 200);
  assert.equal(updA.body.profile.rollNumber, '22CS101');

  // Duplicate roll number rejected
  const dupRoll = await request(app)
    .put('/api/v1/student/profile')
    .set('Authorization', `Bearer ${tokenB}`)
    .set('X-SkillBoard-Request', '1')
    .send({ rollNumber: '22CS101', branch: 'CSE', section: 'B', year: 3 });
  assert.equal(dupRoll.status, 409);

  const updB = await request(app)
    .put('/api/v1/student/profile')
    .set('Authorization', `Bearer ${tokenB}`)
    .set('X-SkillBoard-Request', '1')
    .send({ rollNumber: '22CS102', branch: 'CSE', section: 'B', year: 3, leetcodeHandle: 'bob_lc', githubHandle: 'bob_gh' });
  assert.equal(updB.status, 200);

  // Sync both profiles
  const syncA = await request(app)
    .post('/api/v1/student/profile/sync')
    .set('Authorization', `Bearer ${tokenA}`)
    .set('X-SkillBoard-Request', '1');
  assert.equal(syncA.status, 200);
  assert.equal(syncA.body.profile.totalProblemsSolved, 200);

  // Cooldown enforced on immediate re-sync
  const syncCooldown = await request(app)
    .post('/api/v1/student/profile/sync')
    .set('Authorization', `Bearer ${tokenA}`)
    .set('X-SkillBoard-Request', '1');
  assert.equal(syncCooldown.status, 429);

  const syncB = await request(app)
    .post('/api/v1/student/profile/sync')
    .set('Authorization', `Bearer ${tokenB}`)
    .set('X-SkillBoard-Request', '1');
  assert.equal(syncB.status, 200);

  // Leaderboard scopes: college & section
  const lbCollege = await request(app).get('/api/v1/student/leaderboard?scope=college').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(lbCollege.status, 200);
  assert.equal(lbCollege.body.totalStudents, 2);
  assert.equal(lbCollege.body.myRank, 1);

  const lbSection = await request(app).get('/api/v1/student/leaderboard?scope=section').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(lbSection.status, 200);
  assert.equal(lbSection.body.totalStudents, 1);

  // Contests history & shared contest leaderboard
  const contests = await request(app)
    .get('/api/v1/student/contests?platform=leetcode&contestKey=leetcode::weekly-400')
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(contests.status, 200);
  assert.equal(contests.body.contestCountsByPlatform.leetcode, 10);
  assert.equal(contests.body.contestLeaderboard.length, 2);
  assert.equal(contests.body.contestLeaderboard[0].fullName, 'Alice Sharma');

  // Peers & Head-to-Head
  const peers = await request(app).get('/api/v1/student/peers?q=bob').set('Authorization', `Bearer ${tokenA}`);
  assert.equal(peers.status, 200);
  assert.equal(peers.body.peers.length, 1);

  const h2h = await request(app)
    .get(`/api/v1/student/head-to-head?opponentId=${encodeURIComponent(regB.body.id)}`)
    .set('Authorization', `Bearer ${tokenA}`);
  assert.equal(h2h.status, 200);
  assert.equal(h2h.body.overallWinner, 'ME');
  assert.equal(h2h.body.platformComparison.length, 6);
  assert.equal(h2h.body.contestComparison.sharedContests.length, 1);
  assert.equal(h2h.body.githubComparison.length, 8);

  // Refresh token rotation works
  const refresh = await request(app)
    .post('/api/v1/auth/refresh')
    .set('X-SkillBoard-Request', '1')
    .set('Cookie', cookieA);
  assert.equal(refresh.status, 200);
  assert.ok(refresh.body.accessToken);
});

test('validates platform handle formats strictly', () => {
  assert.equal(isValidHandle('valid_user-1.0'), true);
  assert.equal(isValidHandle('../etc/passwd'), false);
  assert.equal(isValidHandle('bad handle'), false);
});

test('leaderboard ranks ties fairly (1, 1, 3) and marks unlinked students unranked', async () => {
  const { UserModel, RefreshTokenModel, ProfileModel } = createInMemoryStore();
  const jwtService = createJwtService('a-very-strong-test-jwt-secret-key-at-least-32-chars');
  const authService = createAuthService({ UserModel, RefreshTokenModel, jwtService });
  const sameStats = handle => ({
    stats: {
      platform: 'leetcode', handle, connected: true, status: 'SYNCED', errorMessage: null,
      totalSolved: 100, easySolved: 50, mediumSolved: 40, hardSolved: 10,
      currentRating: 1600, maxRating: 1620, rankLabel: '#30000', contestsAttended: 5,
      currentStreak: 7, maxStreak: 14, activeDays: 40, repos: 0, stars: 0, followers: 0,
      recentCommits: 0, contributions: 0, lastSyncedAt: new Date(),
    },
    contests: [],
  });
  const fetcher = {
    async fetch(platform, handle) {
      if (platform === 'leetcode' && (handle === 'tie_a' || handle === 'tie_b')) return sameStats(handle);
      if (platform === 'leetcode' && handle === 'lower_c') {
        return {
          stats: { ...sameStats(handle).stats, totalSolved: 20, easySolved: 20, mediumSolved: 0, hardSolved: 0, currentRating: 1400, contestsAttended: 2 },
          contests: [],
        };
      }
      return { stats: { platform, handle, connected: true, status: 'ERROR', errorMessage: 'unmocked' }, contests: [] };
    },
  };
  const studentService = createStudentService({ ProfileModel, fetcher });
  const app = createApp({
    authService,
    studentService,
    jwtService,
    UserModel,
    RefreshTokenModel,
    allowPublicRegistration: true,
    dbHealthFn: () => 'UP',
  });

  async function signupAndLogin(fullName, email) {
    await request(app).post('/api/v1/auth/register').set('X-SkillBoard-Request', '1').send({ fullName, email, password: 'StrongPassword#123' });
    const res = await request(app).post('/api/v1/auth/login').set('X-SkillBoard-Request', '1').send({ email, password: 'StrongPassword#123' });
    return res.body.accessToken;
  }

  const tokA = await signupAndLogin('Asha Tied', 'asha@college.edu');
  const tokB = await signupAndLogin('Bala Tied', 'bala@college.edu');
  const tokC = await signupAndLogin('Charan Lower', 'charan@college.edu');
  const tokU = await signupAndLogin('Unlinked Student', 'unlinked@college.edu');

  await request(app).put('/api/v1/student/profile').set('Authorization', `Bearer ${tokA}`).set('X-SkillBoard-Request', '1')
    .send({ rollNumber: 'Y24CM001', branch: 'CSM', section: 'A', year: 3, leetcodeHandle: 'tie_a' });
  await request(app).put('/api/v1/student/profile').set('Authorization', `Bearer ${tokB}`).set('X-SkillBoard-Request', '1')
    .send({ rollNumber: 'Y24CM002', branch: 'CSM', section: 'A', year: 3, leetcodeHandle: 'tie_b' });
  await request(app).put('/api/v1/student/profile').set('Authorization', `Bearer ${tokC}`).set('X-SkillBoard-Request', '1')
    .send({ rollNumber: 'Y24CM003', branch: 'CSM', section: 'A', year: 3, leetcodeHandle: 'lower_c' });
  await request(app).put('/api/v1/student/profile').set('Authorization', `Bearer ${tokU}`).set('X-SkillBoard-Request', '1')
    .send({ rollNumber: 'Y24CM004', branch: 'CSM', section: 'A', year: 3 });

  await request(app).post('/api/v1/student/profile/sync').set('Authorization', `Bearer ${tokA}`).set('X-SkillBoard-Request', '1');
  await request(app).post('/api/v1/student/profile/sync').set('Authorization', `Bearer ${tokB}`).set('X-SkillBoard-Request', '1');
  await request(app).post('/api/v1/student/profile/sync').set('Authorization', `Bearer ${tokC}`).set('X-SkillBoard-Request', '1');

  const lb = await request(app).get('/api/v1/student/leaderboard?scope=college').set('Authorization', `Bearer ${tokU}`);
  assert.equal(lb.status, 200);
  assert.equal(lb.body.totalStudents, 4);
  assert.equal(lb.body.rankedStudents, 3);
  assert.equal(lb.body.unrankedStudents, 1);
  assert.equal(lb.body.myRank, null);

  const [e1, e2, e3, e4] = lb.body.entries;
  assert.equal(e1.rank, 1);
  assert.equal(e1.isTied, true);
  assert.equal(e1.isRanked, true);
  assert.equal(e2.rank, 1);
  assert.equal(e2.isTied, true);
  assert.equal(e2.isRanked, true);
  assert.equal(e1.student.skillScore, e2.student.skillScore);
  assert.equal(e3.rank, 3);
  assert.equal(e3.isTied, false);
  assert.equal(e3.isRanked, true);
  assert.equal(e4.rank, null);
  assert.equal(e4.isRanked, false);
  assert.equal(e4.student.connectedCount, 0);
  assert.equal(e4.student.hasLinkedData, false);

  // Contest overall leaderboard also uses fair ties & unranked
  const clb = await request(app).get('/api/v1/student/contests?platform=all').set('Authorization', `Bearer ${tokU}`);
  assert.equal(clb.status, 200);
  assert.equal(clb.body.contestLeaderboard[0].position, 1);
  assert.equal(clb.body.contestLeaderboard[0].isTied, true);
  assert.equal(clb.body.contestLeaderboard[1].position, 1);
  assert.equal(clb.body.contestLeaderboard[2].position, 3);
  assert.equal(clb.body.contestLeaderboard[3].position, null);
  assert.equal(clb.body.contestLeaderboard[3].isRanked, false);
});

test('HOD and Admin student stats list, detail endpoints, branch isolation, and static routes work', async () => {
  const { UserModel, RefreshTokenModel, ProfileModel: baseProfiles } = createInMemoryStore();
  const backingProfiles = [
    {
      userId: 'u-csm-1',
      rollNumber: 'Y24CM001',
      fullName: 'CSM Top Coder',
      email: 'csm1@rvrjc.edu',
      branch: 'CSM',
      section: 'A',
      year: 2,
      leetcodeHandle: 'csm1_lc',
      githubHandle: 'csm1_gh',
      skillScore: 1450.5,
      totalProblemsSolved: 320,
      totalContestsAttended: 14,
      consistencyStreak: 9,
      platformStats: {
        leetcode: { currentRating: 1620 },
        codechef: { currentRating: 0 },
        codeforces: { currentRating: 0 },
        github: { contributions: 210, repos: 8, stars: 4 },
      },
      contests: [],
      lastSyncedAt: new Date(),
    },
    {
      userId: 'u-it-1',
      rollNumber: '24B11IT094',
      fullName: 'IT Top Coder',
      email: 'it94@rvrjc.edu',
      branch: 'IT',
      section: 'A',
      year: 3,
      leetcodeHandle: 'it94_lc',
      codechefHandle: 'it94_cc',
      codeforcesHandle: 'it94_cf',
      githubHandle: 'it94_gh',
      skillScore: 3212.7,
      totalProblemsSolved: 1090,
      totalContestsAttended: 68,
      consistencyStreak: 15,
      platformStats: {
        leetcode: { currentRating: 1327 },
        codechef: { currentRating: 1295 },
        codeforces: { currentRating: 582 },
        github: { contributions: 180, repos: 5, stars: 0 },
      },
      contests: [],
      lastSyncedAt: new Date(),
    },
  ];
  const ProfileModel = {
    ...baseProfiles,
    async findOne(query) {
      if (query.userId) {
        const hit = backingProfiles.find(p => p.userId === query.userId);
        return hit ? structuredClone(hit) : null;
      }
      return null;
    },
    find(query = {}) {
      const matched = backingProfiles.filter(p => {
        if (query.branch instanceof RegExp) return query.branch.test(p.branch || '');
        return true;
      });
      return {
        async sort(spec = {}) {
          const out = matched.map(p => structuredClone(p));
          if (spec.skillScore === -1) {
            out.sort((a, b) => (b.skillScore || 0) - (a.skillScore || 0) || String(a.rollNumber).localeCompare(String(b.rollNumber)));
          } else if (spec.rollNumber === 1) {
            out.sort((a, b) => String(a.rollNumber).localeCompare(String(b.rollNumber)));
          }
          return out;
        },
      };
    },
  };

  const jwtService = createJwtService('a-very-strong-test-jwt-secret-key-at-least-32-chars');
  const authService = createAuthService({ UserModel, RefreshTokenModel, jwtService });
  const adminStudentService = createAdminStudentService({ UserModel, ProfileModel, RefreshTokenModel, SettingModel: {} });
  const app = createApp({ authService, adminStudentService, jwtService, UserModel, RefreshTokenModel, ProfileModel, dbHealthFn: () => 'UP' });

  const adminUser = await UserModel.create({ email: 'admin@rvrjc.edu', fullName: 'Admin', role: 'ADMIN', status: 'ACTIVE', credentialVersion: 'v1' });
  const hodUser = await UserModel.create({ email: 'hod.csm@rvrjc.edu', fullName: 'HOD CSM', role: 'HOD', branch: 'CSM', status: 'ACTIVE', credentialVersion: 'v1' });

  const makeToken = async user => {
    const sid = crypto.randomUUID();
    await RefreshTokenModel.create({ _id: sid, userId: String(user._id), credentialVersion: 'v1', tokenHash: 'h', expiresAt: new Date(Date.now() + 60_000) });
    return jwtService.issueAccessToken(user, sid);
  };
  const adminToken = await makeToken(adminUser);
  const hodToken = await makeToken(hodUser);

  // Admin list returns coding stats sorted by skillScore desc
  const adminList = await request(app).get('/api/v1/admin/students').set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.students.length, 2);
  assert.equal(adminList.body.students[0].rollNumber, '24B11IT094');
  assert.equal(adminList.body.students[0].totalProblemsSolved, 1090);
  assert.equal(adminList.body.students[0].totalContestsAttended, 68);
  assert.equal(adminList.body.students[0].consistencyStreak, 15);
  assert.equal(adminList.body.students[0].leetcodeRating, 1327);
  assert.equal(adminList.body.students[0].codechefRating, 1295);
  assert.equal(adminList.body.students[0].codeforcesRating, 582);
  assert.equal(adminList.body.students[0].githubContributions, 180);

  // Admin detail works for any branch
  const adminDetail = await request(app).get('/api/v1/admin/students/u-it-1').set('Authorization', `Bearer ${adminToken}`);
  assert.equal(adminDetail.status, 200);
  assert.equal(adminDetail.body.student.email, 'it94@rvrjc.edu');

  // Admin template route is not shadowed by :userId
  const tpl = await request(app).get('/api/v1/admin/students/template').set('Authorization', `Bearer ${adminToken}`);
  assert.equal(tpl.status, 200);
  assert.match(tpl.headers['content-type'], /spreadsheetml/);

  // HOD detail works for own branch and blocks other branches with 403
  const hodOwn = await request(app).get('/api/v1/hod/students/u-csm-1').set('Authorization', `Bearer ${hodToken}`);
  assert.equal(hodOwn.status, 200);
  assert.equal(hodOwn.body.student.rollNumber, 'Y24CM001');

  const hodOther = await request(app).get('/api/v1/hod/students/u-it-1').set('Authorization', `Bearer ${hodToken}`);
  assert.equal(hodOther.status, 403);

  // HOD export route is not shadowed by :userId
  const exp = await request(app).get('/api/v1/hod/students/export').set('Authorization', `Bearer ${hodToken}`);
  assert.equal(exp.status, 200);
  assert.match(exp.headers['content-type'], /text\/csv/);
  assert.ok(exp.text.includes('Y24CM001'));
  assert.ok(!exp.text.includes('24B11IT094'));
});

test('login enforces strict role tab separation without leaking roles on wrong password', async () => {
  const { UserModel, RefreshTokenModel } = createInMemoryStore();
  const jwtService = createJwtService('a-very-strong-test-jwt-secret-key-at-least-32-chars');
  const authService = createAuthService({ UserModel, RefreshTokenModel, jwtService });
  const app = createApp({ authService, jwtService, UserModel, RefreshTokenModel, allowPublicRegistration: true, dbHealthFn: () => 'UP' });

  await authService.registerStudent({ fullName: 'Student One', email: 's1@rvrjc.edu', password: 'Password@123' });
  await authService.createHod({ fullName: 'HOD CSM', email: 'hod@rvrjc.edu', branch: 'CSM', password: 'Password@123' });
  await authService.bootstrapAdmin('admin@rvrjc.edu', 'Password@123');

  // Wrong role tab with valid password is rejected (403) and issues no cookie
  const adminOnStudent = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'admin@rvrjc.edu', password: 'Password@123', role: 'STUDENT' });
  assert.equal(adminOnStudent.status, 403);
  assert.match(adminOnStudent.body.message, /Admin tab/i);
  assert.equal(adminOnStudent.headers['set-cookie'], undefined);

  const hodOnStudent = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'hod@rvrjc.edu', password: 'Password@123', role: 'STUDENT' });
  assert.equal(hodOnStudent.status, 403);
  assert.match(hodOnStudent.body.message, /HOD tab/i);

  const studentOnAdmin = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 's1@rvrjc.edu', password: 'Password@123', role: 'ADMIN' });
  assert.equal(studentOnAdmin.status, 403);
  assert.match(studentOnAdmin.body.message, /Student tab/i);

  // Wrong password on wrong tab still returns 401 (no role enumeration)
  const wrongPw = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'admin@rvrjc.edu', password: 'WrongPassword!', role: 'STUDENT' });
  assert.equal(wrongPw.status, 401);

  // Matching role tab succeeds
  const adminOk = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'admin@rvrjc.edu', password: 'Password@123', role: 'ADMIN' });
  assert.equal(adminOk.status, 200);
  assert.equal(adminOk.body.user.role, 'ADMIN');

  // FACULTY & DEPUTY_HOD accounts can sign in on the HOD tab and access branch-scoped /hod endpoints only
  const hodAccount = await UserModel.findOne({ email: 'hod@rvrjc.edu' });
  const facUser = await UserModel.create({
    fullName: 'CSM Faculty',
    email: 'faculty@rvrjc.edu',
    branch: 'CSM',
    passwordHash: hodAccount.passwordHash,
    role: 'FACULTY',
    status: 'ACTIVE',
    credentialVersion: 'v-fac',
  });
  assert.ok(facUser._id);

  const facOnStudent = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'faculty@rvrjc.edu', password: 'Password@123', role: 'STUDENT' });
  assert.equal(facOnStudent.status, 403);
  assert.match(facOnStudent.body.message, /HOD tab/i);

  const facOnHod = await request(app)
    .post('/api/v1/auth/login')
    .set('X-SkillBoard-Request', '1')
    .send({ identifier: 'faculty@rvrjc.edu', password: 'Password@123', role: 'HOD' });
  assert.equal(facOnHod.status, 200);
  assert.equal(facOnHod.body.user.role, 'FACULTY');

  const facDash = await request(app)
    .get('/api/v1/hod/dashboard')
    .set('Authorization', `Bearer ${facOnHod.body.accessToken}`);
  assert.equal(facDash.status, 200);
  assert.equal(facDash.body.branch, 'CSM');

  const facAdminBlocked = await request(app)
    .get('/api/v1/admin/dashboard')
    .set('Authorization', `Bearer ${facOnHod.body.accessToken}`);
  assert.equal(facAdminBlocked.status, 403);
});

test('errorHandler maps MulterError LIMIT_FILE_SIZE to HTTP 413', async () => {
  const { errorHandler } = await import('../src/middleware/auth.js');
  let statusCode = 0;
  let payload = null;
  const res = {
    status(code) { statusCode = code; return this; },
    json(body) { payload = body; return this; },
  };
  const multerErr = Object.assign(new Error('File too large'), { name: 'MulterError', code: 'LIMIT_FILE_SIZE' });
  errorHandler(multerErr, {}, res, () => {});
  assert.equal(statusCode, 413);
  assert.match(payload?.message || '', /too large/i);
});
