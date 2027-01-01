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

test('extractStudentRowsFromBuffer combines ALL sheets and recovers names even with intervening columns or missing headers', () => {
  const wb = XLSX.utils.book_new();
  // Sheet 1: Regular CSE-A with non-standard "Student's Name" header + banner rows
  const s1 = XLSX.utils.aoa_to_sheet([
    ['RVR & JC COLLEGE OF ENGINEERING'],
    ['5th Semester CSE - A'],
    ['S.No', 'HT.No', "Student's Name", 'Father Name'],
    [1, 'Y24CS001', 'AARAV SHARMA', 'RAJESH SHARMA'],
    [2, 'Y24CS002', 'BHAVYA REDDY', 'VENKAT REDDY'],
  ]);
  XLSX.utils.book_append_sheet(wb, s1, 'CSE-A');

  // Sheet 2: Lateral CSE sheet with NO header row and an intervening Gender column!
  const s2 = XLSX.utils.aoa_to_sheet([
    [1, 'L25CS373', 'M', 'KIRAN KUMAR'],
    [2, 'L25CS374', 'F', 'PRIYA NAIDU'],
    [3, 'L25CS376', 'M', 'ROHIT VARMA'],
  ]);
  XLSX.utils.book_append_sheet(wb, s2, 'CSE-LE');

  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const extracted = extractStudentRowsFromBuffer(buf, {
    originalName: '5th Sem Student On Roles.xlsx',
    referenceDate: DEC_2026,
  });

  assert.equal(extracted.sheetsProcessed, 2);
  assert.equal(extracted.parsed.length, 5);
  const byRoll = new Map(extracted.parsed.map(r => [r.rollNumber, r]));
  assert.equal(byRoll.get('Y24CS001').fullName, 'AARAV SHARMA'); // NOT father name!
  assert.equal(byRoll.get('Y24CS001').branch, 'CSE');
  assert.equal(byRoll.get('Y24CS001').section, 'A');
  assert.equal(byRoll.get('Y24CS001').year, 3);
  assert.equal(byRoll.get('L25CS373').fullName, 'KIRAN KUMAR'); // recovered past 'M' column!
  assert.equal(byRoll.get('L25CS374').fullName, 'PRIYA NAIDU');
  assert.equal(byRoll.get('L25CS376').year, 3);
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
      { 'Roll No': 'Y24CM001', 'Full Name': 'Alice', Section: 'A', Year: 1, CGPA: '8.745' }, // stale Year=1 overridden -> 3, CGPA rounded -> 8.75
      { 'Roll No': 'Y25CS002', 'Full Name': 'Bob', Section: 'B', GPA: '12.5' },            // out-of-range CGPA ignored -> null
      { 'Roll No': 'Y24CM001', 'Full Name': 'Alice Updated', Section: 'A' },              // blank CGPA keeps 8.75
    ],
    { referenceDate: DEC_2026 }
  );

  assert.equal(result.totalRows, 2);
  assert.equal(result.created, 2);
  assert.equal(result.updated, 0);
  assert.equal(result.cgpaCount, 1);

  // Only 2 SELECTs + 1 bulk users INSERT + 1 bulk profiles INSERT = 4 queries total!
  assert.equal(queries.length, 4);
  const profileInsert = queries[3].params;
  // $5=branch, $7=year, $8=semester, $9=cgpa
  assert.deepEqual(profileInsert[4], ['CSM', 'CSE']);
  assert.deepEqual(profileInsert[6], [3, 2]);
  assert.deepEqual(profileInsert[7], [5, 3]);
  assert.deepEqual(profileInsert[8], [8.75, null]);
});
