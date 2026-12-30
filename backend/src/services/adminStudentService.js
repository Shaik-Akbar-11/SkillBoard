import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import * as XLSX from 'xlsx';
import { AppError } from '../middleware/auth.js';
import { ALL_PLATFORMS, createNotConnectedStats } from '../models/StudentProfile.js';
import { recalculateSkillScore } from './skillScoreCalculator.js';

export const COMMON_DEFAULT_PASSWORD = process.env.DEFAULT_STUDENT_PASSWORD || 'SkillBoard@11';
const SETTINGS_ID = 'global';
const BCRYPT_ROUNDS = 12;
const BULK_CHUNK_SIZE = 250;

const ROLL_HEADER_KEYS = [
  'rollno', 'rollnumber', 'roll', 'regno', 'regdno', 'registrationno',
  'registrationnumber', 'htno', 'hallticket', 'hallticketno', 'studentid',
  'pin', 'pinno', 'usn', 'admno', 'admissionno', 'username', 'id',
];
const NAME_HEADER_KEYS = [
  'name', 'fullname', 'studentname', 'nameofstudent', 'nameofthestudent',
  'student', 'candidatename', 'nameofcandidate',
];
const BRANCH_HEADER_KEYS = ['branch', 'dept', 'department', 'program', 'course', 'stream', 'programme'];
const SECTION_HEADER_KEYS = ['section', 'sec', 'division', 'div', 'batch'];
const YEAR_HEADER_KEYS = ['year', 'yr', 'academicyear', 'studyyear', 'currentyear'];
const SEM_HEADER_KEYS = ['semester', 'sem', 'currentsem', 'currentsemester'];
const EMAIL_HEADER_KEYS = ['email', 'emailaddress', 'mail', 'mailid', 'studentemail', 'collegeemail'];

const RVRJC_BRANCH_CODES = {
  CM: 'CSM',
  CS: 'CSE',
  CD: 'CSD',
  DS: 'CSD',
  CO: 'CSBS',
  CB: 'CSBS',
  CI: 'CSE',
  IT: 'IT',
  EC: 'ECE',
  EE: 'EEE',
  ME: 'ME',
  CE: 'CE',
  CH: 'CHE',
  AI: 'AI',
  BT: 'BT',
};

