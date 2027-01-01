import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parseOrigins = raw => {
  const list = (raw || 'http://localhost:5173')
    .split(',')
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    'skill-krama.vercel.app',
    'skillboard-snowy.vercel.app',
  ]) {
    if (host) {
      const origin = `https://${host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
      if (!list.includes(origin)) list.push(origin);
    }
  }
  return list;
};

const isVercel = Boolean(process.env.VERCEL);
const cookieSecure = String(
  process.env.COOKIE_SECURE ?? process.env.SKILLBOARD_COOKIE_SECURE ?? (isVercel ? 'true' : 'false')
).toLowerCase() === 'true';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || process.env.SERVER_PORT || 8080),
  frontendOrigins: parseOrigins(process.env.FRONTEND_URL),
  databaseUrl: (process.env.DATABASE_URL || '').trim(),
  databaseSsl: (process.env.DATABASE_SSL || '').trim(),
  jwtSecret: process.env.JWT_SECRET || '',
  cookieSecure,
  cookieSameSite: (process.env.COOKIE_SAMESITE || (cookieSecure && !isVercel ? 'none' : 'lax')).trim().toLowerCase(),
  studentEmailDomain: (process.env.STUDENT_EMAIL_DOMAIN || '').trim().toLowerCase(),
  bootstrapAdminEmail: (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim(),
  bootstrapAdminPassword: process.env.BOOTSTRAP_ADMIN_PASSWORD || '',
  githubToken: (process.env.GITHUB_TOKEN || '').trim(),
};
