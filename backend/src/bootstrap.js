import { createApp } from './app.js';
import { env } from './config/env.js';
import { ensureSchema, getOrCreatePool, getPostgresHealth } from './db/postgres.js';
import { createPostgresModels } from './models/postgresModels.js';
import { createAdminStudentService } from './services/adminStudentService.js';
import { createAuthService } from './services/authService.js';
import { createJwtService } from './services/jwtService.js';
import { createManagementService } from './services/managementService.js';
import { createPlatformFetcherService } from './services/platformFetcherService.js';
import { createShowcaseService } from './services/showcaseService.js';
import { createStudentService } from './services/studentService.js';

let initPromise = null;

async function buildApp() {
  const jwtService = createJwtService(env.jwtSecret);
  const pool = getOrCreatePool(env.databaseUrl, { sslOverride: env.databaseSsl });
  await ensureSchema(pool);

  const { UserModel, RefreshTokenModel, ProfileModel, SettingModel } = createPostgresModels(pool);

  const authService = createAuthService({
    UserModel,
    RefreshTokenModel,
    jwtService,
    allowedStudentDomain: env.studentEmailDomain,
  });

  const bootstrapped = await authService.bootstrapAdmin(env.bootstrapAdminEmail, env.bootstrapAdminPassword);
  if (bootstrapped) {
    console.log('Bootstrapped initial ADMIN account.');
  }

  const adminStudentService = createAdminStudentService({
    pool,
    UserModel,
    ProfileModel,
    RefreshTokenModel,
    SettingModel,
  });
  await adminStudentService.getDefaultPasswordHash();

  const fetcher = createPlatformFetcherService({ githubToken: env.githubToken });
  const showcaseService = createShowcaseService(pool, { ProfileModel });
  const studentService = createStudentService({ ProfileModel, fetcher, showcaseService });
  const managementService = createManagementService({ pool, ProfileModel, UserModel, RefreshTokenModel, showcaseService, fetcher });

  return createApp({
    authService,
    studentService,
    adminStudentService,
    showcaseService,
    managementService,
    jwtService,
    UserModel,
    RefreshTokenModel,
    ProfileModel,
    frontendOrigins: env.frontendOrigins,
    cookieSecure: env.cookieSecure,
    cookieSameSite: env.cookieSameSite,
    dbHealthFn: getPostgresHealth,
  });
}

export function getInitializedApp() {
  if (!initPromise) {
    initPromise = buildApp().catch(err => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}