function normalizeRoll(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function defaultEmailForRoll(roll) {
  return `${roll.toLowerCase()}@students.skillboard.local`;
}

function cleanHeaderKey(k) {
  return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickField(row, keys) {
  for (const k of Object.keys(row || {})) {
    const clean = cleanHeaderKey(k);
    if (keys.includes(clean)) {
      const v = row[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        return String(v).trim();
      }
    }
  }
  return '';
}

function academicStartYear(referenceDate = new Date()) {
  const y = referenceDate.getUTCFullYear();
  const m = referenceDate.getUTCMonth(); // 0=Jan ... 5=Jun ... 11=Dec
  return m >= 5 ? y : y - 1;
}

/**
 * Derive academic year (1..4) from common college roll number formats:
 *  - RVR & JC regular: Y24CM003 (joined Year 1 in 2024)
 *  - RVR & JC lateral: L25CM199 (joined Year 2 in 2025 -> same cohort as Y24)
 *  - Two-digit year prefix: 24B11IT094 (regular), 25B21IT006 (lateral)
 */
export function inferAcademicYearFromRoll(rollNumber, referenceDate = new Date()) {
  const roll = normalizeRoll(rollNumber);
  if (!roll) return null;

  let joinYear = null;
  let lateral = false;

  const rvr = roll.match(/^([YL])(\d{2})[A-Z]{2}\d{2,4}[A-Z0-9]*$/);
  if (rvr) {
    lateral = rvr[1] === 'L';
    joinYear = 2000 + Number.parseInt(rvr[2], 10);
  } else {
    const numLat = roll.match(/^(\d{2})(?:B21|[0-9]{3}5A)[A-Z0-9]+$/);
    if (numLat) {
      lateral = true;
      joinYear = 2000 + Number.parseInt(numLat[1], 10);
    } else {
      const numReg = roll.match(/^(\d{2})[A-Z0-9]{2,}[A-Z][0-9]{2,4}[A-Z0-9]*$/);
      if (numReg) {
        joinYear = 2000 + Number.parseInt(numReg[1], 10);
      }
    }
  }

  if (!joinYear || joinYear < 2015 || joinYear > referenceDate.getUTCFullYear() + 1) {
    return null;
  }

  const startYear = academicStartYear(referenceDate);
  const year = (startYear - joinYear) + (lateral ? 2 : 1);
  if (year >= 1 && year <= 4) return year;
  return null;
}

export function inferBranchFromRoll(rollNumber) {
  const roll = normalizeRoll(rollNumber);
  const rvr = roll.match(/^[YL]\d{2}([A-Z]{2})\d{2,4}/);
  if (rvr && RVRJC_BRANCH_CODES[rvr[1]]) return RVRJC_BRANCH_CODES[rvr[1]];
  const two = roll.match(/^\d{2}B\d{2}([A-Z]{2})\d{2,4}/);
  if (two && RVRJC_BRANCH_CODES[two[1]]) return RVRJC_BRANCH_CODES[two[1]];
  return null;
}

function inferSemesterHint(text) {
  const s = String(text || '');
  const m1 = s.match(/\b([1-8])(?:st|nd|rd|th)?\s*sem(?:ester)?\b/i);
  if (m1) return Number.parseInt(m1[1], 10);
  const m2 = s.match(/\bsem(?:ester)?\s*[-:]?\s*([1-8])\b/i);
  if (m2) return Number.parseInt(m2[1], 10);
  return null;
}

function inferSemesterForYear(year, referenceDate = new Date()) {
  if (!year || year < 1 || year > 4) return null;
  const isOddSem = referenceDate.getUTCMonth() >= 5; // Jun–Dec = odd sem (1,3,5,7)
  return isOddSem ? year * 2 - 1 : year * 2;
}

function looksLikeRollToken(val) {
  const clean = normalizeRoll(val);
  if (clean.length < 5 || clean.length > 20) return false;
  return /^[YL]\d{2}[A-Z]{2}\d{2,4}[A-Z0-9]*$/.test(clean)
    || /^\d{2}[A-Z0-9]{2,}[A-Z]\d{2,4}[A-Z0-9]*$/.test(clean);
}

function parseExcelRow(row, { defaultBranch = null, defaultSemester = null, referenceDate = new Date() } = {}) {
  const rollNumber = normalizeRoll(pickField(row, ROLL_HEADER_KEYS));
  if (!rollNumber || !/[0-9]/.test(rollNumber) || /^(roll|reg|htno|s\.?no|sl\.?no|total|count)$/i.test(rollNumber)) {
    return null;
  }

  const fullName = pickField(row, NAME_HEADER_KEYS);
  const rawBranch = pickField(row, BRANCH_HEADER_KEYS).toUpperCase();
  const branch = rawBranch || defaultBranch || inferBranchFromRoll(rollNumber) || null;
  const section = pickField(row, SECTION_HEADER_KEYS).toUpperCase() || null;

  const yearRaw = pickField(row, YEAR_HEADER_KEYS);
  const yearMatch = yearRaw.match(/([1-4])/);
  const explicitYear = yearMatch ? Number.parseInt(yearMatch[1], 10) : null;

  const semRaw = pickField(row, SEM_HEADER_KEYS);
  const semMatch = semRaw.match(/([1-8])/);
  const explicitSem = semMatch ? Number.parseInt(semMatch[1], 10) : null;

  // Always prefer academic year derived from the student's roll number cohort year
  const rollYear = inferAcademicYearFromRoll(rollNumber, referenceDate);
  const semFallbackYear = explicitSem ? Math.ceil(explicitSem / 2) : (defaultSemester ? Math.ceil(defaultSemester / 2) : null);
  const year = rollYear ?? (explicitYear >= 1 && explicitYear <= 4 ? explicitYear : semFallbackYear);

  let semester = explicitSem ?? null;
  if (!semester && defaultSemester && (!year || Math.ceil(defaultSemester / 2) === year)) {
    semester = defaultSemester;
  }
  if (!semester && year) {
    semester = inferSemesterForYear(year, referenceDate);
  }

  const email = pickField(row, EMAIL_HEADER_KEYS).toLowerCase();

  return {
    rollNumber,
    fullName: fullName || `Student ${rollNumber}`,
    branch: branch || null,
    section,
    year: year >= 1 && year <= 4 ? year : null,
    semester: semester >= 1 && semester <= 8 ? semester : null,
    email: email && email.includes('@') ? email : null,
  };
}

function deduplicateParsed(parsed) {
  const map = new Map();
  for (const item of parsed) {
    const prev = map.get(item.rollNumber);
    if (!prev) {
      map.set(item.rollNumber, { ...item });
      continue;
    }
    const prevIsPlaceholder = !prev.fullName || prev.fullName === `Student ${prev.rollNumber}`;
    const nextIsPlaceholder = !item.fullName || item.fullName === `Student ${item.rollNumber}`;
    map.set(item.rollNumber, {
      rollNumber: item.rollNumber,
      fullName: !nextIsPlaceholder ? item.fullName : (prevIsPlaceholder ? item.fullName : prev.fullName),
      branch: item.branch || prev.branch || null,
      section: item.section || prev.section || null,
      year: item.year || prev.year || null,
      semester: item.semester || prev.semester || null,
      email: item.email || prev.email || null,
    });
  }
  return [...map.values()];
}

function findHeaderRowIndex(matrix) {
  let bestIdx = -1;
  let bestScore = 0;
  const maxScan = Math.min(matrix.length, 25);
  for (let i = 0; i < maxScan; i += 1) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const cleaned = row.map(cleanHeaderKey).filter(Boolean);
    if (!cleaned.length) continue;
    let score = 0;
    if (cleaned.some(c => ROLL_HEADER_KEYS.includes(c))) score += 5;
    if (cleaned.some(c => NAME_HEADER_KEYS.includes(c))) score += 3;
    if (cleaned.some(c => BRANCH_HEADER_KEYS.includes(c))) score += 2;
    if (cleaned.some(c => SECTION_HEADER_KEYS.includes(c))) score += 2;
    if (cleaned.some(c => YEAR_HEADER_KEYS.includes(c))) score += 1;
    if (cleaned.some(c => EMAIL_HEADER_KEYS.includes(c))) score += 1;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 5 ? bestIdx : -1;
}

function matrixToObjects(matrix, headerIdx) {
  const headers = (matrix[headerIdx] || []).map((h, i) => String(h || '').trim() || `col_${i}`);
  const out = [];
  for (let r = headerIdx + 1; r < matrix.length; r += 1) {
    const line = matrix[r];
    if (!Array.isArray(line)) continue;
    let hasValue = false;
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      const val = line[c];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        hasValue = true;
      }
      obj[headers[c]] = val ?? '';
    }
    if (hasValue) out.push(obj);
  }
  return out;
}

