import crypto from 'node:crypto';
import { ALL_PLATFORMS, createNotConnectedStats } from './StudentProfile.js';

function mapPgError(err) {
  if (err?.code === '23505') {
    const dup = new Error(err.detail || err.message || 'Duplicate key');
    dup.code = 11000;
    return dup;
  }
  return err;
}

function normalizeEmail(v) {
  return String(v || '').trim().toLowerCase();
}

function normalizeUpperOrNull(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().toUpperCase();
  return s || null;
}

function defaultPlatformStats(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const pl of ALL_PLATFORMS) {
    out[pl] = src[pl] && typeof src[pl] === 'object'
      ? { ...createNotConnectedStats(pl), ...src[pl] }
      : createNotConnectedStats(pl);
  }
  return out;
}

function defaultScoreBreakdown(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    problems: Number(src.problems || 0),
    ratings: Number(src.ratings || 0),
    contests: Number(src.contests || 0),
    consistency: Number(src.consistency || 0),
    github: Number(src.github || 0),
    hackerrank: Number(src.hackerrank || 0),
    achievements: Number(src.achievements || 0),
    projects: Number(src.projects || 0),
  };
}

function rowToUser(row, pool) {
  if (!row) return null;
  const doc = {
    _id: String(row.id),
    email: row.email,
    rollNumber: row.roll_number || null,
    branch: row.branch || null,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    credentialVersion: row.credential_version,
    role: row.role,
    status: row.status,
    createdAt: row.created_at ? new Date(row.created_at) : null,
    toSafeJSON() {
      return {
        id: String(this._id),
        fullName: this.fullName,
        email: this.email,
        rollNumber: this.rollNumber || null,
        branch: this.branch || null,
        role: this.role,
      };
    },
    async save() {
      try {
        await pool.query(
          `update public.users
              set email = $2,
                  roll_number = $3,
                  branch = $4,
                  full_name = $5,
                  password_hash = $6,
                  credential_version = $7,
                  role = $8,
                  status = $9
            where id = $1`,
          [
            String(this._id),
            normalizeEmail(this.email),
            normalizeUpperOrNull(this.rollNumber),
            normalizeUpperOrNull(this.branch),
            String(this.fullName || '').trim(),
            this.passwordHash,
            this.credentialVersion,
            this.role,
            this.status,
          ]
        );
        return this;
      } catch (err) {
        throw mapPgError(err);
      }
    },
  };
  return doc;
}

