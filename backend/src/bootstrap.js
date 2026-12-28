import mongoose from 'mongoose';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { RefreshToken } from './models/RefreshToken.js';
import { StudentProfile } from './models/StudentProfile.js';
import { SystemSetting } from './models/SystemSetting.js';
import { User } from './models/User.js';
import { createAdminStudentService } from './services/adminStudentService.js';
import { createAuthService } from './services/authService.js';
import { createJwtService } from './services/jwtService.js';
import { createPlatformFetcherService } from './services/platformFetcherService.js';
import { createStudentService } from './services/studentService.js';

let initPromise = null;

async function buildApp() {
  const jwtService = createJwtService(env.jwtSecret);

  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(env.mongoUri, {
      dbName: env.mongoDatabase,
      serverSelectionTimeoutMS: 10_000,
    });
  }

  const authService = createAuthService({
    UserModel: User,
    RefreshTokenModel: RefreshToken,
    jwtService,
    allowedStudentDomain: env.studentEmailDomain,
  });

  const bootstrapped = await authService.bootstrapAdmin(env.bootstrapAdminEmail, env.bootstrapAdminPassword);
  if (bootstrapped) {
    console.log('Bootstrapped initial ADMIN account.');
  }

  const adminStudentService = createAdminStudentService({
    UserModel: User,
    ProfileModel: StudentProfile,
    RefreshTokenModel: RefreshToken,
    SettingModel: SystemSetting,
  });
  await adminStudentService.getDefaultPasswordHash();

  const fetcher = createPlatformFetcherService({ githubToken: env.githubToken });
  const studentService = createStudentService({ ProfileModel: StudentProfile, fetcher });

  return createApp({
    authService,
    studentService,
    adminStudentService,
    jwtService,
    UserModel: User,
    RefreshTokenModel: RefreshToken,
    ProfileModel: StudentProfile,
    frontendOrigins: env.frontendOrigins,
    cookieSecure: env.cookieSecure,
    cookieSameSite: env.cookieSameSite,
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
