import assert from 'node:assert/strict';
import test from 'node:test';
import { createShowcaseService, validateAchievementBody, validateCertificatePdf, validateProjectBody } from '../src/services/showcaseService.js';
import { parseCodeChefCertificates, parseHackerRankCertificates } from '../src/services/platformFetcherService.js';
import { recalculateSkillScore } from '../src/services/skillScoreCalculator.js';

test('validateProjectBody enforces safe URLs and normalizes tech stack', () => {
  const valid = validateProjectBody({
    title: 'SkillBoard Portal',
    summary: 'Full-stack coding analytics and placement shortlist hub.',
    techStack: 'React, Node.js, react, PostgreSQL',
    repoUrl: 'https://github.com/example/skillboard',
    liveUrl: 'https://skillboard.vercel.app',
    teamSize: 3,
  });
  assert.deepEqual(valid.techStack, ['React', 'Node.js', 'PostgreSQL']);
  assert.equal(valid.teamSize, 3);

  assert.throws(
    () => validateProjectBody({
      title: 'Missing URLs',
      summary: 'A project missing repository and demo URLs.',
    }),
    /required/i
  );

  assert.throws(
    () => validateProjectBody({
      title: 'Bad URL',
      summary: 'A project trying to store javascript link.',
      repoUrl: 'javascript:alert(1)',
    }),
    /https:\/\//i
  );
});

test('validateAchievementBody enforces mandatory fields, Merit/Participation, and PDF upload', () => {
  const ok = validateAchievementBody({
    title: 'SIH 2026 Winner',
    category: 'hackathon_win',
    organizer: 'RVR & JC',
    position: 'merit',
    achievedOn: '2026-11-15',
    description: 'Won smart campus innovation track.',
  });
  assert.equal(ok.category, 'HACKATHON_WIN');
  assert.equal(ok.position, 'Merit');
  assert.equal(ok.achievedOn, '2026-11-15');

  const defaulted = validateAchievementBody({
    title: 'Event Name',
    organizer: 'RVR & JC',
    position: 'Merit',
    achievedOn: '2026-11-15',
    description: 'Valid description.',
  });
  assert.equal(defaulted.category, 'AWARD');

  const cert = validateAchievementBody({
    title: 'AWS Cloud Practitioner',
    category: 'CERTIFICATION',
    organizer: 'Amazon Web Services',
    achievedOn: '2026-10-20',
    description: 'Completed foundational AWS cloud certification.',
  });
  assert.equal(cert.category, 'CERTIFICATION');
  assert.equal(cert.position, 'Certification');
  assert.throws(
    () => validateAchievementBody({
      title: 'Event Name',
      category: 'PARTICIPATION',
      organizer: 'RVR & JC',
      position: 'Winner',
      achievedOn: '2026-11-15',
      description: 'Valid description.',
    }),
    /Merit or Participation/i
  );
  assert.throws(
    () => validateAchievementBody({
      title: 'Event Name',
      category: 'PARTICIPATION',
      organizer: 'RVR & JC',
      position: 'Participation',
      achievedOn: '15-11-2026',
      description: 'Valid description.',
    }),
    /YYYY-MM-DD/i
  );

  // PDF validation
  assert.throws(() => validateCertificatePdf(null, { required: true }), /Upload your certificate PDF/i);
  assert.throws(
    () => validateCertificatePdf({ buffer: Buffer.from('not a pdf'), originalname: 'fake.pdf' }, { required: true }),
    /Only valid PDF/i
  );
  const validPdf = validateCertificatePdf(
    { buffer: Buffer.from('%PDF-1.4\n%test'), originalname: 'my cert (1).pdf' },
    { required: true }
  );
  assert.equal(validPdf.filename, 'my_cert__1_.pdf');
});

test('showcaseService scopes updates/deletes by owner and filters HOD branch', async () => {
  const calls = [];
  const fakePool = {
    async query(sql, params = []) {
      calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
      if (/delete from public\.student_projects/i.test(sql)) return { rowCount: 1, rows: [] };
      return { rows: [], rowCount: 0 };
    },
  };
  const svc = createShowcaseService(fakePool);
  await svc.deleteProject('user-1', 'proj-1');
  assert.match(calls[0].sql, /where id = \$1 and user_id = \$2/i);
  assert.deepEqual(calls[0].params, ['proj-1', 'user-1']);

  await svc.listShowcase({ branch: 'csm', section: 'a', category: 'HACKATHON_WIN' });
  assert.match(calls[1].sql, /upper\(sp\.branch\) = \$1/i);
  assert.equal(calls[1].params[0], 'CSM');
  assert.match(calls[2].sql, /ac\.category = \$3/i);
  assert.equal(calls[2].params[2], 'HACKATHON_WIN');
});

