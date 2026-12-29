import assert from 'node:assert/strict';
import test from 'node:test';
import { createShowcaseService, validateAchievementBody, validateCertificatePdf, validateProjectBody } from '../src/services/showcaseService.js';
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