function extractRowsFromFreeText(text, { defaultSemester = null, referenceDate = new Date() } = {}) {
  const lines = String(text || '').split(/\r?\n/);
  const rows = [];
  const seen = new Set();

  // First try structured delimited rows (CSV/TSV/pipe/semicolon)
  for (const delim of ['\t', ',', ';', '|']) {
    const splitLines = lines.map(l => l.trim()).filter(l => l && l.includes(delim)).map(l => l.split(delim).map(s => s.trim().replace(/^"|"$/g, '')));
    if (splitLines.length >= 2) {
      const hdrIdx = findHeaderRowIndex(splitLines);
      if (hdrIdx >= 0) {
        const objs = matrixToObjects(splitLines, hdrIdx);
        const parsed = objs.map(o => parseExcelRow(o, { defaultSemester, referenceDate })).filter(Boolean);
        if (parsed.length) return objs;
      }
    }
  }

  // Fallback: scan lines for RVR & JC / college roll numbers + adjacent name
  const rollRe = /\b([YL]\d{2}[A-Z]{2}\d{2,4}[A-Z0-9]*|\d{2}[A-Z]\d{2}[A-Z]{2}\d{2,4}[A-Z0-9]*)\b/gi;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    let match;
    rollRe.lastIndex = 0;
    while ((match = rollRe.exec(line)) !== null) {
      const roll = normalizeRoll(match[1]);
      if (!looksLikeRollToken(roll) || seen.has(roll)) continue;
      seen.add(roll);
      const after = line.slice(match.index + match[0].length).replace(/^[\s,|\-:\t]+/, '').split(/[\t,|;]/)[0] || '';
      const nameCandidate = after.replace(/\s{2,}.*$/, '').trim();
      const validName = /^[A-Za-z][A-Za-z.\s']{2,60}$/.test(nameCandidate) ? nameCandidate : '';
      rows.push({
        'Roll No': roll,
        'Full Name': validName || `Student ${roll}`,
      });
    }
  }
  return rows;
}

