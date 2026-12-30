import assert from 'node:assert/strict';
import test from 'node:test';
import * as XLSX from 'xlsx';
import {
  createAdminStudentService,
  extractStudentRowsFromBuffer,
  inferAcademicYearFromRoll,
  inferBranchFromRoll,
} from '../src/services/adminStudentService.js';

const DEC_2026 = new Date('2026-12-30T00:00:00Z');
const FEB_2027 = new Date('2027-02-15T00:00:00Z');

test('inferAcademicYearFromRoll derives year from RVR & JC and lateral entry roll numbers', () => {
  // Dec 2026 = Academic Year 2026-27 (odd semester)
  assert.equal(inferAcademicYearFromRoll('Y26CS001', DEC_2026), 1);
  assert.equal(inferAcademicYearFromRoll('Y25EC010', DEC_2026), 2);
  assert.equal(inferAcademicYearFromRoll('Y24CM003', DEC_2026), 3);
  assert.equal(inferAcademicYearFromRoll('Y23IT045', DEC_2026), 4);
  assert.equal(inferAcademicYearFromRoll('L25CM199', DEC_2026), 3); // lateral entry same cohort as Y24
  assert.equal(inferAcademicYearFromRoll('24B11IT094', DEC_2026), 3);
  assert.equal(inferAcademicYearFromRoll('25B21IT006', DEC_2026), 3); // lateral entry
  assert.equal(inferAcademicYearFromRoll('Y20CM001', DEC_2026), null); // graduated (>4)

  // Feb 2027 = still Academic Year 2026-27 (even semester)
  assert.equal(inferAcademicYearFromRoll('Y24CM003', FEB_2027), 3);
  assert.equal(inferAcademicYearFromRoll('Y26CS001', FEB_2027), 1);
});

test('inferBranchFromRoll maps RVR & JC roll codes to department names', () => {
  assert.equal(inferBranchFromRoll('Y24CM003'), 'CSM');
  assert.equal(inferBranchFromRoll('L25CS012'), 'CSE');
  assert.equal(inferBranchFromRoll('Y24IT099'), 'IT');
  assert.equal(inferBranchFromRoll('24B11IT094'), 'IT');
  assert.equal(inferBranchFromRoll('Y24EC015'), 'ECE');
});

test('extractStudentRowsFromBuffer detects shifted header row in Excel, JSON, and plain text', () => {
  // Excel with banner rows above the real header row (like university "On Roles" sheets)
  const aoa = [
    ['RVR & JC College of Engineering'],
    ['5th Semester Students On Rolls'],
    [],
    ['S.No', 'Regd No', 'Name of Student', 'Section'],
    [1, 'Y24CM001', 'Alice One', 'A'],
    [2, 'L25CM002', 'Bob Two', 'B'],
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, 'OnRolls');
  const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

  const fromXlsx = extractStudentRowsFromBuffer(xlsxBuf, {
    originalName: '5th Sem Student On Roles.xlsx',
    referenceDate: DEC_2026,
  });
  assert.equal(fromXlsx.source, 'sheet');
  assert.equal(fromXlsx.defaultSemester, 5);
  assert.equal(fromXlsx.rows.length, 2);

  // JSON upload
  const jsonBuf = Buffer.from(JSON.stringify([{ rollNumber: 'Y25CS007', fullName: 'Charlie' }]));
  const fromJson = extractStudentRowsFromBuffer(jsonBuf, { originalName: 'roster.json', referenceDate: DEC_2026 });
  assert.equal(fromJson.source, 'json');
  assert.equal(fromJson.rows.length, 1);

  // Plain text / arbitrary file fallback scanning roll numbers
  const txtBuf = Buffer.from('List of students:\nY24IT010  Diana Prince\nY23EC022  Evan Ross\n');
  const fromTxt = extractStudentRowsFromBuffer(txtBuf, { originalName: 'students.txt', referenceDate: DEC_2026 });
  assert.equal(fromTxt.rows.length, 2);
});

test('upsertStudents uses bulk Postgres queries and derives academic year from roll number', async () => {
  const queries = [];
  const fakePool = {
    async query(sql, params) {
      queries.push({ sql: sql.trim().split('\n')[0], params });
      if (/from public\.users$/i.test(sql.trim())) {
        return { rows: [] };
      }
      if (/from public\.student_profiles$/i.test(sql.trim())) {
        return { rows: [] };
      }
      return { rows: [], rowCount: 1 };
    },
  };
  const fakeSettingModel = {
    async findById() {
      return { defaultStudentPasswordHash: '$2a$12$fakehash' };
    },
  };

  const svc = createAdminStudentService({
    pool: fakePool,
    UserModel: {},
    ProfileModel: {},
    RefreshTokenModel: {},
    SettingModel: fakeSettingModel,
  });

  const result = await svc.upsertStudents(
    [
      { 'Roll No': 'Y24CM001', 'Full Name': 'Alice', Section: 'A', Year: 1 }, // stale Year=1 overridden -> 3
      { 'Roll No': 'Y25CS002', 'Full Name': 'Bob', Section: 'B' },           // missing Year -> 2, Branch -> CSE
      { 'Roll No': 'Y24CM001', 'Full Name': 'Alice Updated', Section: 'A' }, // deduped
    ],
    { referenceDate: DEC_2026 }
  );

  assert.equal(result.totalRows, 2);
  assert.equal(result.created, 2);
  assert.equal(result.updated, 0);

  // Only 2 SELECTs + 1 bulk users INSERT + 1 bulk profiles INSERT = 4 queries total!
  assert.equal(queries.length, 4);
  const profileInsert = queries[3].params;
  // $5=branch, $7=year, $8=semester
  assert.deepEqual(profileInsert[4], ['CSM', 'CSE']);
  assert.deepEqual(profileInsert[6], [3, 2]);
  assert.deepEqual(profileInsert[7], [5, 3]);
});
