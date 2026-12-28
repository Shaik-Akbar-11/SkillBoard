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

async function start() {
  const jwtService = createJwtService(env.jwtSecret);

  await mongoose.connect(env.mongoUri, {
    dbName: env.mongoDatabase,
    serverSelectionTimeoutMS: 10_000,
  });
  console.log(`Connected to MongoDB database "${env.mongoDatabase}"`);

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

  const app = createApp({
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

  app.listen(env.port, () => {
    console.log(`SkillBoard Node/Express API listening on http://localhost:${env.port}`);
  });
}

start().catch(err => {
  console.error('Failed to start SkillBoard server:', err.message);
  process.exit(1);
});
