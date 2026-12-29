import crypto from 'node:crypto';
import { AppError } from '../middleware/auth.js';

export const ACHIEVEMENT_CATEGORIES = [
  'HACKATHON_WIN',
  'COMPETITION_WIN',
  'PARTICIPATION',
  'CERTIFICATION',
  'AWARD',
];

function cleanStr(v, maxLen = 200) {
  return String(v ?? '').trim().slice(0, maxLen);
}

function normalizeUrl(raw, label) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (s.length > 500) throw new AppError(400, `${label} URL is too long.`);
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    throw new AppError(400, `Enter a valid ${label} URL starting with https://`);
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new AppError(400, `${label} URL must start with https:// or http://`);
  }
  return parsed.toString();
}

function normalizeTechStack(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const tag = String(item ?? '').trim().slice(0, 32);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
    if (out.length >= 12) break;
  }
  return out;
}

function normalizeDate(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    throw new AppError(400, 'Use YYYY-MM-DD date format.');
  }
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new AppError(400, 'Invalid date.');
  return s;
}

function rowToProject(row) {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: row.title,
    summary: row.summary,
    techStack: Array.isArray(row.tech_stack) ? row.tech_stack : [],
    repoUrl: row.repo_url || null,
    liveUrl: row.live_url || null,
    teamSize: Number(row.team_size || 1),
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    ...(row.student_full_name !== undefined && {
      student: {
        userId: String(row.user_id),
        fullName: row.student_full_name,
        rollNumber: row.student_roll_number || '',
        branch: row.student_branch || '',
        section: row.student_section || '',
        year: row.student_year ? Number(row.student_year) : null,
        email: row.student_email || '',
      },
    }),
  };
}

function rowToAchievement(row) {
  const achieved = row.achieved_on
    ? (row.achieved_on instanceof Date ? row.achieved_on.toISOString().slice(0, 10) : String(row.achieved_on).slice(0, 10))
    : null;
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: row.title,
    category: row.category,
    organizer: row.organizer || null,
    position: row.position || null,
    achievedOn: achieved,
    description: row.description || null,
    proofUrl: row.proof_url || null,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    ...(row.student_full_name !== undefined && {
      student: {
        userId: String(row.user_id),
        fullName: row.student_full_name,
        rollNumber: row.student_roll_number || '',
        branch: row.student_branch || '',
        section: row.student_section || '',
        year: row.student_year ? Number(row.student_year) : null,
        email: row.student_email || '',
      },
    }),
  };
}

export function validateProjectBody(body = {}) {
  const title = cleanStr(body.title, 120);
  if (title.length < 2) throw new AppError(400, 'Enter a project title (at least 2 characters).');
  const summary = cleanStr(body.summary, 1000);
  if (summary.length < 10) throw new AppError(400, 'Add a short project summary (at least 10 characters).');
  const techStack = normalizeTechStack(body.techStack);
  const repoUrl = normalizeUrl(body.repoUrl, 'GitHub / Repository');
  if (!repoUrl) throw new AppError(400, 'GitHub / Repository URL is required.');
  const liveUrl = normalizeUrl(body.liveUrl, 'Live Demo');
  if (!liveUrl) throw new AppError(400, 'Live Demo URL is required.');
  let teamSize = 1;
  if (body.teamSize !== undefined && body.teamSize !== null && body.teamSize !== '') {
    teamSize = Number(body.teamSize);
    if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 20) {
      throw new AppError(400, 'Team size must be between 1 and 20.');
    }
  }
  return { title, summary, techStack, repoUrl, liveUrl, teamSize };
}

export function validateAchievementBody(body = {}) {
  const title = cleanStr(body.title, 140);
  if (title.length < 2) throw new AppError(400, 'Enter an achievement title (at least 2 characters).');
  const category = String(body.category || '').trim().toUpperCase();
  if (!ACHIEVEMENT_CATEGORIES.includes(category)) {
    throw new AppError(400, 'Select a valid achievement category.');
  }
  const organizer = cleanStr(body.organizer, 140) || null;
  const position = cleanStr(body.position, 80) || null;
  const achievedOn = normalizeDate(body.achievedOn);
  const description = cleanStr(body.description, 1000) || null;
  const proofUrl = normalizeUrl(body.proofUrl, 'Certificate / Proof');
  return { title, category, organizer, position, achievedOn, description, proofUrl };
}