export function extractStudentRowsFromBuffer(buffer, { originalName = '', mimeType = '', referenceDate = new Date() } = {}) {
  const ext = String(originalName || '').toLowerCase().split('.').pop() || '';
  const defaultSemester = inferSemesterHint(`${originalName}`);

  // 1. JSON upload
  const textSample = buffer.slice(0, Math.min(buffer.length, 4096)).toString('utf8').trimStart();
  if (ext === 'json' || String(mimeType).includes('json') || textSample.startsWith('[') || textSample.startsWith('{')) {
    try {
      const data = JSON.parse(buffer.toString('utf8'));
      const list = Array.isArray(data) ? data : (data?.students || data?.rows || data?.data || []);
      if (Array.isArray(list) && list.length) {
        return { rows: list, defaultSemester, source: 'json' };
      }
    } catch {
      // Continue to spreadsheet/text fallback
    }
  }

  // 2. Spreadsheet & tabular formats via SheetJS (xlsx, xls, xlsm, xlsb, ods, csv, tsv, html, xml, dif, slk, etc.)
  try {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: false });
    let bestRows = [];
    let bestSheetSem = defaultSemester;

    for (const sheetName of wb.SheetNames || []) {
      const ws = wb.Sheets[sheetName];
      if (!ws) continue;
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });
      if (!matrix.length) continue;

      const sheetSem = inferSemesterHint(`${originalName} ${sheetName}`) || defaultSemester;
      const headerIdx = findHeaderRowIndex(matrix);
      let candidateObjs = [];

      if (headerIdx >= 0) {
        candidateObjs = matrixToObjects(matrix, headerIdx);
      } else {
        candidateObjs = XLSX.utils.sheet_to_json(ws, { defval: '' });
      }

      const validCount = candidateObjs
        .map(o => parseExcelRow(o, { defaultSemester: sheetSem, referenceDate }))
        .filter(Boolean).length;

      if (validCount > bestRows.length) {
        bestRows = candidateObjs;
        bestSheetSem = sheetSem;
      }

      // If no headers detected on sheet, scan cell strings for roll numbers directly
      if (validCount === 0) {
        const joined = matrix.map(r => (Array.isArray(r) ? r.join('\t') : '')).join('\n');
        const scanned = extractRowsFromFreeText(joined, { defaultSemester: sheetSem, referenceDate });
        if (scanned.length > bestRows.length) {
          bestRows = scanned;
          bestSheetSem = sheetSem;
        }
      }
    }

    if (bestRows.length) {
      return { rows: bestRows, defaultSemester: bestSheetSem, source: 'sheet' };
    }
  } catch {
    // Fall through to text extraction for arbitrary files
  }

  // 3. Plain text / delimited / arbitrary file fallback
  const asUtf8 = buffer.toString('utf8');
  const fromText = extractRowsFromFreeText(asUtf8, { defaultSemester, referenceDate });
  if (fromText.length) {
    return { rows: fromText, defaultSemester, source: 'text' };
  }

  const asLatin = buffer.toString('latin1');
  const fromLatin = extractRowsFromFreeText(asLatin, { defaultSemester, referenceDate });
  if (fromLatin.length) {
    return { rows: fromLatin, defaultSemester, source: 'binary-scan' };
  }

  throw new AppError(
    400,
    `No student rows or roll numbers were detected in "${originalName || 'the uploaded file'}". Include a Roll No column (Excel/CSV/JSON) or readable roll numbers.`
  );
}

export function generateRollRangeRows({ prefix = '24B11IT', start = 1, end = 120, branch = 'IT', year = 3 } = {}) {
  const rows = [];
  for (let i = start; i <= end; i += 1) {
    const rollNumber = `${prefix}${String(i).padStart(3, '0')}`;
    const section = i <= 60 ? 'A' : 'B';
    rows.push({
      'Roll No': rollNumber,
      'Full Name': `Student ${rollNumber}`,
      Branch: branch,
      Section: section,
      Year: year,
      Email: '',
    });
  }
  return rows;
}

function emptyStatsJson() {
  return Object.fromEntries(ALL_PLATFORMS.map(pl => [pl, createNotConnectedStats(pl)]));
}

function emptyBreakdownJson() {
  return {
    problems: 0,
    ratings: 0,
    contests: 0,
    consistency: 0,
    github: 0,
    hackerrank: 0,
    achievements: 0,
    projects: 0,
  };
}

