import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/auth.js';
import { ALL_PLATFORMS } from '../models/StudentProfile.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function summarizeProfiles(profiles) {
  const sectionCounts = {};
  let connected = 0;
  let totalSolved = 0;
  let totalContests = 0;
  let topScore = 0;

  for (const p of profiles) {
    const sec = p.section || 'Unassigned';
    sectionCounts[sec] = (sectionCounts[sec] || 0) + 1;
    const handlesCount = ALL_PLATFORMS.filter(pl => Boolean(p[`${pl}Handle`])).length;
    if (handlesCount > 0) connected += 1;
    totalSolved += p.totalProblemsSolved || 0;
    totalContests += p.totalContestsAttended || 0;
    if ((p.skillScore || 0) > topScore) topScore = p.skillScore || 0;
  }

  return {
    totalStudents: profiles.length,
    connectedStudents: connected,
    unconnectedStudents: profiles.length - connected,
    totalProblemsSolved: totalSolved,
    totalContestsAttended: totalContests,
    topSkillScore: topScore,
    sectionCounts,
  };
}

function toRosterRow(p) {
  return {
    userId: p.userId,
    rollNumber: p.rollNumber || '',
    fullName: p.fullName,
    email: p.email,
    branch: p.branch || '',
    section: p.section || '',
    year: p.year || '',
    skillScore: p.skillScore || 0,
    totalProblemsSolved: p.totalProblemsSolved || 0,
    totalContestsAttended: p.totalContestsAttended || 0,
    consistencyStreak: p.consistencyStreak || 0,
    leetcodeRating: p.platformStats?.leetcode?.currentRating || 0,
    codechefRating: p.platformStats?.codechef?.currentRating || 0,
    codeforcesRating: p.platformStats?.codeforces?.currentRating || 0,
    githubContributions: p.platformStats?.github?.contributions || 0,
    connectedCount: ALL_PLATFORMS.filter(pl => Boolean(p[`${pl}Handle`])).length,
    lastSyncedAt: p.lastSyncedAt || null,
  };
}