export function createUserModel(pool) {
  return {
    async create(data) {
      const id = String(data._id || crypto.randomUUID());
      try {
        const res = await pool.query(
          `insert into public.users
            (id, email, roll_number, branch, full_name, password_hash, credential_version, role, status)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           returning *`,
          [
            id,
            normalizeEmail(data.email),
            normalizeUpperOrNull(data.rollNumber),
            normalizeUpperOrNull(data.branch),
            String(data.fullName || '').trim(),
            data.passwordHash,
            data.credentialVersion || crypto.randomUUID(),
            data.role || 'STUDENT',
            data.status || 'ACTIVE',
          ]
        );
        return rowToUser(res.rows[0], pool);
      } catch (err) {
        throw mapPgError(err);
      }
    },

    async findOne(query = {}) {
      const conds = [];
      const vals = [];
      if (query._id) {
        vals.push(String(query._id));
        conds.push(`id = $${vals.length}`);
      }
      if (query.email) {
        vals.push(normalizeEmail(query.email));
        conds.push(`lower(email) = $${vals.length}`);
      }
      if (query.rollNumber) {
        vals.push(String(query.rollNumber).trim().toUpperCase());
        conds.push(`upper(roll_number) = $${vals.length}`);
      }
      if (query.role) {
        vals.push(String(query.role).toUpperCase());
        conds.push(`role = $${vals.length}`);
      }
      if (!conds.length) return null;
      const res = await pool.query(`select * from public.users where ${conds.join(' and ')} limit 1`, vals);
      return rowToUser(res.rows[0], pool);
    },

    async findById(id) {
      if (!id) return null;
      const res = await pool.query(`select * from public.users where id = $1 limit 1`, [String(id)]);
      return rowToUser(res.rows[0], pool);
    },

    async exists(query = {}) {
      const user = await this.findOne(query);
      return user ? { _id: user._id } : null;
    },

    async find(query = {}) {
      const conds = [];
      const vals = [];
      if (query.role) {
        vals.push(String(query.role).toUpperCase());
        conds.push(`role = $${vals.length}`);
      }
      if (query.branch) {
        vals.push(String(query.branch).trim().toUpperCase());
        conds.push(`upper(branch) = $${vals.length}`);
      }
      const where = conds.length ? `where ${conds.join(' and ')}` : '';
      const res = await pool.query(`select * from public.users ${where} order by created_at asc`, vals);
      return res.rows.map(r => rowToUser(r, pool));
    },

    async updateOne(filter = {}, update = {}) {
      const set = update.$set || {};
      const sets = [];
      const vals = [];
      if (set.passwordHash !== undefined) {
        vals.push(set.passwordHash);
        sets.push(`password_hash = $${vals.length}`);
      }
      if (set.credentialVersion !== undefined) {
        vals.push(set.credentialVersion);
        sets.push(`credential_version = $${vals.length}`);
      }
      if (set.branch !== undefined) {
        vals.push(normalizeUpperOrNull(set.branch));
        sets.push(`branch = $${vals.length}`);
      }
      if (set.status !== undefined) {
        vals.push(set.status);
        sets.push(`status = $${vals.length}`);
      }
      if (!sets.length) return { matchedCount: 0, modifiedCount: 0 };

      const conds = [];
      if (filter._id !== undefined) {
        vals.push(String(filter._id));
        conds.push(`id = $${vals.length}`);
      }
      if (filter.passwordHash !== undefined) {
        vals.push(filter.passwordHash);
        conds.push(`password_hash = $${vals.length}`);
      }
      if (!conds.length) return { matchedCount: 0, modifiedCount: 0 };

      const res = await pool.query(
        `update public.users set ${sets.join(', ')} where ${conds.join(' and ')}`,
        vals
      );
      return { matchedCount: res.rowCount || 0, modifiedCount: res.rowCount || 0 };
    },

    async updateMany(filter = {}, update = {}) {
      const set = update.$set || {};
      const sets = [];
      const vals = [];
      if (set.passwordHash !== undefined) {
        vals.push(set.passwordHash);
        sets.push(`password_hash = $${vals.length}`);
      }
      if (set.credentialVersion !== undefined) {
        vals.push(set.credentialVersion);
        sets.push(`credential_version = $${vals.length}`);
      }
      if (!sets.length) return { matchedCount: 0, modifiedCount: 0 };

      const conds = [];
      if (filter.role) {
        vals.push(String(filter.role).toUpperCase());
        conds.push(`role = $${vals.length}`);
      }
      const where = conds.length ? `where ${conds.join(' and ')}` : '';
      const res = await pool.query(`update public.users set ${sets.join(', ')} ${where}`, vals);
      return { matchedCount: res.rowCount || 0, modifiedCount: res.rowCount || 0 };
    },
  };
}

function rowToRefreshToken(row) {
  if (!row) return null;
  return {
    _id: String(row.id),
    userId: String(row.user_id),
    tokenHash: row.token_hash,
    credentialVersion: row.credential_version,
    expiresAt: new Date(row.expires_at),
  };
}

