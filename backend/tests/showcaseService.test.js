import assert from 'node:assert/strict';
import test from 'node:test';
import { createShowcaseService, validateAchievementBody, validateProjectBody } from '../src/services/showcaseService.js';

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

test('validateAchievementBody enforces valid categories and date format', () => {
  const ok = validateAchievementBody({
    title: 'SIH 2026 Winner',
    category: 'hackathon_win',
    organizer: 'RVR & JC',
    position: '1st Place',
    achievedOn: '2026-11-15',
    proofUrl: 'https://example.com/cert.pdf',
  });
  assert.equal(ok.category, 'HACKATHON_WIN');
  assert.equal(ok.achievedOn, '2026-11-15');

  assert.throws(
    () => validateAchievementBody({ title: 'Event Name', category: 'INVALID_TYPE' }),
    /category/i
  );
  assert.throws(
    () => validateAchievementBody({ title: 'Event Name', category: 'PARTICIPATION', achievedOn: '15-11-2026' }),
    /YYYY-MM-DD/i
  );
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
