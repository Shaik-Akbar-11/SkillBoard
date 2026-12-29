import { Router } from 'express';
import { AppError } from '../middleware/auth.js';

export function createStudentShowcaseRouter({ authMiddleware, showcaseService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('STUDENT'));

  router.get('/projects', asyncHandler(async (req, res) => {
    const projects = await showcaseService.listMyProjects(req.user._id);
    res.json({ projects });
  }));

  router.post('/projects', asyncHandler(async (req, res) => {
    const project = await showcaseService.createProject(req.user._id, req.body);
    res.status(201).json({ project });
  }));

  router.put('/projects/:id', asyncHandler(async (req, res) => {
    const project = await showcaseService.updateProject(req.user._id, req.params.id, req.body);
    res.json({ project });
  }));

  router.delete('/projects/:id', asyncHandler(async (req, res) => {
    await showcaseService.deleteProject(req.user._id, req.params.id);
    res.status(204).end();
  }));

  router.get('/achievements', asyncHandler(async (req, res) => {
    const achievements = await showcaseService.listMyAchievements(req.user._id);
    res.json({ achievements });
  }));

  router.post('/achievements', asyncHandler(async (req, res) => {
    const achievement = await showcaseService.createAchievement(req.user._id, req.body);
    res.status(201).json({ achievement });
  }));

  router.put('/achievements/:id', asyncHandler(async (req, res) => {
    const achievement = await showcaseService.updateAchievement(req.user._id, req.params.id, req.body);
    res.json({ achievement });
  }));

  router.delete('/achievements/:id', asyncHandler(async (req, res) => {
    await showcaseService.deleteAchievement(req.user._id, req.params.id);
    res.status(204).end();
  }));

  return router;
}

export function createHodShowcaseRouter({ authMiddleware, showcaseService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('HOD'));

  router.get('/showcase', asyncHandler(async (req, res) => {
    const branch = String(req.user.branch || '').trim().toUpperCase();
    if (!branch) throw new AppError(403, 'No branch is assigned to your HOD account. Contact Admin.');
    const data = await showcaseService.listShowcase({
      branch,
      section: req.query.section,
      q: req.query.q,
      category: req.query.category,
    });
    res.json({ branch, ...data });
  }));

  return router;
}

export function createAdminShowcaseRouter({ authMiddleware, showcaseService }) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.use(authMiddleware.requireAuth, authMiddleware.requireRole('ADMIN'));

  router.get('/showcase', asyncHandler(async (req, res) => {
    const data = await showcaseService.listShowcase({
      branch: req.query.branch,
      section: req.query.section,
      q: req.query.q,
      category: req.query.category,
    });
    res.json(data);
  }));

  return router;
}
