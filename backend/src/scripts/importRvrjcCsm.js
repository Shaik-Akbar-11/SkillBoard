import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as XLSX from 'xlsx';
import { env } from '../config/env.js';
import { closePostgresPool, ensureSchema, getOrCreatePool } from '../db/postgres.js';
import { createPostgresModels } from '../models/postgresModels.js';
import { COMMON_DEFAULT_PASSWORD, createAdminStudentService } from '../services/adminStudentService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.resolve(__dirname, '../../../database/rvrjc-csm-2024.json');
const xlsxPath = path.resolve(__dirname, '../../../database/rvrjc-csm-2024.xlsx');

async function run() {
  const rows = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`Loaded ${rows.length} official RVR & JC CSM student records.`);

  const pool = getOrCreatePool(env.databaseUrl, { sslOverride: env.databaseSsl });
  await ensureSchema(pool);
  console.log('Connected to Supabase PostgreSQL.');

  const { UserModel, RefreshTokenModel, ProfileModel, SettingModel } = createPostgresModels(pool);
  const adminStudents = createAdminStudentService({
    UserModel,
    ProfileModel,
    RefreshTokenModel,
    SettingModel,
  });

  const result = await adminStudents.upsertStudents(rows, { resetPasswords: false });
  console.log(`Import complete: ${result.totalRows} rows (${result.created} created, ${result.updated} updated, ${result.skipped.length} skipped).`);
  if (result.skipped.length) console.log('Skipped:', result.skipped);

  const excelRows = rows.map(r => ({
    'Roll No': r.rollNumber,
    'Full Name': r.fullName,
    Branch: r.branch,
    Section: r.section,
    Year: r.year,
    Email: '',
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(excelRows);
  ws['!cols'] = [{ wch: 14 }, { wch: 36 }, { wch: 10 }, { wch: 9 }, { wch: 7 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, ws, 'RVRJC_CSM_2024');
  fs.writeFileSync(xlsxPath, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  console.log(`Saved Excel copy to ${xlsxPath}`);
  console.log(`Default student password: ${COMMON_DEFAULT_PASSWORD}`);

  await closePostgresPool();
}

run().catch(async err => {
  console.error('Import failed:', err.message);
  await closePostgresPool();
  process.exit(1);
});