export function createHodRouter({ authMiddleware, ProfileModel, showcaseService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('HOD'));

  router.get('/dashboard', (req, res) => {
    res.json({ user: req.user.toSafeJSON(), role: 'HOD', branch: req.user.branch || null });
  });

  if (ProfileModel) {
    router.get(
      '/students',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) {
          throw new AppError(403, 'No branch is assigned to your HOD account. Contact Admin.');
        }

        const sectionFilter = String(req.query.section || '').trim().toUpperCase();
        const q = String(req.query.q || '').trim().toLowerCase();

        // Strictly scoped to this HOD's assigned branch ONLY!
        const branchProfiles = await ProfileModel.find({ branch: new RegExp(`^${branch}$`, 'i') }).sort({ skillScore: -1 });
        const summary = summarizeProfiles(branchProfiles);

        const countsMap = showcaseService?.getCountsMap ? await showcaseService.getCountsMap() : new Map();
        const filtered = branchProfiles
          .filter(p => !sectionFilter || (p.section || '').toUpperCase() === sectionFilter)
          .filter(
            p =>
              !q ||
              [p.rollNumber, p.fullName, p.section].some(v => String(v || '').toLowerCase().includes(q))
          )
          .map(p => {
            const c = countsMap.get(String(p.userId)) || { achievementsCount: 0, certificatesCount: 0, projectsCount: 0 };
            return { ...toRosterRow(p), ...c };
          });

        res.json({
          branch,
          summary,
          sections: Object.keys(summary.sectionCounts).sort(),
          students: filtered,
        });
      })
    );

    router.get(
      '/students/export',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch assigned.');
        const branchProfiles = await ProfileModel.find({ branch: new RegExp(`^${branch}$`, 'i') }).sort({ rollNumber: 1 });
        const header = ['Roll No', 'Full Name', 'Branch', 'Section', 'Year', 'Score', 'Solved', 'Contests', 'Streak', 'LC Rating', 'CC Rating', 'CF Rating', 'GitHub Contribs', 'Connected Platforms'];
        const lines = [
          header.join(','),
          ...branchProfiles.map(p => {
            const r = toRosterRow(p);
            const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
            return [r.rollNumber, r.fullName, r.branch, r.section, r.year, r.skillScore, r.totalProblemsSolved, r.totalContestsAttended, r.consistencyStreak, r.leetcodeRating, r.codechefRating, r.codeforcesRating, r.githubContributions, r.connectedCount].map(esc).join(',');
          }),
        ];
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="rvrjc-${branch.toLowerCase()}-students.csv"`);
        res.send(lines.join('\n'));
      })
    );

    router.get(
      '/students/:userId',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const profile = await ProfileModel.findOne({ userId: req.params.userId });
        if (!profile) throw new AppError(404, 'Student not found.');
        if (String(profile.branch || '').trim().toUpperCase() !== branch) {
          throw new AppError(403, 'Access denied. Student belongs to another branch.');
        }
        const plain = typeof profile.toObject === 'function' ? profile.toObject() : profile;
        const showcase = showcaseService ? await showcaseService.getStudentShowcase(plain.userId) : { projects: [], achievements: [] };
        res.json({ student: plain, ...showcase });
      })
    );
  }

  return router;
}

export function createAdminRouter({ authService, adminStudentService, authMiddleware, UserModel, ProfileModel, showcaseService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('ADMIN'));

  router.get('/dashboard', (req, res) => {
    res.json({ user: req.user.toSafeJSON(), role: 'ADMIN' });
  });

  router.get(
    '/overview',
    asyncHandler(async (_req, res) => {
      const profiles = ProfileModel ? await ProfileModel.find() : [];
      const hods = UserModel ? await UserModel.find({ role: 'HOD' }, { fullName: 1, email: 1, branch: 1, status: 1, createdAt: 1 }) : [];

      const byBranch = {};
      for (const p of profiles) {
        const b = (p.branch || 'UNASSIGNED').toUpperCase();
        if (!byBranch[b]) {
          byBranch[b] = { branch: b, totalStudents: 0, connectedStudents: 0, totalSolved: 0, sections: {} };
        }
        byBranch[b].totalStudents += 1;
        if (ALL_PLATFORMS.some(pl => Boolean(p[`${pl}Handle`]))) byBranch[b].connectedStudents += 1;
        byBranch[b].totalSolved += p.totalProblemsSolved || 0;
        const sec = p.section || '—';
        byBranch[b].sections[sec] = (byBranch[b].sections[sec] || 0) + 1;
      }

      const branches = Object.values(byBranch)
        .sort((a, b) => a.branch.localeCompare(b.branch))
        .map(b => ({
          ...b,
          hods: hods.filter(h => (h.branch || '').toUpperCase() === b.branch).map(h => h.toSafeJSON()),
        }));

      res.json({
        totalStudents: profiles.length,
        totalHods: hods.length,
        connectedStudents: profiles.filter(p => ALL_PLATFORMS.some(pl => Boolean(p[`${pl}Handle`]))).length,
        branches,
        hods: hods.map(h => h.toSafeJSON()),
      });
    })
  );

  router.get(
    '/analytics',
    asyncHandler(async (_req, res) => {
      const [profiles, hods, countsMap] = await Promise.all([
        ProfileModel ? ProfileModel.find() : [],
        UserModel ? UserModel.find({ role: 'HOD' }, { fullName: 1, email: 1, branch: 1, status: 1, createdAt: 1 }) : [],
        showcaseService?.getCountsMap ? showcaseService.getCountsMap() : new Map(),
      ]);

      const byBranch = {};
      const byYear = {};
      const bySection = {};
      let totalSolved = 0;
      let totalContests = 0;
      let activeStudents = 0;
      let totalAchievements = 0;
      let totalCertificates = 0;
      let totalProjects = 0;

      const platformMap = Object.fromEntries(
        ALL_PLATFORMS.map(key => [key, {
          key,
          linked: 0,
          synced: 0,
          pending: 0,
          errors: 0,
          totalSolved: 0,
          totalContests: 0,
          ratingSum: 0,
          ratingCount: 0,
          totalContributions: 0,
          totalRepos: 0,
          totalBadges: 0,
          totalStars: 0,
        }])
      );

      const students = [];

      for (const p of profiles) {
        const b = (p.branch || 'UNASSIGNED').toUpperCase();
        const sec = (p.section || '—').toUpperCase();
        const yr = p.year ? Number(p.year) : 0;
        const connectedCount = ALL_PLATFORMS.filter(pl => Boolean(p[`${pl}Handle`])).length;
        const solved = Number(p.totalProblemsSolved || 0);
        const contests = Number(p.totalContestsAttended || 0);
        const score = Number(p.skillScore || 0);
        const sc = countsMap.get(String(p.userId)) || { achievementsCount: 0, certificatesCount: 0, projectsCount: 0 };

        if (connectedCount > 0) activeStudents += 1;
        totalSolved += solved;
        totalContests += contests;
        totalAchievements += sc.achievementsCount;
        totalCertificates += sc.certificatesCount;
        totalProjects += sc.projectsCount;

        if (!byBranch[b]) {
          byBranch[b] = {
            branch: b,
            totalStudents: 0,
            connectedStudents: 0,
            totalSolved: 0,
            totalContests: 0,
            scoreSum: 0,
            sections: {},
          };
        }
        byBranch[b].totalStudents += 1;
        if (connectedCount > 0) byBranch[b].connectedStudents += 1;
        byBranch[b].totalSolved += solved;
        byBranch[b].totalContests += contests;
        byBranch[b].scoreSum += score;
        byBranch[b].sections[sec] = (byBranch[b].sections[sec] || 0) + 1;

        const yrKey = yr > 0 ? String(yr) : 'Unset';
        byYear[yrKey] = (byYear[yrKey] || 0) + 1;
        bySection[sec] = (bySection[sec] || 0) + 1;

        for (const pl of ALL_PLATFORMS) {
          if (!p[`${pl}Handle`]) continue;
          const bucket = platformMap[pl];
          const st = p.platformStats?.[pl] || {};
          const status = String(st.status || 'PENDING').toUpperCase();
          bucket.linked += 1;
          if (status === 'SYNCED' || status === 'LINKED') bucket.synced += 1;
          else if (status === 'ERROR') bucket.errors += 1;
          else bucket.pending += 1;

          bucket.totalSolved += Number(st.totalSolved || 0);
          bucket.totalContests += Number(st.contestsAttended || 0);
          const rating = Number(st.currentRating || 0);
          if (rating > 0) {
            bucket.ratingSum += rating;
            bucket.ratingCount += 1;
          }
          bucket.totalContributions += Number(st.contributions || 0);
          bucket.totalRepos += Number(st.repos || 0);
          bucket.totalBadges += Number(st.badgesCount || 0);
          bucket.totalStars += Number(st.stars || 0);
        }

        students.push({
          userId: String(p.userId),
          rollNumber: p.rollNumber || '',
          fullName: p.fullName,
          email: p.email,
          branch: p.branch || '',
          section: p.section || '',
          year: yr > 0 ? yr : null,
          skillScore: score,
          totalProblemsSolved: solved,
          totalContestsAttended: contests,
          consistencyStreak: Number(p.consistencyStreak || 0),
          connectedCount,
          scoreBreakdown: p.scoreBreakdown || {},
          achievementsCount: sc.achievementsCount,
          certificatesCount: sc.certificatesCount,
          projectsCount: sc.projectsCount,
        });
      }

      students.sort((a, b) => (b.skillScore - a.skillScore) || (b.totalProblemsSolved - a.totalProblemsSolved) || a.rollNumber.localeCompare(b.rollNumber));

      const branches = Object.values(byBranch)
        .sort((a, b) => b.totalStudents - a.totalStudents || a.branch.localeCompare(b.branch))
        .map(b => ({
          branch: b.branch,
          totalStudents: b.totalStudents,
          connectedStudents: b.connectedStudents,
          totalSolved: b.totalSolved,
          totalContests: b.totalContests,
          avgScore: b.totalStudents ? Math.round((b.scoreSum / b.totalStudents) * 10) / 10 : 0,
          sections: b.sections,
          hods: hods.filter(h => (h.branch || '').toUpperCase() === b.branch).map(h => h.toSafeJSON()),
        }));

      const platforms = Object.values(platformMap).map(pl => ({
        key: pl.key,
        linked: pl.linked,
        synced: pl.synced,
        pending: pl.pending,
        errors: pl.errors,
        totalSolved: pl.totalSolved,
        totalContests: pl.totalContests,
        avgRating: pl.ratingCount ? Math.round(pl.ratingSum / pl.ratingCount) : 0,
        totalContributions: pl.totalContributions,
        totalRepos: pl.totalRepos,
        totalBadges: pl.totalBadges,
        totalStars: pl.totalStars,
      }));

      res.json({
        generatedAt: new Date().toISOString(),
        kpis: {
          totalSolved,
          activeStudents,
          totalStudents: profiles.length,
          totalContests,
          activeHods: hods.length,
          totalAchievements,
          totalCertificates,
          totalProjects,
        },
        branches,
        years: Object.entries(byYear).sort(([a], [b]) => a.localeCompare(b)).map(([year, count]) => ({ year, count })),
        sections: Object.entries(bySection).sort(([a], [b]) => a.localeCompare(b)).map(([section, count]) => ({ section, count })),
        platforms,
        students,
      });
    })
  );

  router.post(
    '/hods',
    asyncHandler(async (req, res) => {
      const hod = await authService.createHod(req.body);
      res.status(201).json(hod);
    })
  );

  router.put(
    '/hods/:id/branch',
    asyncHandler(async (req, res) => {
      if (!UserModel) throw new AppError(500, 'User model unavailable.');
      const branch = String(req.body?.branch || '').trim().toUpperCase();
      if (!branch) throw new AppError(400, 'Select a branch.');
      const hod = await UserModel.findOne({ _id: req.params.id, role: 'HOD' });
      if (!hod) throw new AppError(404, 'HOD account not found.');
      hod.branch = branch;
      await hod.save();
      res.json(hod.toSafeJSON());
    })
  );

  if (adminStudentService) {
    router.get(
      '/students',
      asyncHandler(async (req, res) => {
        const [rawStudents, countsMap] = await Promise.all([
          adminStudentService.listStudents(req.query),
          showcaseService?.getCountsMap ? showcaseService.getCountsMap() : Promise.resolve(new Map()),
        ]);
        const students = rawStudents.map(s => {
          const c = countsMap.get(String(s.userId)) || { achievementsCount: 0, certificatesCount: 0, projectsCount: 0 };
          return { ...s, ...c };
        });
        res.json({ students, total: students.length });
      })
    );

    router.get(
      '/students/template',
      asyncHandler(async (_req, res) => {
        const buf = await adminStudentService.buildTemplateWorkbook();
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="rvrjc-students-template.xlsx"');
        res.send(buf);
      })
    );

    router.get(
      '/students/:userId',
      asyncHandler(async (req, res) => {
        if (!ProfileModel) throw new AppError(500, 'Profile model unavailable.');
        const profile = await ProfileModel.findOne({ userId: req.params.userId });
        if (!profile) throw new AppError(404, 'Student not found.');
        const plain = typeof profile.toObject === 'function' ? profile.toObject() : profile;
        const showcase = showcaseService ? await showcaseService.getStudentShowcase(plain.userId) : { projects: [], achievements: [] };
        res.json({ student: plain, ...showcase });
      })
    );

    router.post(
      '/students/import',
      upload.single('file'),
      asyncHandler(async (req, res) => {
        const resetPasswords = String(req.body?.resetPasswords || '').toLowerCase() === 'true';
        if (req.file?.buffer) {
          const result = await adminStudentService.importExcelBuffer(req.file.buffer, { resetPasswords });
          return res.json(result);
        }
        const rows = Array.isArray(req.body?.students) ? req.body.students : [];
        const result = await adminStudentService.upsertStudents(rows, { resetPasswords });
        return res.json(result);
      })
    );

    router.post(
      '/settings/default-password',
      asyncHandler(async (req, res) => {
        const result = await adminStudentService.updateDefaultPassword(req.user, req.body);
        res.json(result);
      })
    );

    router.post(
      '/students/:rollNumber/reset-password',
      asyncHandler(async (req, res) => {
        const result = await adminStudentService.resetStudentPassword(req.params.rollNumber, req.body?.newPassword);
        res.json(result);
      })
    );
  }

  return router;
}