export function createRefreshTokenModel(pool) {
  return {
    async create(data) {
      const res = await pool.query(
        `insert into public.refresh_tokens (id, user_id, token_hash, credential_version, expires_at)
         values ($1, $2, $3, $4, $5)
         returning *`,
        [String(data._id), String(data.userId), data.tokenHash, data.credentialVersion, data.expiresAt]
      );
      return rowToRefreshToken(res.rows[0]);
    },

    async exists(query = {}) {
      const conds = [];
      const vals = [];
      if (query._id) {
        vals.push(String(query._id));
        conds.push(`id = $${vals.length}`);
      }
      if (query.userId) {
        vals.push(String(query.userId));
        conds.push(`user_id = $${vals.length}`);
      }
      if (query.credentialVersion) {
        vals.push(query.credentialVersion);
        conds.push(`credential_version = $${vals.length}`);
      }
      if (query.expiresAt?.$gt) {
        vals.push(query.expiresAt.$gt);
        conds.push(`expires_at > $${vals.length}`);
      }
      if (!conds.length) return null;
      const res = await pool.query(`select id from public.refresh_tokens where ${conds.join(' and ')} limit 1`, vals);
      return res.rows[0] ? { _id: String(res.rows[0].id) } : null;
    },

    async findOneAndUpdate(query = {}, update = {}) {
      const nextHash = update.$set?.tokenHash;
      if (!nextHash) return null;
      const conds = [];
      const vals = [nextHash];
      if (query._id) {
        vals.push(String(query._id));
        conds.push(`id = $${vals.length}`);
      }
      if (query.tokenHash) {
        vals.push(query.tokenHash);
        conds.push(`token_hash = $${vals.length}`);
      }
      if (query.expiresAt?.$gt) {
        vals.push(query.expiresAt.$gt);
        conds.push(`expires_at > $${vals.length}`);
      }
      if (!conds.length) return null;
      const res = await pool.query(
        `update public.refresh_tokens set token_hash = $1 where ${conds.join(' and ')} returning *`,
        vals
      );
      return rowToRefreshToken(res.rows[0]);
    },

    async deleteOne(query = {}) {
      const conds = [];
      const vals = [];
      if (query._id) {
        vals.push(String(query._id));
        conds.push(`id = $${vals.length}`);
      }
      if (query.userId) {
        vals.push(String(query.userId));
        conds.push(`user_id = $${vals.length}`);
      }
      if (query.tokenHash) {
        vals.push(query.tokenHash);
        conds.push(`token_hash = $${vals.length}`);
      }
      if (!conds.length) return { deletedCount: 0 };
      const res = await pool.query(`delete from public.refresh_tokens where ${conds.join(' and ')}`, vals);
      return { deletedCount: res.rowCount || 0 };
    },

    async deleteMany(query = {}) {
      if (query.userId?.$in && Array.isArray(query.userId.$in)) {
        const ids = query.userId.$in.map(String).filter(Boolean);
        if (!ids.length) return { deletedCount: 0 };
        const res = await pool.query(`delete from public.refresh_tokens where user_id = any($1::text[])`, [ids]);
        return { deletedCount: res.rowCount || 0 };
      }
      if (query.userId) {
        const res = await pool.query(`delete from public.refresh_tokens where user_id = $1`, [String(query.userId)]);
        return { deletedCount: res.rowCount || 0 };
      }
      return { deletedCount: 0 };
    },
  };
}

const PROFILE_COLUMNS = [
  'user_id', 'full_name', 'email', 'roll_number', 'branch', 'section', 'year', 'semester', 'cgpa',
  'leetcode_handle', 'codechef_handle', 'codeforces_handle', 'github_handle',
  'gfg_handle', 'hackerrank_handle', 'atcoder_handle', 'codewars_handle',
  'neetcode_handle', 'cses_handle', 'exercism_handle',
  'hackerearth_handle', 'codingninjas_handle', 'interviewbit_handle',
  'platform_stats', 'contests',
  'total_problems_solved', 'total_contests_attended', 'consistency_streak',
  'skill_score', 'score_breakdown', 'last_synced_at',
];

function profileToValues(p) {
  return [
    String(p.userId),
    String(p.fullName || '').trim(),
    normalizeEmail(p.email),
    normalizeUpperOrNull(p.rollNumber),
    normalizeUpperOrNull(p.branch),
    normalizeUpperOrNull(p.section),
    p.year === null || p.year === undefined || p.year === '' ? null : Number(p.year),
    p.semester === null || p.semester === undefined || p.semester === '' ? null : Number(p.semester),
    p.cgpa === null || p.cgpa === undefined || p.cgpa === '' ? null : Number(p.cgpa),
    p.leetcodeHandle || null,
    p.codechefHandle || null,
    p.codeforcesHandle || null,
    p.githubHandle || null,
    p.gfgHandle || null,
    p.hackerrankHandle || null,
    p.atcoderHandle || null,
    p.codewarsHandle || null,
    p.neetcodeHandle || null,
    p.csesHandle || null,
    p.exercismHandle || null,
    p.hackerearthHandle || null,
    p.codingninjasHandle || null,
    p.interviewbitHandle || null,
    JSON.stringify(defaultPlatformStats(p.platformStats)),
    JSON.stringify(Array.isArray(p.contests) ? p.contests : []),
    Number(p.totalProblemsSolved || 0),
    Number(p.totalContestsAttended || 0),
    Number(p.consistencyStreak || 0),
    Number(p.skillScore || 0),
    JSON.stringify(defaultScoreBreakdown(p.scoreBreakdown)),
    p.lastSyncedAt ? new Date(p.lastSyncedAt) : null,
  ];
}

