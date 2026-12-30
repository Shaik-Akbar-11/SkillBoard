import { Router } from 'express';

export function createStudentRouter({ studentService, authMiddleware, managementService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('STUDENT'));

  router.get(
    '/dashboard',
    asyncHandler(async (req, res) => {
      const profile = await studentService.getOrCreateProfile(req.user);
      res.json({
        user: req.user.toSafeJSON(),
        role: 'STUDENT',
        profile,
        scoringFormula: studentService.FORMULA_SUMMARY,
      });
    })
  );

  router.get(
    '/profile',
    asyncHandler(async (req, res) => {
      const profile = await studentService.getOrCreateProfile(req.user);
      res.json({ profile, scoringFormula: studentService.FORMULA_SUMMARY });
    })
  );

  router.put(
    '/profile',
    asyncHandler(async (req, res) => {
      const profile = await studentService.updateProfile(req.user, req.body);
      res.json({ profile, scoringFormula: studentService.FORMULA_SUMMARY });
    })
  );

  router.post(
    '/profile/sync',
    asyncHandler(async (req, res) => {
      const profile = await studentService.syncMyProfile(req.user);
      res.json({ profile, scoringFormula: studentService.FORMULA_SUMMARY });
    })
  );

  router.get(
    '/leaderboard',
    asyncHandler(async (req, res) => {
      const data = await studentService.getLeaderboard(req.user, req.query.scope, req.query.branch, req.query.section);
      res.json(data);
    })
  );

  router.get(
    '/contests',
    asyncHandler(async (req, res) => {
      const data = await studentService.getContests(req.user, req.query.platform, req.query.contestKey);
      res.json(data);
    })
  );

  router.get(
    '/peers',
    asyncHandler(async (req, res) => {
      const peers = await studentService.searchPeers(req.user, req.query.q, req.query.branch, req.query.section);
      res.json({ peers });
    })
  );

  router.get(
    '/head-to-head',
    asyncHandler(async (req, res) => {
      const data = await studentService.compareHeadToHead(req.user, req.query.opponentId);
      res.json(data);
    })
  );

  if (managementService) {
    router.get(
      '/contact-requests',
      asyncHandler(async (req, res) => {
        const requests = await managementService.listContactRequests({ userId: String(req.user._id) });
        res.json({ requests });
      })
    );
    router.post(
      '/contact-requests',
      asyncHandler(async (req, res) => {
        const request = await managementService.createContactRequest(req.user, req.body);
        res.status(201).json({ request });
      })
    );
  }

  return router;
}
