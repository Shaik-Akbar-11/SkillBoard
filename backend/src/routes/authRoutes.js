import { Router } from 'express';

const COOKIE_NAME = 'skillboard_refresh';

function setRefreshCookie(res, token, expiresAt, cookieSecure, cookieSameSite) {
  const maxAgeMs = Math.max(0, new Date(expiresAt).getTime() - Date.now());
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/api/v1/auth',
    maxAge: maxAgeMs,
  });
}

function clearRefreshCookie(res, cookieSecure, cookieSameSite) {
  res.cookie(COOKIE_NAME, '', {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: cookieSameSite,
    path: '/api/v1/auth',
    maxAge: 0,
  });
}

export function createAuthRouter({
  authService,
  authMiddleware,
  rateLimiter,
  cookieSecure = false,
  cookieSameSite = cookieSecure ? 'none' : 'lax',
  allowPublicRegistration = false,
}) {
  const router = Router();
  const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

  router.post(
    '/register',
    rateLimiter.middleware('register', 5),
    asyncHandler(async (req, res) => {
      if (!allowPublicRegistration) {
        return res.status(403).json({
          message: 'Public account creation is disabled. Accounts are issued by your college administrator.',
        });
      }
      const user = await authService.registerStudent(req.body);
      return res.set('Cache-Control', 'no-store').status(201).json(user);
    })
  );

  router.post(
    '/login',
    rateLimiter.middleware('login', 15),
    asyncHandler(async (req, res) => {
      const result = await authService.login(req.body);
      setRefreshCookie(res, result.refreshToken, result.expiresAt, cookieSecure, cookieSameSite);
      res.set('Cache-Control', 'no-store').status(200).json(result.response);
    })
  );

  router.post(
    '/refresh',
    rateLimiter.middleware('refresh', 60),
    asyncHandler(async (req, res) => {
      const result = await authService.refresh(req.cookies?.[COOKIE_NAME]);
      setRefreshCookie(res, result.refreshToken, result.expiresAt, cookieSecure, cookieSameSite);
      res.set('Cache-Control', 'no-store').status(200).json(result.response);
    })
  );

  router.post(
    '/logout',
    authMiddleware.optionalAuth,
    asyncHandler(async (req, res) => {
      if (req.user && req.sessionId) {
        await authService.revokeSession(req.sessionId, req.user._id);
      }
      await authService.logout(req.cookies?.[COOKIE_NAME]);
      clearRefreshCookie(res, cookieSecure, cookieSameSite);
      res.status(204).end();
    })
  );

  router.get(
    '/me',
    authMiddleware.requireAuth,
    asyncHandler(async (req, res) => {
      res.set('Cache-Control', 'no-store').json(req.user.toSafeJSON());
    })
  );

  router.post(
    '/change-password',
    authMiddleware.requireAuth,
    rateLimiter.middleware('password', 5, req => String(req.user._id)),
    asyncHandler(async (req, res) => {
      await authService.changePassword(req.user, req.body);
      clearRefreshCookie(res, cookieSecure, cookieSameSite);
      res.status(204).end();
    })
  );

  return router;
}