export function createShowcaseService(pool) {
  return {
    async listMyProjects(userId) {
      const res = await pool.query(
        `select * from public.student_projects where user_id = $1 order by created_at desc`,
        [String(userId)]
      );
      return res.rows.map(rowToProject);
    },

    async createProject(userId, body) {
      const v = validateProjectBody(body);
      const id = crypto.randomUUID();
      const res = await pool.query(
        `insert into public.student_projects
           (id, user_id, title, summary, tech_stack, repo_url, live_url, team_size)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         returning *`,
        [id, String(userId), v.title, v.summary, v.techStack, v.repoUrl, v.liveUrl, v.teamSize]
      );
      return rowToProject(res.rows[0]);
    },

    async updateProject(userId, id, body) {
      const v = validateProjectBody(body);
      const res = await pool.query(
        `update public.student_projects
            set title = $3, summary = $4, tech_stack = $5, repo_url = $6, live_url = $7, team_size = $8, updated_at = now()
          where id = $1 and user_id = $2
          returning *`,
        [String(id), String(userId), v.title, v.summary, v.techStack, v.repoUrl, v.liveUrl, v.teamSize]
      );
      if (!res.rows[0]) throw new AppError(404, 'Project not found.');
      return rowToProject(res.rows[0]);
    },

    async deleteProject(userId, id) {
      const res = await pool.query(
        `delete from public.student_projects where id = $1 and user_id = $2`,
        [String(id), String(userId)]
      );
      if (!res.rowCount) throw new AppError(404, 'Project not found.');
    },

    async listMyAchievements(userId) {
      const res = await pool.query(
        `select * from public.student_achievements
          where user_id = $1
          order by achieved_on desc nulls last, created_at desc`,
        [String(userId)]
      );
      return res.rows.map(rowToAchievement);
    },

    async createAchievement(userId, body) {
      const v = validateAchievementBody(body);
      const id = crypto.randomUUID();
      const res = await pool.query(
        `insert into public.student_achievements
           (id, user_id, title, category, organizer, position, achieved_on, description, proof_url)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         returning *`,
        [id, String(userId), v.title, v.category, v.organizer, v.position, v.achievedOn, v.description, v.proofUrl]
      );
      return rowToAchievement(res.rows[0]);
    },

    async updateAchievement(userId, id, body) {
      const v = validateAchievementBody(body);
      const res = await pool.query(
        `update public.student_achievements
            set title = $3, category = $4, organizer = $5, position = $6, achieved_on = $7, description = $8, proof_url = $9, updated_at = now()
          where id = $1 and user_id = $2
          returning *`,
        [String(id), String(userId), v.title, v.category, v.organizer, v.position, v.achievedOn, v.description, v.proofUrl]
      );
      if (!res.rows[0]) throw new AppError(404, 'Achievement not found.');
      return rowToAchievement(res.rows[0]);
    },

    async deleteAchievement(userId, id) {
      const res = await pool.query(
        `delete from public.student_achievements where id = $1 and user_id = $2`,
        [String(id), String(userId)]
      );
      if (!res.rowCount) throw new AppError(404, 'Achievement not found.');
    },

    async getStudentShowcase(userId) {
      const [projects, achievements] = await Promise.all([
        this.listMyProjects(userId),
        this.listMyAchievements(userId),
      ]);
      return { projects, achievements };
    },

    async listShowcase({ branch = '', section = '', q = '', category = '' } = {}) {
      const b = String(branch || '').trim().toUpperCase();
      const s = String(section || '').trim().toUpperCase();
      const cat = String(category || '').trim().toUpperCase();
      const search = String(q || '').trim().toLowerCase();

      const pConds = [];
      const pVals = [];
      if (b) {
        pVals.push(b);
        pConds.push(`upper(sp.branch) = $${pVals.length}`);
      }
      if (s) {
        pVals.push(s);
        pConds.push(`upper(sp.section) = $${pVals.length}`);
      }
      const pWhere = pConds.length ? `where ${pConds.join(' and ')}` : '';
      const projRes = await pool.query(
        `select pr.*,
                sp.full_name as student_full_name,
                sp.roll_number as student_roll_number,
                sp.branch as student_branch,
                sp.section as student_section,
                sp.year as student_year,
                sp.email as student_email
           from public.student_projects pr
           join public.student_profiles sp on sp.user_id = pr.user_id
           ${pWhere}
           order by pr.created_at desc`,
        pVals
      );

      const aConds = [...pConds];
      const aVals = [...pVals];
      if (cat && ACHIEVEMENT_CATEGORIES.includes(cat)) {
        aVals.push(cat);
        aConds.push(`ac.category = $${aVals.length}`);
      }
      const aWhere = aConds.length ? `where ${aConds.join(' and ')}` : '';
      const achRes = await pool.query(
        `select ac.*,
                sp.full_name as student_full_name,
                sp.roll_number as student_roll_number,
                sp.branch as student_branch,
                sp.section as student_section,
                sp.year as student_year,
                sp.email as student_email
           from public.student_achievements ac
           join public.student_profiles sp on sp.user_id = ac.user_id
           ${aWhere}
           order by ac.achieved_on desc nulls last, ac.created_at desc`,
        aVals
      );

      let projects = projRes.rows.map(rowToProject);
      let achievements = achRes.rows.map(rowToAchievement);

      if (search) {
        projects = projects.filter(p =>
          [p.title, p.summary, p.techStack.join(' '), p.student?.fullName, p.student?.rollNumber, p.student?.section]
            .some(v => String(v || '').toLowerCase().includes(search))
        );
        achievements = achievements.filter(a =>
          [a.title, a.organizer, a.position, a.description, a.student?.fullName, a.student?.rollNumber, a.student?.section]
            .some(v => String(v || '').toLowerCase().includes(search))
        );
      }

      return { projects, achievements };
    },
  };
}
