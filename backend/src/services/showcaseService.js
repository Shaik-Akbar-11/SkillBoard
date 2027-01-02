import crypto from 'node:crypto';
import { AppError } from '../middleware/auth.js';
import { recalculateSkillScore } from './skillScoreCalculator.js';

export const ACHIEVEMENT_CATEGORIES = [
  'HACKATHON_WIN',
  'COMPETITION_WIN',
  'PARTICIPATION',
  'CERTIFICATION',
  'AWARD',
];

export const ACHIEVEMENT_RESULTS = ['Merit', 'Participation'];
export const MAX_CERT_PDF_BYTES = 2 * 1024 * 1024; // 2 MB

const ACH_SELECT_COLS = `
  ac.id, ac.user_id, ac.title, ac.category, ac.organizer, ac.position,
  ac.achieved_on, ac.description, ac.proof_url, ac.external_key,
  ac.certificate_filename, ac.certificate_size,
  (ac.certificate_pdf is not null) as has_certificate_pdf,
  ac.created_at, ac.updated_at
`;

function sanitizePdfFilename(raw) {
  const base = String(raw || 'certificate.pdf').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  return base.toLowerCase().endsWith('.pdf') ? base : `${base || 'certificate'}.pdf`;
}

export function validateCertificatePdf(file, { required = false } = {}) {
  if (!file || !file.buffer || !file.buffer.length) {
    if (required) throw new AppError(400, 'Upload your certificate PDF file.');
    return null;
  }
  if (file.buffer.length > MAX_CERT_PDF_BYTES) {
    throw new AppError(400, 'Certificate PDF must be 2 MB or smaller.');
  }
  const magic = file.buffer.subarray(0, 5).toString('ascii');
  if (magic !== '%PDF-') {
    throw new AppError(400, 'Only valid PDF files (.pdf) are allowed.');
  }
  return {
    buffer: file.buffer,
    filename: sanitizePdfFilename(file.originalname),
    size: file.buffer.length,
  };
}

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
    externalKey: row.external_key || null,
    hasCertificatePdf: Boolean(row.has_certificate_pdf),
    certificateFilename: row.certificate_filename || null,
    certificateSize: row.certificate_size ? Number(row.certificate_size) : null,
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
  const rawCat = String(body.category || '').trim().toUpperCase();
  const category = ACHIEVEMENT_CATEGORIES.includes(rawCat) ? rawCat : 'AWARD';
  const organizer = cleanStr(body.organizer, 140);
  if (organizer.length < 2) throw new AppError(400, 'Enter the organizer / host name.');
  const rawResult = String(body.position || body.result || '').trim().toLowerCase();
  let position = '';
  if (category === 'CERTIFICATION') {
    position = 'Certification';
  } else if (rawResult === 'merit') {
    position = 'Merit';
  } else if (rawResult === 'participation') {
    position = 'Participation';
  }
  if (!position) {
    throw new AppError(400, 'Select Merit or Participation.');
  }
  const achievedOn = normalizeDate(body.achievedOn);
  if (!achievedOn) throw new AppError(400, 'Select the achievement date.');
  const description = cleanStr(body.description, 1000);
  if (description.length < 5) throw new AppError(400, 'Enter a brief description (at least 5 characters).');
  const proofUrl = normalizeUrl(body.proofUrl, 'Certificate / Proof');
  return { title, category, organizer, position, achievedOn, description, proofUrl };
}

