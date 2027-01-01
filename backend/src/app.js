import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getPostgresHealth } from './db/postgres.js';
import { AppError, createAuthMiddleware, createRateLimiter, errorHandler, requestGuard } from './middleware/auth.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createAdminRouter, createHodRouter } from './routes/roleRoutes.js';
import { createAdminShowcaseRouter, createHodShowcaseRouter, createStudentShowcaseRouter } from './routes/showcaseRoutes.js';
import { createStudentRouter } from './routes/studentRoutes.js';

export function createApp({
  authService,
  studentService,
  adminStudentService,
  showcaseService,
  managementService,
  jwtService,
  UserModel,
  RefreshTokenModel,
  ProfileModel,
  frontendOrigins = ['http://localhost:5173'],
  cookieSecure = false,
  cookieSameSite = cookieSecure ? 'none' : 'lax',
  allowPublicRegistration = false,
  dbHealthFn = getPostgresHealth,
}) {
  const app = express();
  app.set('trust proxy', 1);
  const rateLimiter = createRateLimiter();
  const authMiddleware = createAuthMiddleware({ jwtService, UserModel, RefreshTokenModel });

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use((req, res, next) => {
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
    return cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (frontendOrigins.includes(origin)) return callback(null, true);
        try {
          if (reqHost && new URL(origin).host.toLowerCase() === reqHost) {
            return callback(null, true);
          }
        } catch {
          // Malformed Origin header — reject below
        }
        return callback(new AppError(403, 'Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'X-SkillBoard-Request'],
    })(req, res, next);
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  // Health endpoints (no CSRF guard required, GET only)
  app.get('/api/v1/health/live', (_req, res) => {
    res.json({ status: 'UP' });
  });
  app.get('/api/v1/health', (_req, res) => {
    const db = dbHealthFn();
    res.status(db === 'UP' ? 200 : 503).json({ status: db === 'UP' ? 'UP' : 'DEGRADED', database: db });
  });

  // Require X-SkillBoard-Request: 1 for all mutating API requests
  app.use('/api/v1', requestGuard);

  app.use(
    '/api/v1/auth',
    createAuthRouter({ authService, authMiddleware, rateLimiter, cookieSecure, cookieSameSite, allowPublicRegistration })
  );
  app.use('/api/v1/student', createStudentRouter({ studentService, authMiddleware, managementService }));
  if (showcaseService) {
    app.use('/api/v1/student', createStudentShowcaseRouter({ authMiddleware, showcaseService }));
  }
  app.use('/api/v1/hod', createHodRouter({ authMiddleware, ProfileModel, showcaseService, managementService }));
  if (showcaseService) {
    app.use('/api/v1/hod', createHodShowcaseRouter({ authMiddleware, showcaseService }));
  }
  app.use('/api/v1/admin', createAdminRouter({ authService, adminStudentService, authMiddleware, UserModel, ProfileModel, showcaseService, managementService }));
  if (showcaseService) {
    app.use('/api/v1/admin', createAdminShowcaseRouter({ authMiddleware, showcaseService }));
  }

  app.use((_req, res) => {
    res.status(404).json({ message: 'Not found.' });
  });
  app.use(errorHandler);

  return app;
}
