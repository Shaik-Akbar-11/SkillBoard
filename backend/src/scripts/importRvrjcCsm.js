import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import * as XLSX from 'xlsx';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { User } from '../models/User.js';
import { COMMON_DEFAULT_PASSWORD, createAdminStudentService } from '../services/adminStudentService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const jsonPath = path.resolve(__dirname, '../../../database/rvrjc-csm-2024.json');
const xlsxPath = path.resolve(__dirname, '../../../database/rvrjc-csm-2024.xlsx');

async function run() {
  const rows = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  console.log(`Loaded ${rows.length} official RVR & JC CSM student records.`);

  await mongoose.connect(env.mongoUri, {
    dbName: env.mongoDatabase,
    serverSelectionTimeoutMS: 10_000,
  });
  console.log(`Connected to MongoDB "${env.mongoDatabase}"`);

  const adminStudents = createAdminStudentService({
    UserModel: User,
    ProfileModel: StudentProfile,
    RefreshTokenModel: RefreshToken,
    SettingModel: SystemSetting,
  });

  const result = await adminStudents.upsertStudents(rows, { resetPasswords: false });
  console.log(`Import complete: ${result.totalRows} rows (${result.created} created, ${result.updated} updated, ${result.skipped.length} skipped).`);
  if (result.skipped.length) console.log('Skipped:', result.skipped);

  // Save Excel copy for RVR & JC Admin reference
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

  await mongoose.disconnect();
}

run().catch(err => {
  console.error('Import failed:', err.message);
  process.exit(1);
});
