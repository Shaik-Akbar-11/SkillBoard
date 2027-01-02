import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import * as XLSX from 'xlsx';
import { AppError } from '../middleware/auth.js';
import { ALL_PLATFORMS, AUTO_SYNC_PLATFORMS } from '../models/StudentProfile.js';
import { DEFAULT_GRADING_CONFIG, normalizeGradingConfig, recalculateSkillScore } from './skillScoreCalculator.js';

const SETTINGS_ID = 'global';
const BCRYPT_ROUNDS = 12;

export const DEFAULT_PLACEMENT_CRITERIA = {
  minSkillScore: 100,
  minProblemsSolved: 50,
  minContestsAttended: 0,
  minLeetCodeRating: 0,
  minCodeChefRating: 0,
  minCodeforcesRating: 0,
  minGithubContributions: 0,
  minStreak: 0,
  minConnectedPlatforms: 1,
  minCgpa: 0,
  allowedSemesters: [1, 2, 3, 4, 5, 6, 7, 8],
  allowedYears: [1, 2, 3, 4],
};

export const REQUEST_CATEGORIES = [
  'INFRASTRUCTURE',
  'SUBJECT',
  'PLACEMENTS',
  'PROFILE',
  'TECHNICAL',
  'GENERAL',
];

function normalizeRequestCategory(raw) {
  const clean = cleanStr(raw, 40).toUpperCase().replace(/\s+/g, '_');
  return REQUEST_CATEGORIES.includes(clean) ? clean : 'GENERAL';
}

function normalizeCriteria(raw) {
  const out = { ...DEFAULT_PLACEMENT_CRITERIA };
  if (!raw || typeof raw !== 'object') return out;
  for (const key of Object.keys(DEFAULT_PLACEMENT_CRITERIA)) {
    if (key === 'allowedSemesters' || key === 'allowedYears') continue;
    const n = Number(raw[key]);
    if (Number.isFinite(n) && n >= 0) out[key] = n;
  }
  const hasExplicitSems = Array.isArray(raw.allowedSemesters);
  const hasExplicitYears = Array.isArray(raw.allowedYears);
  if (hasExplicitSems) {
    const sems = [...new Set(raw.allowedSemesters.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 8))].sort((a, b) => a - b);
    if (sems.length) {
      out.allowedSemesters = sems;
      out.allowedYears = [...new Set(sems.map(s => Math.ceil(s / 2)))].sort((a, b) => a - b);
    }
  } else if (hasExplicitYears) {
    const yrs = [...new Set(raw.allowedYears.map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 4))].sort((a, b) => a - b);
    if (yrs.length) {
      out.allowedYears = yrs;
      out.allowedSemesters = yrs.flatMap(y => [y * 2 - 1, y * 2]).sort((a, b) => a - b);
    }
  }
  return out;
}

function effectiveSemester(p, referenceDate = new Date()) {
  if (p?.semester >= 1 && p?.semester <= 8) return Number(p.semester);
  if (p?.year >= 1 && p?.year <= 4) {
    const isOddTerm = referenceDate.getUTCMonth() >= 5; // Jun–Dec = odd sem (1,3,5,7), Jan–May = even sem (2,4,6,8)
    return isOddTerm ? Number(p.year) * 2 - 1 : Number(p.year) * 2;
  }
  return null;
}

