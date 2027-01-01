import { Router } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/auth.js';
import { ALL_PLATFORMS } from '../models/StudentProfile.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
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
    semester: p.semester || (p.year ? p.year * 2 - 1 : ''),
    cgpa: p.cgpa !== null && p.cgpa !== undefined ? Number(p.cgpa) : null,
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

export function createHodRouter({ authMiddleware, ProfileModel, showcaseService, managementService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('HOD', 'DEPUTY_HOD', 'FACULTY'));

  router.get('/dashboard', (req, res) => {
    res.json({ user: req.user.toSafeJSON(), role: req.user.role, branch: req.user.branch || null });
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
        const header = ['Roll No', 'Full Name', 'Branch', 'Section', 'Year', 'CGPA', 'Score', 'Solved', 'Contests', 'Streak', 'LC Rating', 'CC Rating', 'CF Rating', 'GitHub Contribs', 'Connected Platforms'];
        const lines = [
          header.join(','),
          ...branchProfiles.map(p => {
            const r = toRosterRow(p);
            const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
            return [r.rollNumber, r.fullName, r.branch, r.section, r.year, r.cgpa ?? '', r.skillScore, r.totalProblemsSolved, r.totalContestsAttended, r.consistencyStreak, r.leetcodeRating, r.codechefRating, r.codeforcesRating, r.githubContributions, r.connectedCount].map(esc).join(',');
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

  if (managementService) {
    router.get(
      '/analytics',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const data = await managementService.getDashboardAnalytics({ branch });
        res.json({ branch, ...data });
      })
    );

    router.get(
      '/platform-stats',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const data = await managementService.getPlatformStats({
          branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
          platform: req.query.platform,
        });
        res.json({ branch, ...data });
      })
    );

    router.get(
      '/weekly-progress',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const data = await managementService.getWeeklyReport({
          branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
        });
        res.json({ branch, ...data });
      })
    );

    router.get(
      '/weekly-progress/export',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const { weekStart, buffer } = await managementService.buildWeeklyWorkbook({
          branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
        });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="SkillKrama-Weekly-${branch}-${weekStart}.xlsx"`);
        res.send(buffer);
      })
    );

    router.get(
      '/placement',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const data = await managementService.evaluatePlacement({
          branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
          q: req.query.q,
        });
        res.json({ branch, ...data });
      })
    );

    router.put(
      '/placement/criteria',
      asyncHandler(async (req, res) => {
        if (!['HOD', 'DEPUTY_HOD'].includes(req.user.role)) {
          throw new AppError(403, 'Only HOD or Deputy HOD can update placement criteria.');
        }
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const criteria = await managementService.saveBranchPlacementCriteria(req.user, branch, req.body);
        res.json({ branch, criteria, isCustomCriteria: true });
      })
    );

    router.delete(
      '/placement/criteria',
      asyncHandler(async (req, res) => {
        if (!['HOD', 'DEPUTY_HOD'].includes(req.user.role)) {
          throw new AppError(403, 'Only HOD or Deputy HOD can reset placement criteria.');
        }
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const criteria = await managementService.resetBranchPlacementCriteria(req.user, branch);
        res.json({ branch, criteria, isCustomCriteria: false });
      })
    );

    router.get(
      '/contact-requests',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const requests = await managementService.listContactRequests({
          branch,
          status: req.query.status,
          category: req.query.category,
        });
        res.json({ branch, requests });
      })
    );

    router.put(
      '/contact-requests/:id',
      asyncHandler(async (req, res) => {
        const branch = String(req.user.branch || '').trim().toUpperCase();
        if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account.');
        const request = await managementService.updateContactRequest(req.params.id, req.user, req.body, { branch });
        res.json({ request });
      })
    );
  }

  return router;
}

export function createAdminRouter({ authService, adminStudentService, authMiddleware, UserModel, ProfileModel, showcaseService, managementService }) {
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

    router.post(
      '/students',
      asyncHandler(async (req, res) => {
        const b = req.body || {};
        const roll = String(b.rollNumber || '').trim().toUpperCase();
        if (!roll) throw new AppError(400, 'Roll number is required.');
        const result = await adminStudentService.upsertStudents([
          {
            'Roll No': roll,
            'Full Name': b.fullName || `Student ${roll}`,
            Branch: b.branch || '',
            Section: b.section || '',
            Year: b.year || '',
            CGPA: b.cgpa ?? '',
            Email: b.email || '',
          },
        ]);
        if (result.skipped?.length) {
          throw new AppError(400, result.skipped[0].reason || 'Could not create student.');
        }
        if (b.semester && managementService) {
          const profile = await ProfileModel.findOne({ rollNumber: new RegExp(`^${roll.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
          if (profile) {
            await managementService.updateStudentAcademic(profile.userId, { semester: b.semester });
          }
        }
        res.status(201).json(result);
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
          const result = await adminStudentService.importFileBuffer(req.file.buffer, {
            resetPasswords,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
          });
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

  if (managementService) {
    router.post(
      '/sync-data',
      asyncHandler(async (_req, res) => {
        const result = await managementService.syncAllConnectedStudents();
        res.json(result);
      })
    );

    router.get(
      '/analytics',
      asyncHandler(async (req, res) => {
        const data = await managementService.getDashboardAnalytics({ branch: req.query.branch });
        res.json(data);
      })
    );

    router.get(
      '/departments',
      asyncHandler(async (_req, res) => {
        const departments = await managementService.listDepartments();
        res.json({ departments });
      })
    );

    router.post(
      '/departments',
      asyncHandler(async (req, res) => {
        const department = await managementService.addDepartment(req.body || {});
        res.status(201).json({ department });
      })
    );

    router.delete(
      '/departments/:code',
      asyncHandler(async (req, res) => {
        const result = await managementService.deleteDepartment(req.params.code);
        res.json(result);
      })
    );

    router.get(
      '/platform-stats',
      asyncHandler(async (req, res) => {
        const data = await managementService.getPlatformStats({
          branch: req.query.branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
          platform: req.query.platform,
        });
        res.json(data);
      })
    );

    router.get(
      '/weekly-progress',
      asyncHandler(async (req, res) => {
        const data = await managementService.getWeeklyReport({
          branch: req.query.branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
        });
        res.json(data);
      })
    );

    router.get(
      '/weekly-progress/export',
      asyncHandler(async (req, res) => {
        const { weekStart, buffer } = await managementService.buildWeeklyWorkbook({
          branch: req.query.branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
        });
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="SkillKrama-Weekly-${weekStart}.xlsx"`);
        res.send(buffer);
      })
    );

    router.post(
      '/weekly-progress/snapshot',
      asyncHandler(async (_req, res) => {
        const result = await managementService.captureWeeklySnapshot();
        res.json(result);
      })
    );

    router.get(
      '/grading-config',
      asyncHandler(async (_req, res) => {
        const config = await managementService.getGradingConfig();
        res.json({ config });
      })
    );

    router.put(
      '/grading-config',
      asyncHandler(async (req, res) => {
        const result = await managementService.saveGradingConfig(req.user, req.body?.config || req.body, {
          recalculateAll: req.body?.recalculateAll !== false,
        });
        res.json(result);
      })
    );

    router.get(
      '/placement',
      asyncHandler(async (req, res) => {
        const data = await managementService.evaluatePlacement({
          branch: req.query.branch,
          year: req.query.year,
          semester: req.query.semester,
          section: req.query.section,
          q: req.query.q,
        });
        res.json(data);
      })
    );

    router.put(
      '/placement/criteria',
      asyncHandler(async (req, res) => {
        const criteria = await managementService.savePlacementCriteria(req.user, req.body);
        res.json({ criteria });
      })
    );

    router.get(
      '/contact-requests',
      asyncHandler(async (req, res) => {
        const requests = await managementService.listContactRequests({
          branch: req.query.branch,
          status: req.query.status,
          category: req.query.category,
        });
        res.json({ requests });
      })
    );

    router.put(
      '/contact-requests/:id',
      asyncHandler(async (req, res) => {
        const request = await managementService.updateContactRequest(req.params.id, req.user, req.body);
        res.json({ request });
      })
    );

    router.post(
      '/promote-semester',
      asyncHandler(async (req, res) => {
        const result = await managementService.promoteSemester(req.body || {});
        res.json(result);
      })
    );

    router.put(
      '/students/:userId',
      asyncHandler(async (req, res) => {
        const student = await managementService.updateStudentAcademic(req.params.userId, req.body || {});
        res.json({ student });
      })
    );

    router.delete(
      '/students/:userId',
      asyncHandler(async (req, res) => {
        const result = await managementService.deleteStudent(req.params.userId);
        res.json(result);
      })
    );

    router.get(
      '/staff',
      asyncHandler(async (_req, res) => {
        const staff = await managementService.listStaffAccounts();
        res.json({ staff });
      })
    );

    router.post(
      '/staff',
      asyncHandler(async (req, res) => {
        const user = await managementService.createStaffAccount(req.body || {});
        res.status(201).json({ user });
      })
    );

    router.post(
      '/users/reset-password',
      asyncHandler(async (req, res) => {
        const result = await managementService.resetAnyUserPassword(req.body?.identifier, req.body?.newPassword);
        res.json(result);
      })
    );
  }

  return router;
}