test('recalculateSkillScore scores achievements and projects with caps and preserves across platform syncs', () => {
  const profile = { platformStats: {}, scoreBreakdown: {} };
  recalculateSkillScore(profile, { meritCount: 2, certificationCount: 2, participationCount: 3, projectsCount: 2 });
  assert.equal(profile.scoreBreakdown.achievements, 220); // 2*50 + 2*30 + 3*20
  assert.equal(profile.scoreBreakdown.projects, 80); // 2*40
  assert.equal(profile.skillScore, 300);

  // Preserves achievement/project points when platform sync calls recalculateSkillScore without counts
  recalculateSkillScore(profile);
  assert.equal(profile.scoreBreakdown.achievements, 220);
  assert.equal(profile.scoreBreakdown.projects, 80);
  assert.equal(profile.skillScore, 300);

  // Caps prevent score spam
  recalculateSkillScore(profile, { meritCount: 20, participationCount: 20, projectsCount: 20 });
  assert.equal(profile.scoreBreakdown.achievements, 500);
  assert.equal(profile.scoreBreakdown.projects, 400);
  assert.equal(profile.skillScore, 900);
});

test('parseHackerRankCertificates and parseCodeChefCertificates extract only completed verified certs', () => {
  const hrCerts = parseHackerRankCertificates({
    data: [
      {
        id: '1ada3aaf8a85',
        attributes: {
          status: 'test_passed',
          certificates: ['Python (Basic)'],
          certificate: { label: 'Python', level: 'Basic', description: 'Python basics.' },
          alloted_at: '2020-09-10T17:08:58.000Z',
        },
      },
      {
        id: 'pending123',
        attributes: { status: 'test_failed', certificates: ['Java (Basic)'] },
      },
    ],
  });
  assert.equal(hrCerts.length, 1);
  assert.equal(hrCerts[0].externalKey, 'hackerrank:1ada3aaf8a85');
  assert.equal(hrCerts[0].title, 'Python (Basic)');
  assert.equal(hrCerts[0].organizer, 'HackerRank');
  assert.equal(hrCerts[0].position, 'Certification');
  assert.equal(hrCerts[0].achievedOn, '2020-09-10');
  assert.equal(hrCerts[0].proofUrl, 'https://www.hackerrank.com/certificates/1ada3aaf8a85');

  const ccHtml = `
    <a href=/learn/course/java><div class='learning__card'><p class='card__title'>Learn Java</p><div class='fill' style='width: 100%'></div><span class='tooltiptext'>100%</span></div></a>
    <a href=/learn/course/cpp><div class='learning__card'><p class='card__title'>Learn C++</p><div class='fill' style='width: 40%'></div><span class='tooltiptext'>40%</span></div></a>
    <a href="https://www.codechef.com/certificates/public12345">DSA Certificate</a>
    <a href="https://www.codechef.com/certificates/verify">Verify</a>
  `;
  const ccCerts = parseCodeChefCertificates(ccHtml);
  assert.equal(ccCerts.length, 2);
  assert.equal(ccCerts[0].externalKey, 'codechef:learn-course-java');
  assert.equal(ccCerts[0].title, 'Learn Java');
  assert.equal(ccCerts[0].proofUrl, 'https://www.codechef.com/learn/course/java');
  assert.equal(ccCerts[1].externalKey, 'codechef:cert:public12345');
  assert.equal(ccCerts[1].title, 'DSA Certificate');
});

test('syncPlatformCertificates deduplicates by external_key and recalculates score once', async () => {
  const seenKeys = new Set();
  let recalculated = 0;
  const fakePool = {
    async query(sql, params = []) {
      if (/insert into public\.student_achievements/i.test(sql)) {
        const key = `${params[1]}:${params[7]}`;
        if (seenKeys.has(key)) return { rowCount: 0, rows: [] };
        seenKeys.add(key);
        return { rowCount: 1, rows: [] };
      }
      if (/from public\.student_achievements/i.test(sql)) {
        return { rows: [{ merit_count: 0, participation_count: 0, certification_count: seenKeys.size }] };
      }
      return { rows: [{ projects_count: 0 }] };
    },
  };
  const fakeProfile = {
    userId: 'u-1',
    platformStats: {},
    scoreBreakdown: {},
    async save() { recalculated += 1; },
  };
  const svc = createShowcaseService(fakePool, {
    ProfileModel: { async findOne() { return fakeProfile; } },
  });
  const batch = [
    { externalKey: 'hackerrank:abc', title: 'SQL (Basic)', organizer: 'HackerRank', proofUrl: 'https://www.hackerrank.com/certificates/abc' },
    { externalKey: 'hackerrank:abc', title: 'SQL (Basic)', organizer: 'HackerRank', proofUrl: 'https://www.hackerrank.com/certificates/abc' },
  ];
  const first = await svc.syncPlatformCertificates('u-1', batch);
  assert.equal(first.insertedCount, 1);
  assert.equal(recalculated, 1);
  assert.equal(fakeProfile.scoreBreakdown.achievements, 30);

  const second = await svc.syncPlatformCertificates('u-1', batch);
  assert.equal(second.insertedCount, 0);
  assert.equal(recalculated, 1);
});