function rowToPlainProfile(row) {
  return {
    userId: String(row.user_id),
    fullName: row.full_name,
    email: row.email,
    rollNumber: row.roll_number || null,
    branch: row.branch || null,
    section: row.section || null,
    year: row.year === null || row.year === undefined ? null : Number(row.year),
    semester: row.semester === null || row.semester === undefined ? null : Number(row.semester),
    cgpa: row.cgpa === null || row.cgpa === undefined ? null : Number(row.cgpa),

    leetcodeHandle: row.leetcode_handle || null,
    codechefHandle: row.codechef_handle || null,
    codeforcesHandle: row.codeforces_handle || null,
    githubHandle: row.github_handle || null,
    gfgHandle: row.gfg_handle || null,
    hackerrankHandle: row.hackerrank_handle || null,
    atcoderHandle: row.atcoder_handle || null,
    codewarsHandle: row.codewars_handle || null,
    neetcodeHandle: row.neetcode_handle || null,
    csesHandle: row.cses_handle || null,
    exercismHandle: row.exercism_handle || null,
    hackerearthHandle: row.hackerearth_handle || null,
    codingninjasHandle: row.codingninjas_handle || null,
    interviewbitHandle: row.interviewbit_handle || null,

    platformStats: defaultPlatformStats(row.platform_stats),
    contests: Array.isArray(row.contests) ? row.contests : [],

    totalProblemsSolved: Number(row.total_problems_solved || 0),
    totalContestsAttended: Number(row.total_contests_attended || 0),
    consistencyStreak: Number(row.consistency_streak || 0),
    skillScore: Number(row.skill_score || 0),
    scoreBreakdown: defaultScoreBreakdown(row.score_breakdown),

    lastSyncedAt: row.last_synced_at ? new Date(row.last_synced_at) : null,
    createdAt: row.created_at ? new Date(row.created_at) : null,
    updatedAt: row.updated_at ? new Date(row.updated_at) : null,
  };
}

async function upsertProfileRow(pool, data) {
  const vals = profileToValues(data);
  const placeholders = PROFILE_COLUMNS.map((_, idx) => `$${idx + 1}`).join(', ');
  const updates = PROFILE_COLUMNS
    .filter(c => c !== 'user_id')
    .map(c => `${c} = excluded.${c}`)
    .join(', ');
  const res = await pool.query(
    `insert into public.student_profiles (${PROFILE_COLUMNS.join(', ')}, updated_at)
     values (${placeholders}, now())
     on conflict (user_id) do update set ${updates}, updated_at = now()
     returning *`,
    vals
  );
  return res.rows[0];
}

function wrapProfile(row, pool) {
  if (!row) return null;
  const plain = rowToPlainProfile(row);
  return {
    ...plain,
    toObject() {
      return structuredClone(rowToPlainProfile({
        user_id: this.userId,
        full_name: this.fullName,
        email: this.email,
        roll_number: this.rollNumber,
        branch: this.branch,
        section: this.section,
        year: this.year,
        semester: this.semester,
        cgpa: this.cgpa,
        leetcode_handle: this.leetcodeHandle,
        codechef_handle: this.codechefHandle,
        codeforces_handle: this.codeforcesHandle,
        github_handle: this.githubHandle,
        gfg_handle: this.gfgHandle,
        hackerrank_handle: this.hackerrankHandle,
        atcoder_handle: this.atcoderHandle,
        codewars_handle: this.codewarsHandle,
        neetcode_handle: this.neetcodeHandle,
        cses_handle: this.csesHandle,
        exercism_handle: this.exercismHandle,
        hackerearth_handle: this.hackerearthHandle,
        codingninjas_handle: this.codingninjasHandle,
        interviewbit_handle: this.interviewbitHandle,
        platform_stats: this.platformStats,
        contests: this.contests,
        total_problems_solved: this.totalProblemsSolved,
        total_contests_attended: this.totalContestsAttended,
        consistency_streak: this.consistencyStreak,
        skill_score: this.skillScore,
        score_breakdown: this.scoreBreakdown,
        last_synced_at: this.lastSyncedAt,
        created_at: this.createdAt,
        updated_at: this.updatedAt,
      }));
    },
    async save() {
      const updated = await upsertProfileRow(pool, this);
      this.updatedAt = updated.updated_at ? new Date(updated.updated_at) : this.updatedAt;
      return this;
    },
  };
}

function extractExactBranch(branchFilter) {
  if (!branchFilter) return null;
  if (typeof branchFilter === 'string') return branchFilter.trim().toUpperCase();
  if (branchFilter instanceof RegExp) {
    const cleaned = branchFilter.source.replace(/^\^/, '').replace(/\$$/, '').replace(/\\(.)/g, '$1');
    return cleaned.trim().toUpperCase();
  }
  return null;
}