export function createAdminStudentService({ pool = null, UserModel, ProfileModel, RefreshTokenModel, SettingModel }) {
  async function getDefaultPasswordHash() {
    let setting = await SettingModel.findById(SETTINGS_ID);
    if (!setting) {
      const passwordHash = await bcrypt.hash(COMMON_DEFAULT_PASSWORD, BCRYPT_ROUNDS);
      setting = await SettingModel.create({
        _id: SETTINGS_ID,
        defaultStudentPasswordHash: passwordHash,
        updatedBy: 'system',
      });
    }
    return setting.defaultStudentPasswordHash;
  }

  function validatePassword(password) {
    if (typeof password !== 'string') {
      throw new AppError(400, 'Password must have at least 8 characters and at most 72 UTF-8 bytes.');
    }
    const bytes = Buffer.byteLength(password, 'utf8');
    if (password.length < 8 || bytes > 72 || !password.trim()) {
      throw new AppError(400, 'Password must have at least 8 characters and at most 72 UTF-8 bytes.');
    }
  }

  async function bulkUpsertWithPool(deduped, { resetPasswords = false, defaultHash }) {
    const [usersRes, profilesRes] = await Promise.all([
      pool.query(`select id, email, roll_number, full_name, role, status, branch from public.users`),
      pool.query(`select user_id, roll_number, full_name, email, branch, section, year, semester from public.student_profiles`),
    ]);

    const userById = new Map();
    const userByRoll = new Map();
    const usedEmails = new Set();

    for (const u of usersRes.rows) {
      const id = String(u.id);
      const email = String(u.email || '').trim().toLowerCase();
      const roll = u.roll_number ? normalizeRoll(u.roll_number) : '';
      const entry = {
        id,
        email,
        rollNumber: roll || null,
        fullName: String(u.full_name || ''),
        role: String(u.role || 'STUDENT'),
        status: String(u.status || 'ACTIVE'),
        branch: u.branch || null,
      };
      userById.set(id, entry);
      if (roll) userByRoll.set(roll, entry);
      if (email) usedEmails.add(email);
    }

    const profileByUserId = new Map();
    const profileByRoll = new Map();
    for (const p of profilesRes.rows) {
      const userId = String(p.user_id);
      const roll = p.roll_number ? normalizeRoll(p.roll_number) : '';
      const entry = {
        userId,
        rollNumber: roll || null,
        fullName: String(p.full_name || ''),
        email: String(p.email || '').trim().toLowerCase(),
        branch: p.branch || null,
        section: p.section || null,
        year: p.year !== null && p.year !== undefined ? Number(p.year) : null,
        semester: p.semester !== null && p.semester !== undefined ? Number(p.semester) : null,
      };
      profileByUserId.set(userId, entry);
      if (roll) profileByRoll.set(roll, entry);
    }

    const usersToInsert = [];
    const usersToUpdate = [];
    const profilesToInsert = [];
    const profilesToUpdate = [];
    const resetUserIds = [];
    const skipped = [];
    let created = 0;
    let updated = 0;

    const defaultStatsStr = JSON.stringify(emptyStatsJson());
    const defaultBreakdownStr = JSON.stringify(emptyBreakdownJson());

    for (const item of deduped) {
      try {
        let profile = profileByRoll.get(item.rollNumber) || null;
        let user = userByRoll.get(item.rollNumber) || (profile ? userById.get(profile.userId) : null);

        if (!user) {
          const desiredEmail = (item.email || defaultEmailForRoll(item.rollNumber)).toLowerCase();
          let safeEmail = usedEmails.has(desiredEmail) ? defaultEmailForRoll(item.rollNumber) : desiredEmail;
          if (usedEmails.has(safeEmail)) {
            safeEmail = `${item.rollNumber.toLowerCase()}.${crypto.randomBytes(2).toString('hex')}@students.skillboard.local`;
          }
          usedEmails.add(safeEmail);
          const id = crypto.randomUUID();
          const credVer = crypto.randomUUID();
          user = {
            id,
            email: safeEmail,
            rollNumber: item.rollNumber,
            fullName: item.fullName,
            role: 'STUDENT',
            status: 'ACTIVE',
            branch: item.branch || null,
            credentialVersion: credVer,
          };
          userById.set(id, user);
          userByRoll.set(item.rollNumber, user);
          usersToInsert.push(user);
          created += 1;
        } else {
          const incomingIsPlaceholder = item.fullName === `Student ${item.rollNumber}`;
          const currentIsPlaceholder = !user.fullName || user.fullName === `Student ${item.rollNumber}`;
          const nextName = (!incomingIsPlaceholder || currentIsPlaceholder) ? item.fullName : user.fullName;
          let nextEmail = user.email;
          if (item.email && item.email !== user.email && !usedEmails.has(item.email)) {
            usedEmails.delete(user.email);
            usedEmails.add(item.email);
            nextEmail = item.email;
          }
          const shouldReset = Boolean(resetPasswords && user.role === 'STUDENT');
          const changed = nextName !== user.fullName
            || nextEmail !== user.email
            || user.rollNumber !== item.rollNumber
            || shouldReset;

          user.fullName = nextName;
          user.email = nextEmail;
          user.rollNumber = item.rollNumber;
          userByRoll.set(item.rollNumber, user);

          if (changed) {
            const credVer = shouldReset ? crypto.randomUUID() : null;
            usersToUpdate.push({
              id: user.id,
              email: nextEmail,
              rollNumber: item.rollNumber,
              fullName: nextName,
              reset: shouldReset,
              credentialVersion: credVer,
            });
            if (shouldReset) resetUserIds.push(user.id);
          }
          updated += 1;
        }

        if (!profile) {
          profile = profileByUserId.get(user.id) || null;
        }

        if (!profile) {
          const nextProf = {
            userId: user.id,
            fullName: user.fullName,
            email: user.email,
            rollNumber: item.rollNumber,
            branch: item.branch || null,
            section: item.section || null,
            year: item.year || null,
            semester: item.semester || (item.year ? inferSemesterForYear(item.year) : null),
          };
          profileByUserId.set(user.id, nextProf);
          profileByRoll.set(item.rollNumber, nextProf);
          profilesToInsert.push(nextProf);
        } else {
          const nextBranch = item.branch || profile.branch || null;
          const nextSection = item.section || profile.section || null;
          const nextYear = item.year || profile.year || null;
          const nextSemester = item.semester || profile.semester || (nextYear ? inferSemesterForYear(nextYear) : null);

          const profChanged = profile.fullName !== user.fullName
            || profile.email !== user.email
            || profile.rollNumber !== item.rollNumber
            || profile.branch !== nextBranch
            || profile.section !== nextSection
            || profile.year !== nextYear
            || profile.semester !== nextSemester;

          if (profChanged) {
            profile.fullName = user.fullName;
            profile.email = user.email;
            profile.rollNumber = item.rollNumber;
            profile.branch = nextBranch;
            profile.section = nextSection;
            profile.year = nextYear;
            profile.semester = nextSemester;
            profilesToUpdate.push(profile);
          }
        }
      } catch (err) {
        skipped.push({ rollNumber: item.rollNumber, reason: err.message });
      }
    }

    // 1. Bulk insert new users
    for (let i = 0; i < usersToInsert.length; i += BULK_CHUNK_SIZE) {
      const chunk = usersToInsert.slice(i, i + BULK_CHUNK_SIZE);
      await pool.query(
        `insert into public.users
           (id, email, roll_number, branch, full_name, password_hash, credential_version, role, status)
         select * from unnest(
           $1::text[],
           $2::text[],
           $3::text[],
           $4::text[],
           $5::text[],
           $6::text[],
           $7::text[],
           $8::text[],
           $9::text[]
         )
         on conflict (id) do nothing`,
        [
          chunk.map(u => u.id),
          chunk.map(u => u.email),
          chunk.map(u => u.rollNumber),
          chunk.map(u => u.branch),
          chunk.map(u => u.fullName),
          chunk.map(() => defaultHash),
          chunk.map(u => u.credentialVersion),
          chunk.map(() => 'STUDENT'),
          chunk.map(() => 'ACTIVE'),
        ]
      );
    }

    // 2. Bulk update existing users (split into non-reset and reset password batches)
    const updNormal = usersToUpdate.filter(u => !u.reset);
    for (let i = 0; i < updNormal.length; i += BULK_CHUNK_SIZE) {
      const chunk = updNormal.slice(i, i + BULK_CHUNK_SIZE);
      await pool.query(
        `update public.users as u
            set email = v.email,
                roll_number = v.roll_number,
                full_name = v.full_name
           from unnest($1::text[], $2::text[], $3::text[], $4::text[])
                as v(id, email, roll_number, full_name)
          where u.id = v.id`,
        [
          chunk.map(u => u.id),
          chunk.map(u => u.email),
          chunk.map(u => u.rollNumber),
          chunk.map(u => u.fullName),
        ]
      );
    }

    const updReset = usersToUpdate.filter(u => u.reset);
    for (let i = 0; i < updReset.length; i += BULK_CHUNK_SIZE) {
      const chunk = updReset.slice(i, i + BULK_CHUNK_SIZE);
      await pool.query(
        `update public.users as u
            set email = v.email,
                roll_number = v.roll_number,
                full_name = v.full_name,
                password_hash = $5::text,
                credential_version = v.credential_version
           from unnest($1::text[], $2::text[], $3::text[], $4::text[], $6::text[])
                as v(id, email, roll_number, full_name, credential_version)
          where u.id = v.id`,
        [
          chunk.map(u => u.id),
          chunk.map(u => u.email),
          chunk.map(u => u.rollNumber),
          chunk.map(u => u.fullName),
          defaultHash,
          chunk.map(u => u.credentialVersion),
        ]
      );
    }

    if (resetUserIds.length) {
      await pool.query(
        `delete from public.refresh_tokens where user_id = any($1::text[])`,
        [resetUserIds]
      );
    }

    // 3. Bulk insert new student_profiles (preserve schema defaults for handles)
    for (let i = 0; i < profilesToInsert.length; i += BULK_CHUNK_SIZE) {
      const chunk = profilesToInsert.slice(i, i + BULK_CHUNK_SIZE);
      await pool.query(
        `insert into public.student_profiles
           (user_id, full_name, email, roll_number, branch, section, year, semester,
            platform_stats, contests, total_problems_solved, total_contests_attended,
            consistency_streak, skill_score, score_breakdown)
         select v.user_id, v.full_name, v.email, v.roll_number, v.branch, v.section, v.year, v.semester,
                $9::jsonb, '[]'::jsonb, 0, 0, 0, 0, $10::jsonb
           from unnest(
             $1::text[],
             $2::text[],
             $3::text[],
             $4::text[],
             $5::text[],
             $6::text[],
             $7::integer[],
             $8::integer[]
           ) as v(user_id, full_name, email, roll_number, branch, section, year, semester)
         on conflict (user_id) do nothing`,
        [
          chunk.map(p => p.userId),
          chunk.map(p => p.fullName),
          chunk.map(p => p.email),
          chunk.map(p => p.rollNumber),
          chunk.map(p => p.branch),
          chunk.map(p => p.section),
          chunk.map(p => p.year),
          chunk.map(p => p.semester),
          defaultStatsStr,
          defaultBreakdownStr,
        ]
      );
    }

    // 4. Bulk update existing student_profiles (never touch synced handles/stats/contests)
    for (let i = 0; i < profilesToUpdate.length; i += BULK_CHUNK_SIZE) {
      const chunk = profilesToUpdate.slice(i, i + BULK_CHUNK_SIZE);
      await pool.query(
        `update public.student_profiles as p
            set full_name = v.full_name,
                email = v.email,
                roll_number = v.roll_number,
                branch = v.branch,
                section = v.section,
                year = v.year,
                semester = v.semester,
                updated_at = now()
           from unnest(
             $1::text[],
             $2::text[],
             $3::text[],
             $4::text[],
             $5::text[],
             $6::text[],
             $7::integer[],
             $8::integer[]
           ) as v(user_id, full_name, email, roll_number, branch, section, year, semester)
          where p.user_id = v.user_id`,
        [
          chunk.map(p => p.userId),
          chunk.map(p => p.fullName),
          chunk.map(p => p.email),
          chunk.map(p => p.rollNumber),
          chunk.map(p => p.branch),
          chunk.map(p => p.section),
          chunk.map(p => p.year),
          chunk.map(p => p.semester),
        ]
      );
    }

    return { totalRows: deduped.length, created, updated, skipped };
  }

  return {
    getDefaultPasswordHash,

    async upsertStudents(rawRows, { resetPasswords = false, defaultSemester = null, defaultBranch = null, referenceDate = new Date() } = {}) {
      const parsed = rawRows
        .map(row => parseExcelRow(row, { defaultSemester, defaultBranch, referenceDate }))
        .filter(Boolean);
      if (!parsed.length) {
        throw new AppError(400, 'No valid student rows found. Include a "Roll No" column.');
      }

      const deduped = deduplicateParsed(parsed);
      const defaultHash = await getDefaultPasswordHash();

      if (pool && typeof pool.query === 'function') {
        return bulkUpsertWithPool(deduped, { resetPasswords, defaultHash });
      }

      // Fallback for mocked in-memory models used in tests
      let created = 0;
      let updated = 0;
      const skipped = [];

      for (const item of deduped) {
        try {
          let user = await UserModel.findOne({ rollNumber: item.rollNumber });
          let profile = await ProfileModel.findOne({
            rollNumber: new RegExp(`^${item.rollNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
          });

          if (!user && profile?.userId) {
            user = await UserModel.findById(profile.userId);
          }

          if (!user) {
            const targetEmail = item.email || defaultEmailForRoll(item.rollNumber);
            const emailTaken = await UserModel.findOne({ email: targetEmail });
            const safeEmail = emailTaken ? defaultEmailForRoll(item.rollNumber) : targetEmail;
            user = await UserModel.create({
              email: safeEmail,
              rollNumber: item.rollNumber,
              fullName: item.fullName,
              passwordHash: defaultHash,
              role: 'STUDENT',
              status: 'ACTIVE',
              credentialVersion: crypto.randomUUID(),
            });
            created += 1;
          } else {
            user.rollNumber = item.rollNumber;
            const incomingIsPlaceholder = item.fullName === `Student ${item.rollNumber}`;
            const currentIsPlaceholder = !user.fullName || user.fullName === `Student ${item.rollNumber}`;
            if (!incomingIsPlaceholder || currentIsPlaceholder) {
              user.fullName = item.fullName;
            }
            if (item.email && item.email !== user.email && !(await UserModel.exists({ email: item.email }))) {
              user.email = item.email;
            }
            if (resetPasswords && user.role === 'STUDENT') {
              user.passwordHash = defaultHash;
              user.credentialVersion = crypto.randomUUID();
              await RefreshTokenModel.deleteMany({ userId: String(user._id) });
            }
            await user.save();
            updated += 1;
          }

          const userId = String(user._id);
          if (!profile) {
            profile = await ProfileModel.findOne({ userId });
          }

          if (!profile) {
            const nextProfile = {
              userId,
              fullName: user.fullName,
              email: user.email,
              rollNumber: item.rollNumber,
              branch: item.branch,
              section: item.section,
              year: item.year,
              semester: item.semester,
              ...Object.fromEntries(ALL_PLATFORMS.map(pl => [`${pl}Handle`, null])),
              platformStats: emptyStatsJson(),
              contests: [],
              totalProblemsSolved: 0,
              totalContestsAttended: 0,
              consistencyStreak: 0,
              skillScore: 0,
              scoreBreakdown: emptyBreakdownJson(),
              lastSyncedAt: null,
            };
            recalculateSkillScore(nextProfile);
            await ProfileModel.create(nextProfile);
          } else {
            profile.fullName = user.fullName;
            profile.email = user.email;
            profile.rollNumber = item.rollNumber;
            if (item.branch) profile.branch = item.branch;
            if (item.section) profile.section = item.section;
            if (item.year) profile.year = item.year;
            if (item.semester) profile.semester = item.semester;
            await profile.save();
          }
        } catch (err) {
          skipped.push({ rollNumber: item.rollNumber, reason: err.message });
        }
      }

      return { totalRows: deduped.length, created, updated, skipped };
    },

    async importFileBuffer(buffer, { resetPasswords = false, originalName = '', mimeType = '' } = {}) {
      if (!buffer || !buffer.length) throw new AppError(400, 'Upload a non-empty student roster file.');
      const { rows, defaultSemester, source } = extractStudentRowsFromBuffer(buffer, { originalName, mimeType });
      const result = await this.upsertStudents(rows, { resetPasswords, defaultSemester });
      return { ...result, source };
    },

    async importExcelBuffer(buffer, options = {}) {
      return this.importFileBuffer(buffer, options);
    },

    async buildTemplateWorkbook() {
      const profiles = await ProfileModel.find().sort({ rollNumber: 1 });
      const rows = profiles.length
        ? profiles.map(p => ({
            'Roll No': p.rollNumber || '',
            'Full Name': p.fullName || '',
            Branch: p.branch || '',
            Section: p.section || '',
            Year: p.year || '',
            Semester: p.semester || (p.year ? inferSemesterForYear(p.year) : ''),
            Email: p.email && !p.email.endsWith('@students.skillboard.local') ? p.email : '',
          }))
        : [
            {
              'Roll No': '',
              'Full Name': '',
              Branch: '',
              Section: '',
              Year: '',
              Semester: '',
              Email: '',
            },
          ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 12 }, { wch: 10 }, { wch: 7 }, { wch: 10 }, { wch: 30 }];
      XLSX.utils.book_append_sheet(wb, ws, 'RVRJC_Students');
      return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    },

    async listStudents({ q = '', branch = '', section = '' } = {}) {
      const query = String(q || '').trim().toLowerCase();
      const b = String(branch || '').trim().toUpperCase();
      const s = String(section || '').trim().toUpperCase();

      const profiles = await ProfileModel.find().sort({ skillScore: -1, rollNumber: 1 });
      return profiles
        .filter(p => !b || (p.branch || '').toUpperCase() === b)
        .filter(p => !s || (p.section || '').toUpperCase() === s)
        .filter(
          p =>
            !query ||
            [p.rollNumber, p.fullName, p.email, p.branch, p.section].some(v => String(v || '').toLowerCase().includes(query))
        )
        .map(p => ({
          userId: p.userId,
          rollNumber: p.rollNumber || '',
          fullName: p.fullName,
          email: p.email,
          branch: p.branch || '',
          section: p.section || '',
          year: p.year || '',
          semester: p.semester || (p.year ? p.year * 2 - 1 : ''),
          skillScore: p.skillScore || 0,
          totalProblemsSolved: p.totalProblemsSolved || 0,
          totalContestsAttended: p.totalContestsAttended || 0,
          consistencyStreak: p.consistencyStreak || 0,
          leetcodeRating: p.platformStats?.leetcode?.currentRating || 0,
          codechefRating: p.platformStats?.codechef?.currentRating || 0,
          codeforcesRating: p.platformStats?.codeforces?.currentRating || 0,
          githubContributions: p.platformStats?.github?.contributions || 0,
          connectedCount: ALL_PLATFORMS.filter(pl => Boolean(p[`${pl}Handle`])).length,
          lastSyncedAt: p.lastSyncedAt || null,
        }));
    },

    async updateDefaultPassword(adminUser, { newPassword, applyToAllStudents = false } = {}) {
      validatePassword(newPassword);
      const nextHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      await SettingModel.findByIdAndUpdate(
        SETTINGS_ID,
        { $set: { defaultStudentPasswordHash: nextHash, updatedBy: adminUser.email } },
        { upsert: true, new: true }
      );

      let updatedStudents = 0;
      if (applyToAllStudents) {
        const res = await UserModel.updateMany(
          { role: 'STUDENT' },
          { $set: { passwordHash: nextHash, credentialVersion: crypto.randomUUID() } }
        );
        updatedStudents = res.modifiedCount || 0;
        const students = await UserModel.find({ role: 'STUDENT' }, { _id: 1 });
        await RefreshTokenModel.deleteMany({ userId: { $in: students.map(s => String(s._id)) } });
      }
      return { updatedStudents, appliedToAll: Boolean(applyToAllStudents) };
    },

    async resetStudentPassword(rollNumberRaw, customPassword) {
      const roll = normalizeRoll(rollNumberRaw);
      const user = await UserModel.findOne({ rollNumber: roll, role: 'STUDENT' });
      if (!user) throw new AppError(404, `Student ${roll} not found.`);

      let nextHash;
      if (customPassword) {
        validatePassword(customPassword);
        nextHash = await bcrypt.hash(customPassword, BCRYPT_ROUNDS);
      } else {
        nextHash = await getDefaultPasswordHash();
      }
      user.passwordHash = nextHash;
      user.credentialVersion = crypto.randomUUID();
      await user.save();
      await RefreshTokenModel.deleteMany({ userId: String(user._id) });
      return { rollNumber: roll, resetToDefault: !customPassword };
    },
  };
}
