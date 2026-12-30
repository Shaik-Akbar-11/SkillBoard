import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

const SPA_ROUTES = [
  'login',
  'register',
  'student',
  'student/profile',
  'student/platforms',
  'student/handles',
  'student/leaderboard',
  'student/contests',
  'student/head-to-head',
  'student/projects',
  'student/contact',
  'student/settings',
  'hod',
  'hod/students',
  'hod/leaderboard',
  'hod/platform-stats',
  'hod/placement',
  'hod/requests',
  'hod/projects',
  'hod/reports',
  'hod/settings',
  'admin',
  'admin/students',
  'admin/leaderboard',
  'admin/platform-stats',
  'admin/placement',
  'admin/requests',
  'admin/manage',
  'admin/projects',
  'admin/import',
  'admin/hods',
  'admin/passwords',
  'admin/settings',
];

for (const route of SPA_ROUTES) {
  const dir = path.join(distDir, route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), indexHtml, 'utf8');
}

console.log(`Generated ${SPA_ROUTES.length} static SPA route fallbacks in dist/.`);