function mondayOfWeek(dateInput = new Date()) {
  const d = new Date(dateInput);
  d.setUTCHours(0, 0, 0, 0);
  const day = d.getUTCDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(d, n) {
  const next = new Date(d);
  next.setUTCDate(next.getUTCDate() + n);
  return next;
}

function cleanStr(v, max = 200) {
  return String(v ?? '').trim().slice(0, max);
}

function filterProfiles(profiles, { branch = '', year = '', section = '', semester = '' } = {}) {
  const b = cleanStr(branch, 30).toUpperCase();
  const s = cleanStr(section, 10).toUpperCase();
  const y = year !== '' && year !== null && year !== undefined ? Number(year) : null;
  const sem = semester !== '' && semester !== null && semester !== undefined ? Number(semester) : null;
  return profiles.filter(p => {
    if (b && String(p.branch || '').toUpperCase() !== b) return false;
    if (s && String(p.section || '').toUpperCase() !== s) return false;
    if (y && Number(p.year || 0) !== y) return false;
    if (sem && effectiveSemester(p) !== sem) return false;
    return true;
  });
}

function safeNum(v) {
  const n = Number(v || 0);
  return Number.isFinite(n) ? n : 0;
}

export function createManagementService({ pool, ProfileModel, UserModel, RefreshTokenModel, showcaseService, fetcher = null }) {
  async function getSettingsRow() {
    const res = await pool.query(`select * from public.system_settings where id = $1 limit 1`, [SETTINGS_ID]);
    return res.rows[0] || null;
  }

  async function listDepartments() {
    const [deptRes, profRes] = await Promise.all([
      pool.query(`select code, name, created_at from public.departments order by code asc`),
      pool.query(`select upper(coalesce(branch, 'UNASSIGNED')) as code, count(*)::int as cnt from public.student_profiles group by 1`),
    ]);
    const counts = new Map(profRes.rows.map(r => [r.code, r.cnt]));
    const seen = new Set();
    const list = [];
    for (const r of deptRes.rows) {
      const code = String(r.code || '').toUpperCase();
      seen.add(code);
      list.push({
        code,
        name: r.name,
        studentCount: counts.get(code) || 0,
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      });
    }
    for (const r of profRes.rows) {
      if (r.code && r.code !== 'UNASSIGNED' && !seen.has(r.code)) {
        list.push({ code: r.code, name: r.code, studentCount: r.cnt, createdAt: null, derived: true });
      }
    }
    return list.sort((a, b) => a.code.localeCompare(b.code));
  }

  async function addDepartment({ code, name }) {
    const cleanCode = cleanStr(code, 20).toUpperCase().replace(/[^A-Z0-9._&-]/g, '');
    const cleanName = cleanStr(name, 120);
    if (cleanCode.length < 2) throw new AppError(400, 'Enter a valid department code (at least 2 characters).');
    if (cleanName.length < 2) throw new AppError(400, 'Enter a valid department name (at least 2 characters).');
    await pool.query(
      `insert into public.departments (code, name)
       values ($1, $2)
       on conflict (code) do update set name = excluded.name`,
      [cleanCode, cleanName]
    );
    return { code: cleanCode, name: cleanName };
  }

  async function deleteDepartment(code) {
    const cleanCode = cleanStr(code, 20).toUpperCase();
    await pool.query(`delete from public.departments where code = $1`, [cleanCode]);
    return { deleted: cleanCode };
  }

  async function getGradingConfig() {
    const row = await getSettingsRow();
    return normalizeGradingConfig(row?.grading_config);
  }

  async function saveGradingConfig(adminUser, body = {}, { recalculateAll = true } = {}) {
    const cfg = normalizeGradingConfig(body);
    await pool.query(
      `update public.system_settings
          set grading_config = $1::jsonb, updated_by = $2, updated_at = now()
        where id = $3`,
      [JSON.stringify(cfg), adminUser?.email || 'admin', SETTINGS_ID]
    );

    let recalculated = 0;
    if (recalculateAll && ProfileModel) {
      const profiles = await ProfileModel.find();
      const [achRes, projRes] = await Promise.all([
        pool.query(
          `select user_id,
                  count(*) filter (where position = 'Merit' and category <> 'CERTIFICATION') as merit_count,
                  count(*) filter (where position = 'Participation' and category <> 'CERTIFICATION') as participation_count,
                  count(*) filter (where category = 'CERTIFICATION') as certification_count
             from public.student_achievements
            group by user_id`
        ),
        pool.query(`select user_id, count(*) as projects_count from public.student_projects group by user_id`),
      ]);
      const countsByUser = new Map();
      for (const r of achRes.rows) {
        countsByUser.set(String(r.user_id), {
          meritCount: Number(r.merit_count || 0),
          participationCount: Number(r.participation_count || 0),
          certificationCount: Number(r.certification_count || 0),
          projectsCount: 0,
        });
      }
      for (const r of projRes.rows) {
        const uid = String(r.user_id);
        const cur = countsByUser.get(uid) || { meritCount: 0, participationCount: 0, certificationCount: 0, projectsCount: 0 };
        cur.projectsCount = Number(r.projects_count || 0);
        countsByUser.set(uid, cur);
      }

      const userIds = [];
      const skillScores = [];
      const totalSolvedArr = [];
      const totalContestsArr = [];
      const streaksArr = [];
      const breakdownsArr = [];

      for (const p of profiles) {
        const c = countsByUser.get(String(p.userId)) || { meritCount: 0, participationCount: 0, certificationCount: 0, projectsCount: 0 };
        recalculateSkillScore(p, c, cfg);
        userIds.push(String(p.userId));
        skillScores.push(Number(p.skillScore || 0));
        totalSolvedArr.push(Math.round(Number(p.totalProblemsSolved || 0)));
        totalContestsArr.push(Math.round(Number(p.totalContestsAttended || 0)));
        streaksArr.push(Math.round(Number(p.consistencyStreak || 0)));
        breakdownsArr.push(JSON.stringify(p.scoreBreakdown || {}));
        recalculated += 1;
      }

      if (userIds.length > 0) {
        await pool.query(
          `update public.student_profiles as sp
              set skill_score = v.skill_score,
                  total_problems_solved = v.total_problems_solved,
                  total_contests_attended = v.total_contests_attended,
                  consistency_streak = v.consistency_streak,
                  score_breakdown = v.score_breakdown::jsonb,
                  updated_at = now()
             from unnest(
               $1::text[],
               $2::double precision[],
               $3::integer[],
               $4::integer[],
               $5::integer[],
               $6::text[]
             ) as v(user_id, skill_score, total_problems_solved, total_contests_attended, consistency_streak, score_breakdown)
            where sp.user_id = v.user_id`,
          [userIds, skillScores, totalSolvedArr, totalContestsArr, streaksArr, breakdownsArr]
        );
      }
    }

    return { config: cfg, defaults: DEFAULT_GRADING_CONFIG, recalculated };
  }

  async function getPlacementCriteria(branch = '') {
    const row = await getSettingsRow();
    const collegeDefaults = normalizeCriteria(row?.placement_criteria);
    const branchKey = cleanStr(branch, 32).toUpperCase();
    const rawMap = row?.branch_placement_criteria && typeof row.branch_placement_criteria === 'object'
      ? row.branch_placement_criteria
      : {};
    if (branchKey && rawMap[branchKey]) {
      return normalizeCriteria(rawMap[branchKey]);
    }
    return collegeDefaults;
  }

  async function savePlacementCriteria(adminUser, body = {}) {
    const criteria = normalizeCriteria(body);
    await pool.query(
      `update public.system_settings
          set placement_criteria = $1::jsonb, updated_by = $2, updated_at = now()
        where id = $3`,
      [JSON.stringify(criteria), adminUser?.email || 'admin', SETTINGS_ID]
    );
    return criteria;
  }

  async function saveBranchPlacementCriteria(user, branch, body = {}) {
    const branchKey = cleanStr(branch, 32).toUpperCase();
    if (!branchKey) throw new AppError(400, 'Branch is required for department placement criteria.');
    const criteria = normalizeCriteria(body);
    await pool.query(
      `update public.system_settings
          set branch_placement_criteria = coalesce(branch_placement_criteria, '{}'::jsonb) || jsonb_build_object($1::text, $2::jsonb),
              updated_by = $3,
              updated_at = now()
        where id = $4`,
      [branchKey, JSON.stringify(criteria), user?.email || 'hod', SETTINGS_ID]
    );
    return criteria;
  }

  async function resetBranchPlacementCriteria(user, branch) {
    const branchKey = cleanStr(branch, 32).toUpperCase();
    if (!branchKey) throw new AppError(400, 'Branch is required for department placement criteria.');
    await pool.query(
      `update public.system_settings
          set branch_placement_criteria = coalesce(branch_placement_criteria, '{}'::jsonb) - $1::text,
              updated_by = $2,
              updated_at = now()
        where id = $3`,
      [branchKey, user?.email || 'hod', SETTINGS_ID]
    );
    return getPlacementCriteria('');
  }

  async function evaluatePlacement({ branch = '', year = '', semester = '', section = '', q = '', overrides = null } = {}) {
    const row = await getSettingsRow();
    const collegeDefaults = normalizeCriteria(row?.placement_criteria);
    const rawMap = row?.branch_placement_criteria && typeof row.branch_placement_criteria === 'object'
      ? row.branch_placement_criteria
      : {};
    const branchKey = cleanStr(branch, 32).toUpperCase();
    const hasBranchCustom = Boolean(branchKey && rawMap[branchKey]);
    const baseCriteria = hasBranchCustom ? normalizeCriteria(rawMap[branchKey]) : collegeDefaults;
    const merged = overrides ? { ...baseCriteria, ...overrides } : baseCriteria;
    if (overrides && Array.isArray(overrides.allowedYears) && !Array.isArray(overrides.allowedSemesters)) {
      delete merged.allowedSemesters;
    }
    const criteria = overrides ? normalizeCriteria(merged) : baseCriteria;
    const branchCriteriaCache = new Map();
    const criteriaForBranch = studentBranch => {
      if (overrides || branchKey) return criteria;
      const key = cleanStr(studentBranch, 32).toUpperCase();
      if (!key || !rawMap[key]) return criteria;
      if (!branchCriteriaCache.has(key)) {
        branchCriteriaCache.set(key, normalizeCriteria(rawMap[key]));
      }
      return branchCriteriaCache.get(key);
    };
    const allProfiles = await ProfileModel.find().sort({ skillScore: -1, rollNumber: 1 });
    const scoped = filterProfiles(allProfiles, { branch, year, semester, section });
    const query = cleanStr(q, 100).toLowerCase();

    const evaluated = scoped.map(p => {
      const rule = criteriaForBranch(p.branch);
      const s = p.platformStats || {};
      const lcRating = safeNum(s.leetcode?.currentRating);
      const ccRating = safeNum(s.codechef?.currentRating);
      const cfRating = safeNum(s.codeforces?.currentRating);
      const ghContribs = safeNum(s.github?.contributions);
      const connectedCount = ALL_PLATFORMS.filter(pl => Boolean(p[`${pl}Handle`])).length;
      const yr = Number(p.year || 0);
      const reasons = [];

      if (rule.allowedYears?.length && yr > 0 && !rule.allowedYears.includes(yr)) {
        reasons.push(`Year ${yr} not in Y${rule.allowedYears.join('/Y')}`);
      }
      if (connectedCount < rule.minConnectedPlatforms) {
        reasons.push(`Linked ${connectedCount}/${rule.minConnectedPlatforms}`);
      }
      if (safeNum(p.skillScore) < rule.minSkillScore) {
        reasons.push(`Score ${Math.round(safeNum(p.skillScore))}/${rule.minSkillScore}`);
      }
      if (safeNum(p.totalProblemsSolved) < rule.minProblemsSolved) {
        reasons.push(`Solved ${safeNum(p.totalProblemsSolved)}/${rule.minProblemsSolved}`);
      }
      if (safeNum(p.totalContestsAttended) < rule.minContestsAttended) {
        reasons.push(`Contests ${safeNum(p.totalContestsAttended)}/${rule.minContestsAttended}`);
      }
      if (lcRating < rule.minLeetCodeRating) {
        reasons.push(`LC ${lcRating}/${rule.minLeetCodeRating}`);
      }
      if (ccRating < rule.minCodeChefRating) {
        reasons.push(`CC ${ccRating}/${rule.minCodeChefRating}`);
      }
      if (cfRating < rule.minCodeforcesRating) {
        reasons.push(`CF ${cfRating}/${rule.minCodeforcesRating}`);
      }
      if (ghContribs < rule.minGithubContributions) {
        reasons.push(`GH ${ghContribs}/${rule.minGithubContributions}`);
      }
      if (safeNum(p.consistencyStreak) < rule.minStreak) {
        reasons.push(`Streak ${safeNum(p.consistencyStreak)}/${rule.minStreak}d`);
      }
      const cgpaVal = p.cgpa !== null && p.cgpa !== undefined ? Number(p.cgpa) : null;
      if (rule.minCgpa > 0) {
        if (cgpaVal === null || !Number.isFinite(cgpaVal)) {
          reasons.push(`CGPA —/${rule.minCgpa}`);
        } else if (cgpaVal < rule.minCgpa) {
          reasons.push(`CGPA ${cgpaVal.toFixed(2)}/${rule.minCgpa}`);
        }
      }

      return {
        userId: p.userId,
        rollNumber: p.rollNumber || '',
        fullName: p.fullName,
        email: p.email,
        branch: p.branch || '',
        section: p.section || '',
        year: p.year || null,
        semester: effectiveSemester(p),
        cgpa: cgpaVal,
        skillScore: safeNum(p.skillScore),
        totalProblemsSolved: safeNum(p.totalProblemsSolved),
        totalContestsAttended: safeNum(p.totalContestsAttended),
        consistencyStreak: safeNum(p.consistencyStreak),
        leetcodeRating: lcRating,
        codechefRating: ccRating,
        codeforcesRating: cfRating,
        githubContributions: ghContribs,
        connectedCount,
        eligible: reasons.length === 0,
        reasons,
      };
    });

    const searched = query
      ? evaluated.filter(e =>
          [e.rollNumber, e.fullName, e.branch, e.section].some(v => String(v || '').toLowerCase().includes(query))
        )
      : evaluated;

    const eligibleCount = searched.filter(e => e.eligible).length;
    return {
      criteria,
      isCustomCriteria: hasBranchCustom,
      collegeDefaults,
      totalInScope: searched.length,
      eligibleCount,
      notEligibleCount: searched.length - eligibleCount,
      students: searched,
    };
  }

  async function captureWeeklySnapshot(weekStartDate = mondayOfWeek(new Date())) {
    const weekStart = isoDate(weekStartDate);
    const res = await pool.query(
      `insert into public.weekly_snapshots
         (id, week_start, user_id, roll_number, branch, section, year,
          total_problems, total_contests, skill_score,
          lc_solved, lc_contests, gfg_solved, gfg_contests,
          cc_solved, cc_contests, cf_solved, cf_contests,
          hr_badges, gh_contribs, captured_at)
       select
         $1::text || '_' || sp.user_id,
         $2::date,
         sp.user_id,
         sp.roll_number,
         sp.branch,
         sp.section,
         sp.year,
         coalesce(sp.total_problems_solved, 0),
         coalesce(sp.total_contests_attended, 0),
         coalesce(sp.skill_score, 0),
         coalesce((sp.platform_stats->'leetcode'->>'totalSolved')::integer, 0),
         coalesce((sp.platform_stats->'leetcode'->>'contestsAttended')::integer, 0),
         coalesce((sp.platform_stats->'gfg'->>'totalSolved')::integer, 0),
         coalesce((sp.platform_stats->'gfg'->>'contestsAttended')::integer, 0),
         coalesce((sp.platform_stats->'codechef'->>'totalSolved')::integer, 0),
         coalesce((sp.platform_stats->'codechef'->>'contestsAttended')::integer, 0),
         coalesce((sp.platform_stats->'codeforces'->>'totalSolved')::integer, 0),
         coalesce((sp.platform_stats->'codeforces'->>'contestsAttended')::integer, 0),
         coalesce((sp.platform_stats->'hackerrank'->>'badgesCount')::integer, 0),
         coalesce((sp.platform_stats->'github'->>'contributions')::integer, 0),
         now()
       from public.student_profiles sp
       on conflict (week_start, user_id) do update set
         roll_number = excluded.roll_number,
         branch = excluded.branch,
         section = excluded.section,
         year = excluded.year,
         total_problems = excluded.total_problems,
         total_contests = excluded.total_contests,
         skill_score = excluded.skill_score,
         lc_solved = excluded.lc_solved,
         lc_contests = excluded.lc_contests,
         gfg_solved = excluded.gfg_solved,
         gfg_contests = excluded.gfg_contests,
         cc_solved = excluded.cc_solved,
         cc_contests = excluded.cc_contests,
         cf_solved = excluded.cf_solved,
         cf_contests = excluded.cf_contests,
         hr_badges = excluded.hr_badges,
         gh_contribs = excluded.gh_contribs,
         captured_at = now()`,
      [weekStart, weekStart]
    );
    return { weekStart, capturedStudents: res.rowCount || 0 };
  }

  async function getWeeklyReport({ branch = '', year = '', semester = '', section = '' } = {}) {
    const thisStart = mondayOfWeek(new Date());
    const thisEnd = addDays(thisStart, 6);
    const lastStart = addDays(thisStart, -7);
    const lastEnd = addDays(thisStart, -1);

    const thisKey = isoDate(thisStart);
    const lastKey = isoDate(lastStart);

    // Ensure current week has a snapshot baseline automatically
    const existingThis = await pool.query(`select count(*)::int as c from public.weekly_snapshots where week_start = $1`, [thisKey]);
    if (!existingThis.rows[0]?.c) {
      await captureWeeklySnapshot(thisStart);
    }

    const [profiles, lastRows] = await Promise.all([
      ProfileModel.find(),
      pool.query(`select * from public.weekly_snapshots where week_start = $1`, [lastKey]),
    ]);

    const scoped = filterProfiles(profiles, { branch, year, semester, section });
    const lastByUser = new Map(lastRows.rows.map(r => [String(r.user_id), r]));
    const hasBaseline = lastRows.rows.length > 0;

    let activeStudents = 0;
    let problemsAdded = 0;
    let contestsAdded = 0;
    let improved = 0;
    let declined = 0;

    const sumCur = { lcSolved: 0, gfgSolved: 0, ccSolved: 0, cfSolved: 0, hrBadges: 0, lcContests: 0, gfgContests: 0, ccContests: 0, cfContests: 0, ghContribs: 0 };
    const sumPrev = { lcSolved: 0, gfgSolved: 0, ccSolved: 0, cfSolved: 0, hrBadges: 0, lcContests: 0, gfgContests: 0, ccContests: 0, cfContests: 0, ghContribs: 0 };

    const performers = [];

    for (const p of scoped) {
      const s = p.platformStats || {};
      const cur = {
        lcSolved: safeNum(s.leetcode?.totalSolved),
        gfgSolved: safeNum(s.gfg?.totalSolved),
        ccSolved: safeNum(s.codechef?.totalSolved),
        cfSolved: safeNum(s.codeforces?.totalSolved),
        hrBadges: safeNum(s.hackerrank?.badgesCount),
        lcContests: safeNum(s.leetcode?.contestsAttended),
        gfgContests: safeNum(s.gfg?.contestsAttended),
        ccContests: safeNum(s.codechef?.contestsAttended),
        cfContests: safeNum(s.codeforces?.contestsAttended),
        ghContribs: safeNum(s.github?.contributions),
        totalSolved: safeNum(p.totalProblemsSolved),
        totalContests: safeNum(p.totalContestsAttended),
      };
      const prevRow = lastByUser.get(String(p.userId));
      const prev = prevRow
        ? {
            lcSolved: safeNum(prevRow.lc_solved),
            gfgSolved: safeNum(prevRow.gfg_solved),
            ccSolved: safeNum(prevRow.cc_solved),
            cfSolved: safeNum(prevRow.cf_solved),
            hrBadges: safeNum(prevRow.hr_badges),
            lcContests: safeNum(prevRow.lc_contests),
            gfgContests: safeNum(prevRow.gfg_contests),
            ccContests: safeNum(prevRow.cc_contests),
            cfContests: safeNum(prevRow.cf_contests),
            ghContribs: safeNum(prevRow.gh_contribs),
            totalSolved: safeNum(prevRow.total_problems),
            totalContests: safeNum(prevRow.total_contests),
          }
        : null;

      for (const k of Object.keys(sumCur)) {
        sumCur[k] += cur[k];
        sumPrev[k] += prev ? prev[k] : 0;
      }

      const dProb = prev ? cur.totalSolved - prev.totalSolved : 0;
      const dCont = prev ? cur.totalContests - prev.totalContests : 0;
      const dBadges = prev ? cur.hrBadges - prev.hrBadges : 0;
      const activityScore = hasBaseline ? dProb + dCont + dBadges : cur.totalSolved + cur.totalContests + cur.hrBadges;

      if (hasBaseline) {
        if (dProb > 0 || dCont > 0 || dBadges > 0) {
          activeStudents += 1;
          improved += 1;
        } else if (dProb < 0 || dCont < 0 || dBadges < 0) {
          declined += 1;
        }
        problemsAdded += Math.max(0, dProb);
        contestsAdded += Math.max(0, dCont);
      } else if (cur.totalSolved > 0 || cur.totalContests > 0 || cur.hrBadges > 0) {
        activeStudents += 1;
      }

      if (activityScore > 0 || cur.totalSolved > 0) {
        performers.push({
          userId: p.userId,
          rollNumber: p.rollNumber || '',
          fullName: p.fullName,
          branch: p.branch || '',
          year: p.year || null,
          section: p.section || '',
          problemsDelta: hasBaseline ? dProb : cur.totalSolved,
          contestsDelta: hasBaseline ? dCont : cur.totalContests,
          badgesDelta: hasBaseline ? dBadges : cur.hrBadges,
          activityScore,
        });
      }
    }

    performers.sort((a, b) => b.activityScore - a.activityScore || b.problemsDelta - a.problemsDelta || String(a.rollNumber).localeCompare(String(b.rollNumber)));

    const growthRow = (label, key) => ({
      platform: label,
      lastWeek: sumPrev[key],
      thisWeek: sumCur[key],
      growth: hasBaseline ? sumCur[key] - sumPrev[key] : 0,
    });

    return {
      thisWeek: { start: thisKey, end: isoDate(thisEnd) },
      lastWeek: { start: lastKey, end: isoDate(lastEnd) },
      hasBaseline,
      summary: {
        studentsInScope: scoped.length,
        studentsActive: activeStudents,
        problemsAdded,
        contestsAdded,
        studentsImproved: improved,
        studentsDeclined: declined,
      },
      problemGrowth: [
        growthRow('LeetCode', 'lcSolved'),
        growthRow('GeeksforGeeks', 'gfgSolved'),
        growthRow('CodeChef', 'ccSolved'),
        growthRow('Codeforces', 'cfSolved'),
        growthRow('HackerRank Badges', 'hrBadges'),
        growthRow('GitHub Contributions', 'ghContribs'),
      ],
      contestGrowth: [
        growthRow('LeetCode', 'lcContests'),
        growthRow('CodeChef', 'ccContests'),
        growthRow('Codeforces', 'cfContests'),
        growthRow('GeeksforGeeks', 'gfgContests'),
      ],
      topPerformers: performers.slice(0, 10).map((item, idx) => ({ rank: idx + 1, ...item })),
    };
  }

  async function getPlatformStats({ branch = '', year = '', semester = '', section = '', platform = 'all' } = {}) {
    const profiles = await ProfileModel.find();
    const scoped = filterProfiles(profiles, { branch, year, semester, section });
    const count = scoped.length;
    const denom = Math.max(1, count);

    const buildPlatform = (key, name) => {
      let active = 0;
      let totalSolved = 0;
      let totalContests = 0;
      let school = 0;
      let basic = 0;
      let easy = 0;
      let medium = 0;
      let hard = 0;
      let stars = 0;
      let badges = 0;
      let repos = 0;
      let contributions = 0;
      let codingScore = 0;
      let ratingSum = 0;
      let ratingCount = 0;

      for (const p of scoped) {
        const s = p.platformStats?.[key] || {};
        if (p[`${key}Handle`]) active += 1;
        totalSolved += safeNum(s.totalSolved);
        totalContests += safeNum(s.contestsAttended);
        school += safeNum(s.schoolSolved);
        basic += safeNum(s.basicSolved);
        easy += safeNum(s.easySolved);
        medium += safeNum(s.mediumSolved);
        hard += safeNum(s.hardSolved);
        stars += safeNum(s.stars);
        badges += safeNum(s.badgesCount);
        repos += safeNum(s.repos);
        contributions += safeNum(s.contributions);
        codingScore += safeNum(s.codingScore);
        if (safeNum(s.currentRating) > 0) {
          ratingSum += safeNum(s.currentRating);
          ratingCount += 1;
        }
      }

      return {
        key,
        name,
        active,
        totalSolved,
        totalContests,
        avgSolved: Math.round((totalSolved / denom) * 100) / 100,
        avgRating: ratingCount ? Math.round(ratingSum / ratingCount) : 0,
        school,
        basic,
        easy,
        medium,
        hard,
        stars,
        badges,
        repos,
        contributions,
        codingScore,
      };
    };

    const defs = [
      ['leetcode', 'LeetCode'],
      ['gfg', 'GeeksforGeeks'],
      ['codechef', 'CodeChef'],
      ['codeforces', 'Codeforces'],
      ['hackerrank', 'HackerRank'],
      ['github', 'GitHub'],
      ['atcoder', 'AtCoder'],
      ['codewars', 'Codewars'],
    ];

    const allStats = defs.map(([k, n]) => buildPlatform(k, n));
    const selected = platform && platform !== 'all'
      ? allStats.filter(x => x.key === platform)
      : allStats;

    return {
      totalStudents: count,
      platforms: selected,
      activeSummary: Object.fromEntries(allStats.map(x => [x.key, x.active])),
    };
  }

  async function getDashboardAnalytics({ branch = '' } = {}) {
    const profiles = await ProfileModel.find();
    const scoped = filterProfiles(profiles, { branch });
    const [platformStats, contactRes, placement] = await Promise.all([
      getPlatformStats({ branch }),
      pool.query(
        branch
          ? `select count(*)::int as open_cnt from public.contact_requests where status <> 'RESOLVED' and upper(branch) = $1`
          : `select count(*)::int as open_cnt from public.contact_requests where status <> 'RESOLVED'`,
        branch ? [String(branch).trim().toUpperCase()] : []
      ),
      evaluatePlacement({ branch }),
    ]);

    const deptCounts = {};
    const sectionCounts = {};
    const yearCounts = {};
    let totalSolved = 0;
    let totalContests = 0;
    let avgScoreSum = 0;

    for (const p of scoped) {
      const b = p.branch || 'UNASSIGNED';
      deptCounts[b] = (deptCounts[b] || 0) + 1;
      const sec = p.section || '—';
      sectionCounts[sec] = (sectionCounts[sec] || 0) + 1;
      const yr = p.year ? `Year ${p.year}` : 'Unset';
      yearCounts[yr] = (yearCounts[yr] || 0) + 1;
      totalSolved += safeNum(p.totalProblemsSolved);
      totalContests += safeNum(p.totalContestsAttended);
      avgScoreSum += safeNum(p.skillScore);
    }

    const topStudents = [...scoped]
      .filter(p => ALL_PLATFORMS.some(pl => Boolean(p[`${pl}Handle`])))
      .sort((a, b) => safeNum(b.skillScore) - safeNum(a.skillScore))
      .slice(0, 8)
      .map(p => ({
        userId: p.userId,
        rollNumber: p.rollNumber || '',
        fullName: p.fullName,
        branch: p.branch || '',
        section: p.section || '',
        skillScore: safeNum(p.skillScore),
        totalProblemsSolved: safeNum(p.totalProblemsSolved),
      }));

    return {
      totalStudents: scoped.length,
      totalSolved,
      totalContests,
      avgScore: scoped.length ? Math.round((avgScoreSum / scoped.length) * 10) / 10 : 0,
      eligibleCount: placement.eligibleCount,
      openRequests: Number(contactRes.rows[0]?.open_cnt || 0),
      deptCounts,
      sectionCounts,
      yearCounts,
      platformBreakdown: platformStats.platforms,
      topStudents,
    };
  }

  async function createContactRequest(user, body = {}) {
    const subject = cleanStr(body.subject, 140);
    const message = cleanStr(body.message, 1500);
    const category = normalizeRequestCategory(body.category);
    if (subject.length < 3) throw new AppError(400, 'Enter a subject (at least 3 characters).');
    if (message.length < 5) throw new AppError(400, 'Enter your message (at least 5 characters).');
    const profile = user?._id ? await ProfileModel.findOne({ userId: String(user._id) }) : null;
    const id = crypto.randomUUID();
    const res = await pool.query(
      `insert into public.contact_requests
         (id, user_id, roll_number, full_name, email, branch, section, category, subject, message, status)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'OPEN')
       returning *`,
      [
        id,
        user?._id ? String(user._id) : null,
        profile?.rollNumber || user?.rollNumber || null,
        profile?.fullName || user?.fullName || cleanStr(body.fullName, 120) || 'Student',
        profile?.email || user?.email || cleanStr(body.email, 200) || null,
        profile?.branch || user?.branch || null,
        profile?.section || null,
        category,
        subject,
        message,
      ]
    );
    return rowToRequest(res.rows[0]);
  }

  function rowToRequest(r) {
    return {
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      rollNumber: r.roll_number || '',
      fullName: r.full_name,
      email: r.email || '',
      branch: r.branch || '',
      section: r.section || '',
      category: normalizeRequestCategory(r.category),
      subject: r.subject,
      message: r.message,
      status: r.status,
      adminNote: r.admin_note || '',
      resolvedBy: r.resolved_by || '',
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
    };
  }

  async function listContactRequests({ branch = '', status = '', category = '', userId = '' } = {}) {
    const conds = [];
    const vals = [];
    if (branch) {
      vals.push(String(branch).trim().toUpperCase());
      conds.push(`upper(branch) = $${vals.length}`);
    }
    if (status && ['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(String(status).toUpperCase())) {
      vals.push(String(status).toUpperCase());
      conds.push(`status = $${vals.length}`);
    }
    if (category) {
      const cat = String(category).trim().toUpperCase();
      if (REQUEST_CATEGORIES.includes(cat)) {
        vals.push(cat);
        conds.push(`upper(coalesce(category, 'GENERAL')) = $${vals.length}`);
      }
    }
    if (userId) {
      vals.push(String(userId));
      conds.push(`user_id = $${vals.length}`);
    }
    const where = conds.length ? `where ${conds.join(' and ')}` : '';
    const res = await pool.query(
      `select * from public.contact_requests ${where} order by created_at desc`,
      vals
    );
    return res.rows.map(rowToRequest);
  }

  async function updateContactRequest(id, actor, { status, adminNote }, { branch = '' } = {}) {
    const curRes = await pool.query(`select * from public.contact_requests where id = $1 limit 1`, [String(id)]);
    const cur = curRes.rows[0];
    if (!cur) throw new AppError(404, 'Contact request not found.');
    if (branch && String(cur.branch || '').toUpperCase() !== String(branch).toUpperCase()) {
      throw new AppError(403, 'Access denied. Request belongs to another branch.');
    }
    const nextStatus = status && ['OPEN', 'IN_PROGRESS', 'RESOLVED'].includes(String(status).toUpperCase())
      ? String(status).toUpperCase()
      : cur.status;
    const nextNote = adminNote !== undefined ? cleanStr(adminNote, 1000) : cur.admin_note;
    const resolvedBy = nextStatus === 'RESOLVED' ? (actor?.email || actor?.fullName || 'staff') : cur.resolved_by;
    const upd = await pool.query(
      `update public.contact_requests
          set status = $1, admin_note = $2, resolved_by = $3, updated_at = now()
        where id = $4
        returning *`,
      [nextStatus, nextNote, resolvedBy, String(id)]
    );
    return rowToRequest(upd.rows[0]);
  }

  async function promoteSemester({ fromSemester, toSemester, branch = '', section = '', dryRun = false } = {}) {
    const fromSem = Number(fromSemester);
    const toSem = Number(toSemester);
    if (!Number.isInteger(fromSem) || fromSem < 1 || fromSem > 8) {
      throw new AppError(400, 'Select a valid source semester (1 to 8).');
    }
    if (!Number.isInteger(toSem) || toSem < 1 || toSem > 8) {
      throw new AppError(400, 'Select a valid target semester (1 to 8).');
    }
    if (fromSem === toSem) {
      throw new AppError(400, 'Source and target semesters must be different.');
    }

    const profiles = await ProfileModel.find();
    const matched = filterProfiles(profiles, { branch, section }).filter(p => effectiveSemester(p) === fromSem);
    const nextYear = Math.min(4, Math.ceil(toSem / 2));

    if (dryRun) {
      return { fromSemester: fromSem, toSemester: toSem, nextYear, matchedCount: matched.length, promotedCount: 0 };
    }

    const targetIds = matched.map(p => String(p.userId));
    for (const p of matched) {
      p.semester = toSem;
      p.year = nextYear;
    }
    if (targetIds.length > 0) {
      await pool.query(
        `update public.student_profiles
            set semester = $1, year = $2, updated_at = now()
          where user_id = any($3::text[])`,
        [toSem, nextYear, targetIds]
      );
    }

    return { fromSemester: fromSem, toSemester: toSem, nextYear, matchedCount: matched.length, promotedCount: matched.length };
  }

  async function updateStudentAcademic(userId, body = {}) {
    const profile = await ProfileModel.findOne({ userId: String(userId) });
    if (!profile) throw new AppError(404, 'Student not found.');
    const user = await UserModel.findById(String(userId));

    const nextName = cleanStr(body.fullName, 120);
    if (nextName.length >= 2) profile.fullName = nextName;
    if (body.branch !== undefined) profile.branch = cleanStr(body.branch, 30).toUpperCase() || null;
    if (body.section !== undefined) profile.section = cleanStr(body.section, 10).toUpperCase() || null;
    if (body.email !== undefined) {
      const em = cleanStr(body.email, 254).toLowerCase();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new AppError(400, 'Enter a valid email address.');
      if (em) profile.email = em;
    }
    if (body.year !== undefined && body.year !== '' && body.year !== null) {
      const yr = Number(body.year);
      if (!Number.isInteger(yr) || yr < 1 || yr > 4) throw new AppError(400, 'Year must be 1 to 4.');
      profile.year = yr;
    }
    if (body.semester !== undefined && body.semester !== '' && body.semester !== null) {
      const sem = Number(body.semester);
      if (!Number.isInteger(sem) || sem < 1 || sem > 8) throw new AppError(400, 'Semester must be 1 to 8.');
      profile.semester = sem;
      profile.year = Math.min(4, Math.ceil(sem / 2));
    }
    if (body.cgpa !== undefined) {
      if (body.cgpa === '' || body.cgpa === null) {
        profile.cgpa = null;
      } else {
        const g = Number(body.cgpa);
        if (!Number.isFinite(g) || g < 0 || g > 10) {
          throw new AppError(400, 'CGPA must be between 0 and 10.');
        }
        profile.cgpa = Math.round(g * 100 + 1e-9) / 100;
      }
    }

    await profile.save();
    if (user) {
      user.fullName = profile.fullName;
      user.branch = profile.branch;
      if (profile.email) user.email = profile.email;
      await user.save();
    }
    return typeof profile.toObject === 'function' ? profile.toObject() : profile;
  }

  async function deleteStudent(userId) {
    const uid = String(userId);
    const res = await pool.query(`delete from public.users where id = $1 and role = 'STUDENT' returning id, roll_number`, [uid]);
    if (!res.rowCount) throw new AppError(404, 'Student not found.');
    return { deletedUserId: uid, rollNumber: res.rows[0].roll_number };
  }

  async function createStaffAccount({ fullName, email, password, branch, role }) {
    const allowedRoles = ['HOD', 'DEPUTY_HOD', 'FACULTY'];
    const targetRole = String(role || '').trim().toUpperCase();
    if (!allowedRoles.includes(targetRole)) {
      throw new AppError(400, 'Invalid staff role.');
    }
    const cleanName = cleanStr(fullName, 120);
    if (cleanName.length < 2) throw new AppError(400, 'Enter full name.');
    const cleanEmail = cleanStr(email, 254).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new AppError(400, 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
      throw new AppError(400, 'Password must be at least 8 characters.');
    }
    const cleanBranch = cleanStr(branch, 30).toUpperCase();
    if (!cleanBranch) throw new AppError(400, 'Select a department / branch.');
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      const created = await UserModel.create({
        fullName: cleanName,
        email: cleanEmail,
        passwordHash,
        branch: cleanBranch,
        role: targetRole,
        status: 'ACTIVE',
        credentialVersion: crypto.randomUUID(),
      });
      return created.toSafeJSON();
    } catch (err) {
      if (err?.code === 11000 || err?.code === '23505') {
        throw new AppError(409, 'An account with this email already exists.');
      }
      throw err;
    }
  }

  async function listStaffAccounts() {
    const res = await pool.query(
      `select id, email, full_name, branch, role, status, created_at
         from public.users
        where role in ('HOD', 'DEPUTY_HOD', 'FACULTY')
        order by role asc, branch asc, full_name asc`
    );
    return res.rows.map(r => ({
      id: String(r.id),
      email: r.email,
      fullName: r.full_name,
      branch: r.branch || '',
      role: r.role,
      status: r.status,
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : null,
    }));
  }

  async function resetAnyUserPassword(identifier, newPassword) {
    if (typeof newPassword !== 'string' || newPassword.length < 8 || Buffer.byteLength(newPassword, 'utf8') > 72) {
      throw new AppError(400, 'Password must be at least 8 characters.');
    }
    const raw = cleanStr(identifier, 200);
    if (!raw) throw new AppError(400, 'Enter email or roll number.');
    const user = raw.includes('@')
      ? await UserModel.findOne({ email: raw.toLowerCase() })
      : await UserModel.findOne({ rollNumber: raw.toUpperCase() });
    if (!user) throw new AppError(404, `No account found for "${raw}".`);
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.credentialVersion = crypto.randomUUID();
    await user.save();
    await RefreshTokenModel.deleteMany({ userId: String(user._id) });
    return { id: String(user._id), email: user.email, rollNumber: user.rollNumber, role: user.role };
  }

  async function buildWeeklyWorkbook(filters = {}) {
    const wData = await getWeeklyReport(filters);
    const wb = XLSX.utils.book_new();
    const summaryRows = [
      { Metric: 'This Week', Value: `${wData.thisWeek.start} to ${wData.thisWeek.end}` },
      { Metric: 'Last Week', Value: `${wData.lastWeek.start} to ${wData.lastWeek.end}` },
      { Metric: 'Students In Scope', Value: wData.summary.studentsInScope },
      { Metric: 'Students Active', Value: wData.summary.studentsActive },
      { Metric: 'Problems Added', Value: wData.summary.problemsAdded },
      { Metric: 'Contests Added', Value: wData.summary.contestsAdded },
      { Metric: 'Students Improved', Value: wData.summary.studentsImproved },
      { Metric: 'Students Declined', Value: wData.summary.studentsDeclined },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Summary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wData.problemGrowth || []), 'Platform Growth');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wData.contestGrowth || []), 'Contest Growth');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wData.topPerformers || []), 'Top 10 Performers');
    return {
      weekStart: wData.thisWeek.start,
      buffer: XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }),
    };
  }

  async function syncAllConnectedStudents({ limit = 50 } = {}) {
    const profiles = await ProfileModel.find();
    const connected = profiles.filter(p => ALL_PLATFORMS.some(pl => Boolean(p[`${pl}Handle`])));
    const cfg = await getGradingConfig();

    const [achRes, projRes] = await Promise.all([
      pool.query(
        `select user_id,
                count(*) filter (where position = 'Merit' and category <> 'CERTIFICATION') as merit_count,
                count(*) filter (where position = 'Participation' and category <> 'CERTIFICATION') as participation_count,
                count(*) filter (where category = 'CERTIFICATION') as certification_count
           from public.student_achievements
          group by user_id`
      ),
      pool.query(`select user_id, count(*) as projects_count from public.student_projects group by user_id`),
    ]);
    const countsByUser = new Map();
    for (const r of achRes.rows) {
      countsByUser.set(String(r.user_id), {
        meritCount: Number(r.merit_count || 0),
        participationCount: Number(r.participation_count || 0),
        certificationCount: Number(r.certification_count || 0),
        projectsCount: 0,
      });
    }
    for (const r of projRes.rows) {
      const uid = String(r.user_id);
      const cur = countsByUser.get(uid) || { meritCount: 0, participationCount: 0, certificationCount: 0, projectsCount: 0 };
      cur.projectsCount = Number(r.projects_count || 0);
      countsByUser.set(uid, cur);
    }

    const batch = connected.slice(0, Math.max(1, limit));
    let syncedStudents = 0;
    let warningCount = 0;

    if (fetcher) {
      for (const profile of batch) {
        const nextStats = { ...(profile.platformStats || {}) };
        const allContests = [];
        const allCertificates = [];
        const linkedSyncPlatforms = AUTO_SYNC_PLATFORMS.filter(pl => Boolean(profile[`${pl}Handle`]));

        const settled = await Promise.allSettled(
          linkedSyncPlatforms.map(async pl => {
            const handle = profile[`${pl}Handle`];
            const res = await fetcher.fetch(pl, handle);
            return { pl, handle, res };
          })
        );

        for (const item of settled) {
          if (item.status !== 'fulfilled') {
            warningCount += 1;
            continue;
          }
          const { pl, handle, res } = item.value;
          const { stats, contests, certificates = [] } = res;
          const existing = nextStats[pl];
          if (stats.status === 'ERROR') warningCount += 1;
          if (
            stats.status === 'ERROR' &&
            existing &&
            existing.status === 'SYNCED' &&
            existing.handle &&
            existing.handle.toLowerCase() === handle.toLowerCase()
          ) {
            nextStats[pl] = { ...existing, status: 'ERROR', errorMessage: stats.errorMessage };
            allContests.push(...(profile.contests || []).filter(c => c.platform === pl));
          } else {
            nextStats[pl] = stats;
            allContests.push(...contests);
            if (certificates.length) allCertificates.push(...certificates);
          }
        }
        allContests.sort((a, b) => new Date(b.contestDate || 0) - new Date(a.contestDate || 0));
        profile.platformStats = nextStats;
        profile.contests = allContests;
        profile.lastSyncedAt = new Date();
        const c = countsByUser.get(String(profile.userId)) || { meritCount: 0, participationCount: 0, certificationCount: 0, projectsCount: 0 };
        if (allCertificates.length && showcaseService?.syncPlatformCertificates) {
          try {
            const { insertedCount } = await showcaseService.syncPlatformCertificates(profile.userId, allCertificates, { recalculate: false });
            if (insertedCount > 0) c.certificationCount += insertedCount;
          } catch { /* non-fatal: keep platform stats synced even if cert insert fails */ }
        }
        recalculateSkillScore(profile, c, cfg);
        await profile.save();
        syncedStudents += 1;
      }
    } else {
      for (const profile of batch) {
        const c = countsByUser.get(String(profile.userId)) || { meritCount: 0, participationCount: 0, certificationCount: 0, projectsCount: 0 };
        recalculateSkillScore(profile, c, cfg);
        await profile.save();
        syncedStudents += 1;
      }
    }

    const snapshot = await captureWeeklySnapshot();
    return {
      totalConnected: connected.length,
      syncedStudents,
      warningCount,
      weekStart: snapshot.weekStart,
      capturedStudents: snapshot.capturedStudents,
    };
  }

  return {
    listDepartments,
    addDepartment,
    deleteDepartment,
    getGradingConfig,
    saveGradingConfig,
    getPlacementCriteria,
    savePlacementCriteria,
    saveBranchPlacementCriteria,
    resetBranchPlacementCriteria,
    evaluatePlacement,
    captureWeeklySnapshot,
    syncAllConnectedStudents,
    getWeeklyReport,
    buildWeeklyWorkbook,
    getPlatformStats,
    getDashboardAnalytics,
    createContactRequest,
    listContactRequests,
    updateContactRequest,
    promoteSemester,
    updateStudentAcademic,
    deleteStudent,
    createStaffAccount,
    listStaffAccounts,
    resetAnyUserPassword,
    showcaseService,
  };
}