function extractExactRoll(rollFilter) {
  if (!rollFilter) return null;
  if (typeof rollFilter === 'string') return rollFilter.trim().toUpperCase();
  if (rollFilter instanceof RegExp) {
    const cleaned = rollFilter.source.replace(/^\^/, '').replace(/\$$/, '').replace(/\\(.)/g, '$1');
    return cleaned.trim().toUpperCase();
  }
  return null;
}

function buildOrderBy(spec = {}) {
  const parts = [];
  if (spec.skillScore === -1) parts.push('skill_score desc');
  else if (spec.skillScore === 1) parts.push('skill_score asc');
  if (spec.rollNumber === 1) parts.push('roll_number asc nulls last');
  else if (spec.rollNumber === -1) parts.push('roll_number desc nulls last');
  if (!parts.length) parts.push('skill_score desc', 'roll_number asc nulls last');
  return parts.join(', ');
}

export function createStudentProfileModel(pool) {
  return {
    async findOne(query = {}) {
      if (query.userId) {
        const res = await pool.query(`select * from public.student_profiles where user_id = $1 limit 1`, [String(query.userId)]);
        return wrapProfile(res.rows[0], pool);
      }
      const roll = extractExactRoll(query.rollNumber);
      if (roll) {
        const res = await pool.query(`select * from public.student_profiles where upper(roll_number) = $1 limit 1`, [roll]);
        return wrapProfile(res.rows[0], pool);
      }
      return null;
    },

    async create(data) {
      const row = await upsertProfileRow(pool, data);
      return wrapProfile(row, pool);
    },

    async findOneAndUpdate(query = {}, update = {}) {
      const next = { ...(update.$set || {}), userId: query.userId || update.$set?.userId };
      const row = await upsertProfileRow(pool, next);
      return wrapProfile(row, pool);
    },

    find(query = {}) {
      const branch = extractExactBranch(query.branch);
      const execute = async sortSpec => {
        const vals = [];
        let where = '';
        if (branch) {
          vals.push(branch);
          where = `where upper(branch) = $1`;
        }
        const orderBy = buildOrderBy(sortSpec);
        const res = await pool.query(`select * from public.student_profiles ${where} order by ${orderBy}`, vals);
        return res.rows.map(r => wrapProfile(r, pool));
      };
      return {
        sort(sortSpec) {
          return execute(sortSpec);
        },
        then(resolve, reject) {
          return execute().then(resolve, reject);
        },
      };
    },
  };
}

function rowToSetting(row) {
  if (!row) return null;
  return {
    _id: String(row.id),
    defaultStudentPasswordHash: row.default_student_password_hash,
    updatedBy: row.updated_by,
    createdAt: row.created_at ? new Date(row.created_at) : null,
    updatedAt: row.updated_at ? new Date(row.updated_at) : null,
  };
}

export function createSystemSettingModel(pool) {
  return {
    async findById(id) {
      const res = await pool.query(`select * from public.system_settings where id = $1 limit 1`, [String(id)]);
      return rowToSetting(res.rows[0]);
    },

    async create(data) {
      const res = await pool.query(
        `insert into public.system_settings (id, default_student_password_hash, updated_by, updated_at)
         values ($1, $2, $3, now())
         on conflict (id) do update set
           default_student_password_hash = excluded.default_student_password_hash,
           updated_by = excluded.updated_by,
           updated_at = now()
         returning *`,
        [String(data._id), data.defaultStudentPasswordHash, data.updatedBy || 'system']
      );
      return rowToSetting(res.rows[0]);
    },

    async findByIdAndUpdate(id, update = {}) {
      const set = update.$set || {};
      const res = await pool.query(
        `insert into public.system_settings (id, default_student_password_hash, updated_by, updated_at)
         values ($1, $2, $3, now())
         on conflict (id) do update set
           default_student_password_hash = excluded.default_student_password_hash,
           updated_by = excluded.updated_by,
           updated_at = now()
         returning *`,
        [String(id), set.defaultStudentPasswordHash, set.updatedBy || 'system']
      );
      return rowToSetting(res.rows[0]);
    },
  };
}

export function createPostgresModels(pool) {
  return {
    UserModel: createUserModel(pool),
    RefreshTokenModel: createRefreshTokenModel(pool),
    ProfileModel: createStudentProfileModel(pool),
    SettingModel: createSystemSettingModel(pool),
  };
}
