import assert from 'node:assert/strict';
import test from 'node:test';
import { createPostgresModels } from '../src/models/postgresModels.js';

function createFakePool() {
  const calls = [];
  const nextRows = [];
  const nextError = [];

  return {
    calls,
    queueRows(rows, rowCount = rows.length) {
      nextRows.push({ rows, rowCount });
    },
    queueError(err) {
      nextError.push(err);
    },
    async query(sql, params = []) {
      calls.push({ sql: sql.replace(/\s+/g, ' ').trim(), params });
      if (nextError.length) throw nextError.shift();
      return nextRows.length ? nextRows.shift() : { rows: [], rowCount: 0 };
    },
  };
}

test('UserModel creates, maps unique errors (23505 -> 11000), and queries case-insensitively', async () => {
  const pool = createFakePool();
  const { UserModel } = createPostgresModels(pool);

  pool.queueRows([{
    id: 'u-1',
    email: 'admin@rvrjc.edu',
    roll_number: '24b11it094',
    branch: 'IT',
    full_name: 'Admin User',
    password_hash: 'hash',
    credential_version: 'cv1',
    role: 'ADMIN',
    status: 'ACTIVE',
    created_at: new Date().toISOString(),
  }]);

  const created = await UserModel.create({
    _id: 'u-1',
    email: 'Admin@RVRJC.edu',
    rollNumber: '24b11it094',
    branch: 'it',
    fullName: 'Admin User',
    passwordHash: 'hash',
    credentialVersion: 'cv1',
    role: 'ADMIN',
    status: 'ACTIVE',
  });
  assert.equal(created._id, 'u-1');
  assert.equal(created.toSafeJSON().id, 'u-1');
  assert.equal(pool.calls[0].params[1], 'admin@rvrjc.edu');
  assert.equal(pool.calls[0].params[2], '24B11IT094');
  assert.equal(pool.calls[0].params[3], 'IT');

  const dup = new Error('duplicate key');
  dup.code = '23505';
  pool.queueError(dup);
  await assert.rejects(
    () => UserModel.create({ email: 'admin@rvrjc.edu', fullName: 'Dup', passwordHash: 'h' }),
    err => err.code === 11000
  );

  pool.queueRows([{ id: 'u-1', email: 'admin@rvrjc.edu', roll_number: '24B11IT094', role: 'STUDENT', status: 'ACTIVE', full_name: 'S', password_hash: 'h', credential_version: 'cv' }]);
  const found = await UserModel.findOne({ rollNumber: '24b11it094' });
  assert.equal(found._id, 'u-1');
  assert.match(pool.calls[2].sql, /upper\(roll_number\) = \$1/i);
  assert.equal(pool.calls[2].params[0], '24B11IT094');
});

test('RefreshTokenModel rotates atomically and deletes array of user IDs', async () => {
  const pool = createFakePool();
  const { RefreshTokenModel } = createPostgresModels(pool);

  pool.queueRows([{
    id: 'sid-1',
    user_id: 'u-1',
    token_hash: 'new-hash',
    credential_version: 'cv1',
    expires_at: new Date(Date.now() + 60_000).toISOString(),
  }]);

  const rotated = await RefreshTokenModel.findOneAndUpdate(
    { _id: 'sid-1', tokenHash: 'old-hash', expiresAt: { $gt: new Date() } },
    { $set: { tokenHash: 'new-hash' } }
  );
  assert.equal(rotated._id, 'sid-1');
  assert.equal(rotated.tokenHash, 'new-hash');
  assert.match(pool.calls[0].sql, /expires_at > \$4/i);

  pool.queueRows([], 2);
  const del = await RefreshTokenModel.deleteMany({ userId: { $in: ['u-1', 'u-2'] } });
  assert.equal(del.deletedCount, 2);
  assert.match(pool.calls[1].sql, /any\(\$1::text\[\]\)/i);
});

test('ProfileModel supports upserts, branch regex filtering, sort, and plain toObject()', async () => {
  const pool = createFakePool();
  const { ProfileModel } = createPostgresModels(pool);

  pool.queueRows([{
    user_id: 'u-1',
    full_name: 'Alice',
    email: 'alice@rvrjc.edu',
    roll_number: 'Y24CM001',
    branch: 'CSM',
    section: 'A',
    year: 2,
    leetcode_handle: 'alice_lc',
    platform_stats: { leetcode: { currentRating: 1650, status: 'SYNCED', connected: true } },
    contests: [{ platform: 'leetcode', contestName: 'Weekly 1' }],
    total_problems_solved: 200,
    total_contests_attended: 5,
    consistency_streak: 7,
    skill_score: 1200.5,
    score_breakdown: { problems: 500 },
  }]);

  const list = await ProfileModel.find({ branch: /^CSM$/i }).sort({ skillScore: -1, rollNumber: 1 });
  assert.equal(list.length, 1);
  assert.equal(list[0].rollNumber, 'Y24CM001');
  assert.equal(list[0].platformStats.leetcode.currentRating, 1650);
  assert.equal(list[0].platformStats.github.status, 'NOT_CONNECTED');
  assert.equal(list[0].toObject().skillScore, 1200.5);
  assert.match(pool.calls[0].sql, /where upper\(branch\) = \$1/i);
  assert.match(pool.calls[0].sql, /order by skill_score desc, roll_number asc nulls last/i);

  pool.queueRows([{
    user_id: 'u-1',
    full_name: 'Alice',
    email: 'alice@rvrjc.edu',
    roll_number: 'Y24CM001',
    branch: 'CSM',
    section: 'A',
    year: 2,
    platform_stats: {},
    contests: [],
    score_breakdown: {},
  }]);
  const saved = await ProfileModel.findOneAndUpdate({ userId: 'u-1' }, { $set: list[0].toObject() });
  assert.equal(saved.userId, 'u-1');
  assert.match(pool.calls[1].sql, /on conflict \(user_id\) do update/i);
});

test('SystemSettingModel upserts default student password hash', async () => {
  const pool = createFakePool();
  const { SettingModel } = createPostgresModels(pool);

  pool.queueRows([{
    id: 'global',
    default_student_password_hash: 'bcrypt-hash',
    updated_by: 'admin@rvrjc.edu',
  }]);
  const setting = await SettingModel.findByIdAndUpdate('global', {
    $set: { defaultStudentPasswordHash: 'bcrypt-hash', updatedBy: 'admin@rvrjc.edu' },
  });
  assert.equal(setting._id, 'global');
  assert.equal(setting.defaultStudentPasswordHash, 'bcrypt-hash');
  assert.match(pool.calls[0].sql, /on conflict \(id\) do update/i);
});