export function createShowcaseService(pool, { ProfileModel = null } = {}) {
  async function syncStudentScore(userId) {
    if (!ProfileModel) return;
    const profile = await ProfileModel.findOne({ userId: String(userId) });
    if (!profile) return;
    const [achCounts, projCount] = await Promise.all([
      pool.query(
        `select
           count(*) filter (where position = 'Merit' and category <> 'CERTIFICATION') as merit_count,
           count(*) filter (where position = 'Participation' and category <> 'CERTIFICATION') as participation_count,
           count(*) filter (where category = 'CERTIFICATION') as certification_count
         from public.student_achievements
         where user_id = $1`,
        [String(userId)]
      ),
      pool.query(
        `select count(*) as projects_count from public.student_projects where user_id = $1`,
        [String(userId)]
      ),
    ]);
    recalculateSkillScore(profile, {
      meritCount: Number(achCounts.rows[0]?.merit_count || 0),
      participationCount: Number(achCounts.rows[0]?.participation_count || 0),
      certificationCount: Number(achCounts.rows[0]?.certification_count || 0),
      projectsCount: Number(projCount.rows[0]?.projects_count || 0),
    });
    await profile.save();
  }

  return {
    syncStudentScore,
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
      await syncStudentScore(userId);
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
      await syncStudentScore(userId);
      return rowToProject(res.rows[0]);
    },

    async deleteProject(userId, id) {
      const res = await pool.query(
        `delete from public.student_projects where id = $1 and user_id = $2`,
        [String(id), String(userId)]
      );
      if (!res.rowCount) throw new AppError(404, 'Project not found.');
      await syncStudentScore(userId);
    },

    async listMyAchievements(userId) {
      const res = await pool.query(
        `select ${ACH_SELECT_COLS}
           from public.student_achievements ac
          where ac.user_id = $1
          order by ac.achieved_on desc nulls last, ac.created_at desc`,
        [String(userId)]
      );
      return res.rows.map(rowToAchievement);
    },

    async createAchievement(userId, body, file) {
      const v = validateAchievementBody(body);
      const pdf = validateCertificatePdf(file, { required: true });
      const id = crypto.randomUUID();
      const res = await pool.query(
        `insert into public.student_achievements
           (id, user_id, title, category, organizer, position, achieved_on, description, proof_url, certificate_pdf, certificate_filename, certificate_size)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         returning id, user_id, title, category, organizer, position, achieved_on, description, proof_url, certificate_filename, certificate_size, (certificate_pdf is not null) as has_certificate_pdf, created_at, updated_at`,
        [id, String(userId), v.title, v.category, v.organizer, v.position, v.achievedOn, v.description, v.proofUrl, pdf.buffer, pdf.filename, pdf.size]
      );
      await syncStudentScore(userId);
      return rowToAchievement(res.rows[0]);
    },

    async updateAchievement(userId, id, body, file) {
      const v = validateAchievementBody(body);
      const pdf = validateCertificatePdf(file, { required: false });
      const res = pdf
        ? await pool.query(
            `update public.student_achievements
                set title = $3, category = $4, organizer = $5, position = $6, achieved_on = $7, description = $8, proof_url = $9,
                    certificate_pdf = $10, certificate_filename = $11, certificate_size = $12, updated_at = now()
              where id = $1 and user_id = $2
              returning id, user_id, title, category, organizer, position, achieved_on, description, proof_url, certificate_filename, certificate_size, (certificate_pdf is not null) as has_certificate_pdf, created_at, updated_at`,
            [String(id), String(userId), v.title, v.category, v.organizer, v.position, v.achievedOn, v.description, v.proofUrl, pdf.buffer, pdf.filename, pdf.size]
          )
        : await pool.query(
            `update public.student_achievements
                set title = $3, category = $4, organizer = $5, position = $6, achieved_on = $7, description = $8, proof_url = $9, updated_at = now()
              where id = $1 and user_id = $2
              returning id, user_id, title, category, organizer, position, achieved_on, description, proof_url, certificate_filename, certificate_size, (certificate_pdf is not null) as has_certificate_pdf, created_at, updated_at`,
            [String(id), String(userId), v.title, v.category, v.organizer, v.position, v.achievedOn, v.description, v.proofUrl]
          );
      if (!res.rows[0]) throw new AppError(404, 'Achievement not found.');
      await syncStudentScore(userId);
      return rowToAchievement(res.rows[0]);
    },

    async getAchievementCertificate(id, { userId = null, branch = null } = {}) {
      const res = await pool.query(
        `select ac.user_id, ac.certificate_pdf, ac.certificate_filename, sp.branch
           from public.student_achievements ac
           left join public.student_profiles sp on sp.user_id = ac.user_id
          where ac.id = $1
          limit 1`,
        [String(id)]
      );
      const row = res.rows[0];
      if (!row || !row.certificate_pdf) throw new AppError(404, 'Certificate PDF not found.');
      if (userId && String(row.user_id) !== String(userId)) {
        throw new AppError(403, 'Access denied.');
      }
      if (branch && String(row.branch || '').trim().toUpperCase() !== String(branch).trim().toUpperCase()) {
        throw new AppError(403, 'Access denied. Achievement belongs to another branch.');
      }
      return {
        buffer: row.certificate_pdf,
        filename: sanitizePdfFilename(row.certificate_filename),
      };
    },

    async deleteAchievement(userId, id) {
      const res = await pool.query(
        `delete from public.student_achievements where id = $1 and user_id = $2`,
        [String(id), String(userId)]
      );
      if (!res.rowCount) throw new AppError(404, 'Achievement not found.');
      await syncStudentScore(userId);
    },

    async syncPlatformCertificates(userId, certificates = [], { recalculate = true } = {}) {
      if (!Array.isArray(certificates) || !certificates.length) {
        return { insertedCount: 0 };
      }
      const seen = new Set();
      let insertedCount = 0;
      for (const raw of certificates.slice(0, 50)) {
        const extKey = cleanStr(raw?.externalKey, 160);
        const title = cleanStr(raw?.title, 140);
        if (!extKey || !title || seen.has(extKey)) continue;
        seen.add(extKey);

        let proofUrl = null;
        try {
          proofUrl = normalizeUrl(raw?.proofUrl, 'Certificate');
        } catch {
          proofUrl = null;
        }
        let achievedOn = null;
        if (raw?.achievedOn && /^\d{4}-\d{2}-\d{2}$/.test(String(raw.achievedOn))) {
          achievedOn = String(raw.achievedOn);
        }
        const organizer = cleanStr(raw?.organizer, 120) || null;
        const description = cleanStr(raw?.description, 1000) || null;
        const id = crypto.randomUUID();

        const res = await pool.query(
          `insert into public.student_achievements
             (id, user_id, title, category, organizer, position, achieved_on, description, proof_url, external_key)
           values ($1, $2, $3, 'CERTIFICATION', $4, 'Certification', $5, $6, $7, $8)
           on conflict (user_id, external_key) where external_key is not null do nothing`,
          [id, String(userId), title, organizer, achievedOn, description, proofUrl, extKey]
        );
        if (res.rowCount > 0) insertedCount += 1;
      }
      if (insertedCount > 0 && recalculate) {
        await syncStudentScore(userId);
      }
      return { insertedCount };
    },

    async getStudentShowcase(userId) {
      const [projects, achievements] = await Promise.all([
        this.listMyProjects(userId),
        this.listMyAchievements(userId),
      ]);
      return { projects, achievements };
    },

    async getCountsMap() {
      const [achRes, projRes] = await Promise.all([
        pool.query(
          `select user_id,
                  count(*) filter (where category <> 'CERTIFICATION') as achievements_count,
                  count(*) filter (where category = 'CERTIFICATION') as certificates_count
             from public.student_achievements
            group by user_id`
        ),
        pool.query(
          `select user_id, count(*) as projects_count
             from public.student_projects
            group by user_id`
        ),
      ]);
      const map = new Map();
      for (const r of achRes.rows) {
        map.set(String(r.user_id), {
          achievementsCount: Number(r.achievements_count || 0),
          certificatesCount: Number(r.certificates_count || 0),
          projectsCount: 0,
        });
      }
      for (const r of projRes.rows) {
        const uid = String(r.user_id);
        const cur = map.get(uid) || { achievementsCount: 0, certificatesCount: 0, projectsCount: 0 };
        cur.projectsCount = Number(r.projects_count || 0);
        map.set(uid, cur);
      }
      return map;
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
        `select ${ACH_SELECT_COLS},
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
