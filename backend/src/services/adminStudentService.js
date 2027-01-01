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
  'rollno', 'rollnumber', 'rollnum', 'roll', 'rno',
  'regno', 'regdno', 'regnumber', 'regdnumber', 'registrationno', 'registrationnumber',
  'htno', 'hallticket', 'hallticketno', 'hallticketnumber', 'hno',
  'studentid', 'studid', 'pin', 'pinno', 'pinnumber', 'usn',
  'admno', 'admissionno', 'enrolno', 'enrollno', 'enrollmentno', 'enrolmentno',
  'username', 'id', 'idno', 'code', 'redgno', 'regd',
];
const NAME_HEADER_KEYS = [
  'fullname', 'studentname', 'studentsname', 'studname', 'sname',
  'nameofstudent', 'nameofthestudent', 'nameofstudents',
  'candidatename', 'candidatesname', 'nameofcandidate', 'nameofthecandidate',
  'name', 'names', 'student',
];
const NAME_EXCLUDE_SUBSTR = [
  'father', 'mother', 'parent', 'guardian', 'college', 'school', 'inst',
  'branch', 'dept', 'department', 'course', 'program', 'subject', 'paper',
  'mentor', 'advisor', 'faculty', 'teacher', 'hod', 'incharge', 'guide',
  'company', 'org', 'event', 'file', 'sheet', 'section', 'username', 'hostel',
];
const BRANCH_HEADER_KEYS = ['branch', 'dept', 'department', 'program', 'course', 'stream', 'programme', 'disc', 'discipline'];
const SECTION_HEADER_KEYS = ['section', 'sec', 'division', 'div', 'batch', 'grp', 'group'];
const YEAR_HEADER_KEYS = ['year', 'yr', 'academicyear', 'studyyear', 'currentyear', 'stdyear'];
const SEM_HEADER_KEYS = ['semester', 'sem', 'currentsem', 'currentsemester'];
const CGPA_HEADER_KEYS = ['cgpa', 'gpa', 'overallcgpa', 'currentcgpa', 'cumulativegpa', 'finalcgpa', 'cgpa10', 'aggregatecgpa', 'sgpa'];
const EMAIL_HEADER_KEYS = ['email', 'emailaddress', 'mail', 'mailid', 'studentemail', 'collegeemail', 'emailid'];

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

const KNOWN_BRANCH_VALUES = new Set([
  'CSE', 'CSM', 'CSD', 'CSBS', 'CSC', 'CSO', 'CAI', 'CSIT', 'CS', 'IT',
  'ECE', 'EEE', 'ME', 'MECH', 'CE', 'CIVIL', 'CHE', 'CHEM', 'AI', 'AIML', 'DS', 'BT', 'IOT',
]);

const GENDER_TOKENS = new Set(['M', 'F', 'MALE', 'FEMALE', 'OTHER', 'O', 'B', 'G', 'BOY', 'GIRL']);

function normalizeRoll(raw) {
  return String(raw || '').trim().toUpperCase().replace(/[\s\-_./]+/g, '');
}

function defaultEmailForRoll(roll) {
  return `${roll.toLowerCase()}@students.skillboard.local`;
}

function cleanHeaderKey(k) {
  return String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function isRollHeader(h) {
  const c = cleanHeaderKey(h);
  if (!c) return false;
  if (ROLL_HEADER_KEYS.includes(c)) return true;
  if (/(roll|regd?no|regnumber|registration|hallticket|htno|enrol|admno|usn|pinno)/.test(c)) return true;
  return false;
}

function isNameHeader(h) {
  const c = cleanHeaderKey(h);
  if (!c) return false;
  if (NAME_EXCLUDE_SUBSTR.some(bad => c.includes(bad))) return false;
  if (NAME_HEADER_KEYS.includes(c)) return true;
  if (c.includes('name')) return true;
  return false;
}

function isBranchHeader(h) {
  const c = cleanHeaderKey(h);
  return BRANCH_HEADER_KEYS.includes(c) || c.includes('branch') || c.includes('dept') || c.includes('department');
}

function isSectionHeader(h) {
  const c = cleanHeaderKey(h);
  return SECTION_HEADER_KEYS.includes(c) || c === 'secno' || c.includes('section');
}

function isYearHeader(h) {
  const c = cleanHeaderKey(h);
  return YEAR_HEADER_KEYS.includes(c) || c.includes('academicyear') || c.includes('studyyear');
}

function isSemHeader(h) {
  const c = cleanHeaderKey(h);
  return SEM_HEADER_KEYS.includes(c) || c.includes('semester');
}

function isCgpaHeader(h) {
  const c = cleanHeaderKey(h);
  return CGPA_HEADER_KEYS.includes(c) || c.includes('cgpa');
}

function parseCgpaValue(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().replace(/,/g, '.');
  if (!s || /^(-|na|n\/a|nil|null|ab|absent)$/i.test(s)) return null;
  const match = s.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const n = Number.parseFloat(match[1]);
  if (!Number.isFinite(n) || n < 0 || n > 10) return null;
  return Math.round(n * 100 + 1e-9) / 100;
}

function isEmailHeader(h) {
  const c = cleanHeaderKey(h);
  return EMAIL_HEADER_KEYS.includes(c) || c.includes('email') || c.includes('mailid');
}

function normalizeBranchToken(raw) {
  const s = String(raw || '').trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (!s) return '';
  if (s === 'CIVIL') return 'CE';
  if (s === 'MECH') return 'ME';
  if (s === 'CHEM') return 'CHE';
  if (s === 'AIML') return 'CSM';
  return s;
}

function normalizeSectionToken(raw) {
  const s = String(raw || '').trim().toUpperCase();
  if (!s) return '';
  const m = s.match(/^(?:SEC(?:TION)?[\s\-:]*)?([A-F1-6])$/);
  if (m) return m[1];
  const m2 = s.match(/[-_\s]([A-F])$/);
  if (m2) return m2[1];
  return s.length <= 4 ? s : '';
}

function inferBranchHint(text) {
  const s = String(text || '').toUpperCase();
  const match = s.match(/\b(CSBS|CSIT|AIML|CSM|CSD|CSE|ECE|EEE|CIVIL|MECH|CHEM|IT|ME|CE|CHE|BT|AI)\b/);
  return match ? normalizeBranchToken(match[1]) : null;
}

function inferSectionHint(text) {
  const s = String(text || '').toUpperCase();
  const m1 = s.match(/\bSEC(?:TION)?[\s\-:_]*([A-F])\b/);
  if (m1) return m1[1];
  const m2 = s.match(/\b(?:CSE|CSM|CSD|CSBS|IT|ECE|EEE|ME|CE)[\s\-_]+([A-F])\b/);
  if (m2) return m2[1];
  const m3 = s.match(/^\s*([A-F])\s*$/);
  if (m3) return m3[1];
  return null;
}

function pickBestField(row, matcher, preferredKeys = []) {
  const entries = Object.entries(row || {}).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  // 1. Exact priority order
  for (const pk of preferredKeys) {
    for (const [k, v] of entries) {
      if (cleanHeaderKey(k) === pk) return String(v).trim();
    }
  }
  // 2. Fuzzy matcher fallback
  for (const [k, v] of entries) {
    if (matcher(k)) return String(v).trim();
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

function looksLikeStudentName(val) {
  const s = String(val || '').replace(/\s+/g, ' ').trim();
  if (s.length < 3 || s.length > 80) return false;
  if (/[0-9@]/.test(s)) return false;
  if (looksLikeRollToken(s)) return false;
  const upper = s.toUpperCase();
  if (GENDER_TOKENS.has(upper) || KNOWN_BRANCH_VALUES.has(upper)) return false;
  if (/^(S\.?\s*NO|SL\.?\s*NO|NAME|FULL\s*NAME|STUDENT\s*NAME|ROLL\s*NO|REGD?\s*NO|BRANCH|SECTION|SEC|REMARKS?|SIGNATURE|SIGN|ABSENT|PRESENT|TOTAL|NA|N\/A|NIL|NULL|PASS|FAIL|DETAINED|ON\s*ROLLS?)$/i.test(s)) {
    return false;
  }
  return /^[A-Za-z][A-Za-z.\s,'()-]{2,79}$/.test(s);
}

function parseExcelRow(row, { defaultBranch = null, defaultSection = null, defaultSemester = null, referenceDate = new Date() } = {}) {
  const rawRoll = pickBestField(row, isRollHeader, ROLL_HEADER_KEYS);
  const rollNumber = normalizeRoll(rawRoll);
  if (!rollNumber || !/[0-9]/.test(rollNumber) || /^(roll|reg|htno|s\.?no|sl\.?no|total|count|grandtotal)$/i.test(rollNumber)) {
    return null;
  }
  // Ignore pure serial numbers like "1", "2", "150"
  if (/^\d{1,4}$/.test(rollNumber)) {
    return null;
  }

  let fullName = pickBestField(row, isNameHeader, NAME_HEADER_KEYS).replace(/\s+/g, ' ').trim();
  // Clean obvious non-name values (e.g. if a mis-labeled column picked "M" or roll number)
  if (fullName && (fullName.toUpperCase() === rollNumber || GENDER_TOKENS.has(fullName.toUpperCase()) || /^\d+$/.test(fullName))) {
    fullName = '';
  }

  const rawBranch = normalizeBranchToken(pickBestField(row, isBranchHeader, BRANCH_HEADER_KEYS));
  const branch = (rawBranch && KNOWN_BRANCH_VALUES.has(rawBranch) ? rawBranch : '') || inferBranchFromRoll(rollNumber) || defaultBranch || rawBranch || null;
  const rawSec = normalizeSectionToken(pickBestField(row, isSectionHeader, SECTION_HEADER_KEYS));
  const section = rawSec || defaultSection || null;

  const yearRaw = pickBestField(row, isYearHeader, YEAR_HEADER_KEYS);
  const yearMatch = yearRaw.match(/([1-4])/);
  const explicitYear = yearMatch ? Number.parseInt(yearMatch[1], 10) : null;

  const semRaw = pickBestField(row, isSemHeader, SEM_HEADER_KEYS);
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

  const email = pickBestField(row, isEmailHeader, EMAIL_HEADER_KEYS).toLowerCase();
  const cgpa = parseCgpaValue(pickBestField(row, isCgpaHeader, CGPA_HEADER_KEYS));

  return {
    rollNumber,
    fullName: fullName || `Student ${rollNumber}`,
    branch: branch || null,
    section,
    year: year >= 1 && year <= 4 ? year : null,
    semester: semester >= 1 && semester <= 8 ? semester : null,
    cgpa,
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
      cgpa: item.cgpa !== null && item.cgpa !== undefined ? item.cgpa : (prev.cgpa ?? null),
      email: item.email || prev.email || null,
    });
  }
  return [...map.values()];
}

function findHeaderRowIndex(matrix) {
  let bestIdx = -1;
  let bestScore = 0;
  const maxScan = Math.min(matrix.length, 30);
  for (let i = 0; i < maxScan; i += 1) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const labels = row.map(v => String(v || '').trim()).filter(Boolean);
    if (!labels.length) continue;
    let score = 0;
    if (labels.some(isRollHeader)) score += 6;
    if (labels.some(isNameHeader)) score += 4;
    if (labels.some(isBranchHeader)) score += 2;
    if (labels.some(isSectionHeader)) score += 2;
    if (labels.some(isYearHeader)) score += 1;
    if (labels.some(isSemHeader)) score += 1;
    if (labels.some(isEmailHeader)) score += 1;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 6 ? bestIdx : -1;
}

function buildEffectiveHeaders(matrix, headerIdx) {
  const row = matrix[headerIdx] || [];
  const nextRow = matrix[headerIdx + 1] || [];
  // Detect merged two-row headers (e.g. header row has blanks filled in the immediate sub-row)
  const nextLooksLikeSubHeader = nextRow.some(cell => {
    const s = String(cell || '').trim();
    return s && (isRollHeader(s) || isNameHeader(s) || isSectionHeader(s) || isBranchHeader(s));
  }) && !nextRow.some(looksLikeRollToken);

  const width = Math.max(row.length, nextLooksLikeSubHeader ? nextRow.length : 0);
  const headers = [];
  for (let c = 0; c < width; c += 1) {
    const top = String(row[c] || '').trim();
    const sub = nextLooksLikeSubHeader ? String(nextRow[c] || '').trim() : '';
    headers.push(sub || top || `col_${c}`);
  }
  return { headers, dataStartIdx: headerIdx + (nextLooksLikeSubHeader ? 2 : 1) };
}

function matrixToObjects(matrix, headerIdx) {
  const { headers, dataStartIdx } = buildEffectiveHeaders(matrix, headerIdx);
  const out = [];
  for (let r = dataStartIdx; r < matrix.length; r += 1) {
    const line = matrix[r];
    if (!Array.isArray(line)) continue;
    let hasValue = false;
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      const val = line[c];
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        hasValue = true;
      }
      const key = headers[c];
      // Preserve first non-empty value if duplicate header labels exist
      if (!(key in obj) || String(obj[key]).trim() === '') {
        obj[key] = val ?? '';
      }
    }
    if (hasValue) out.push(obj);
  }
  return out;
}

/**
 * Fallback 2D column-role inference for sheets with unusual or missing headers:
 * scans each column for roll numbers, student names, branches, sections, emails.
 */
function extractFromMatrixByColumns(matrix) {
  if (!matrix.length) return [];
  const maxCols = matrix.reduce((m, r) => Math.max(m, Array.isArray(r) ? r.length : 0), 0);
  if (maxCols === 0) return [];

  const rollCounts = new Array(maxCols).fill(0);
  const nameCounts = new Array(maxCols).fill(0);
  const branchCounts = new Array(maxCols).fill(0);
  const secCounts = new Array(maxCols).fill(0);
  const emailCounts = new Array(maxCols).fill(0);

  for (const row of matrix) {
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < maxCols; c += 1) {
      const raw = String(row[c] ?? '').trim();
      if (!raw) continue;
      if (looksLikeRollToken(raw)) rollCounts[c] += 1;
      else if (raw.includes('@') && /\S+@\S+\.\S+/.test(raw)) emailCounts[c] += 1;
      else if (KNOWN_BRANCH_VALUES.has(normalizeBranchToken(raw))) branchCounts[c] += 1;
      else if (/^[A-F]$/.test(raw.toUpperCase())) secCounts[c] += 1;
      else if (looksLikeStudentName(raw)) nameCounts[c] += 1;
    }
  }

  const bestCol = (counts, minCount, exclude = -1) => {
    let best = -1;
    let max = minCount - 1;
    for (let c = 0; c < counts.length; c += 1) {
      if (c === exclude) continue;
      if (counts[c] > max) {
        max = counts[c];
        best = c;
      }
    }
    return best;
  };

  const rollCol = bestCol(rollCounts, 1);
  if (rollCol < 0) return [];
  const nameCol = bestCol(nameCounts, Math.max(1, Math.floor(rollCounts[rollCol] * 0.25)), rollCol);
  const branchCol = bestCol(branchCounts, Math.max(2, Math.floor(rollCounts[rollCol] * 0.3)), rollCol);
  const secCol = bestCol(secCounts, Math.max(2, Math.floor(rollCounts[rollCol] * 0.3)), rollCol);
  const emailCol = bestCol(emailCounts, 1, rollCol);

  const out = [];
  for (const row of matrix) {
    if (!Array.isArray(row)) continue;
    const rawRoll = String(row[rollCol] ?? '').trim();
    if (!looksLikeRollToken(rawRoll)) continue;
    const obj = { 'Roll No': rawRoll };
    if (nameCol >= 0) {
      const cand = String(row[nameCol] ?? '').replace(/\s+/g, ' ').trim();
      if (looksLikeStudentName(cand)) obj['Full Name'] = cand;
    }
    if (!obj['Full Name']) {
      // Check other cells on the same row for a valid name
      for (let c = 0; c < row.length; c += 1) {
        if (c === rollCol || c === branchCol || c === secCol || c === emailCol) continue;
        const cand = String(row[c] ?? '').replace(/\s+/g, ' ').trim();
        if (looksLikeStudentName(cand)) {
          obj['Full Name'] = cand;
          break;
        }
      }
    }
    if (branchCol >= 0 && row[branchCol]) obj.Branch = String(row[branchCol]).trim();
    if (secCol >= 0 && row[secCol]) obj.Section = String(row[secCol]).trim();
    if (emailCol >= 0 && row[emailCol]) obj.Email = String(row[emailCol]).trim();
    out.push(obj);
  }
  return out;
}

/**
 * Fallback scanner for sheets containing multiple side-by-side tables or free-form rows
 * (e.g., roll numbers placed anywhere in a row with a name in an adjacent cell).
 */
function extractFromMatrixRowScan(matrix) {
  const out = [];
  const seen = new Set();
  for (const row of matrix) {
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c += 1) {
      const cell = String(row[c] ?? '').trim();
      if (!looksLikeRollToken(cell)) continue;
      const roll = normalizeRoll(cell);
      if (seen.has(roll)) continue;
      seen.add(roll);
      const obj = { 'Roll No': roll };
      // Prefer right-adjacent cell(s), then left-adjacent
      const candidates = [c + 1, c + 2, c - 1, c + 3].filter(idx => idx >= 0 && idx < row.length);
      for (const idx of candidates) {
        const val = String(row[idx] ?? '').replace(/\s+/g, ' ').trim();
        if (looksLikeStudentName(val)) {
          obj['Full Name'] = val;
          break;
        }
      }
      out.push(obj);
    }
  }
  return out;
}

function extractRowsFromFreeText(text, { defaultSemester = null, referenceDate = new Date() } = {}) {
  const lines = String(text || '').split(/\r?\n/);
  const rows = [];
  const seen = new Set();

  // First try structured delimited rows (CSV/TSV/pipe/semicolon)
  for (const delim of ['\t', ',', ';', '|']) {
    const splitLines = lines
      .map(l => l.trim())
      .filter(l => l && l.includes(delim))
      .map(l => l.split(delim).map(s => s.trim().replace(/^"|"$/g, '')));
    if (splitLines.length >= 2) {
      const hdrIdx = findHeaderRowIndex(splitLines);
      if (hdrIdx >= 0) {
        const objs = matrixToObjects(splitLines, hdrIdx);
        const parsed = objs.map(o => parseExcelRow(o, { defaultSemester, referenceDate })).filter(Boolean);
        if (parsed.length) return objs;
      }
      const byCols = extractFromMatrixByColumns(splitLines);
      if (byCols.length) return byCols;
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
      const after = line.slice(match.index + match[0].length).replace(/^[\s,|\-:\t]+/, '');
      const parts = after.split(/[\t,|;]/).map(s => s.replace(/\s{2,}.*$/, '').trim());
      const nameAfter = parts.find(looksLikeStudentName) || '';
      const before = line.slice(0, match.index).replace(/[\s,|\-:\t]+$/, '');
      const nameBefore = before.split(/[\t,|;]/).reverse().map(s => s.trim()).find(looksLikeStudentName) || '';
      rows.push({
        'Roll No': roll,
        'Full Name': nameAfter || nameBefore || `Student ${roll}`,
      });
    }
  }
  return rows;
}

export function extractStudentRowsFromBuffer(buffer, { originalName = '', mimeType = '', referenceDate = new Date() } = {}) {
  const ext = String(originalName || '').toLowerCase().split('.').pop() || '';
  const fileSem = inferSemesterHint(originalName);
  const fileBranch = inferBranchHint(originalName);
  const fileSection = inferSectionHint(originalName);

  // 1. JSON upload
  const textSample = buffer.slice(0, Math.min(buffer.length, 4096)).toString('utf8').trimStart();
  if (ext === 'json' || String(mimeType).includes('json') || textSample.startsWith('[') || textSample.startsWith('{')) {
    try {
      const data = JSON.parse(buffer.toString('utf8'));
      const list = Array.isArray(data) ? data : (data?.students || data?.rows || data?.data || []);
      if (Array.isArray(list) && list.length) {
        return {
          rows: list,
          defaultSemester: fileSem,
          defaultBranch: fileBranch,
          defaultSection: fileSection,
          sheetsProcessed: 1,
          sheetNames: ['json'],
          source: 'json',
        };
      }
    } catch {
      // Continue to spreadsheet/text fallback
    }
  }

  // 2. Spreadsheet & tabular formats — COMBINE ALL SHEETS containing student rows!
  try {
    const wb = XLSX.read(buffer, { type: 'buffer', cellDates: false });
    const combinedParsed = [];
    const sheetNamesUsed = [];
    let primarySem = fileSem;

    for (const sheetName of wb.SheetNames || []) {
      const ws = wb.Sheets[sheetName];
      if (!ws) continue;
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', blankrows: false });
      if (!matrix.length) continue;

      // Capture branch/section/semester hints from the top banner rows + sheet name
      const topBanner = matrix.slice(0, 6).map(r => (Array.isArray(r) ? r.join(' ') : '')).join(' ');
      const sheetSem = inferSemesterHint(`${originalName} ${sheetName} ${topBanner}`) || fileSem;
      const sheetBranch = inferBranchHint(sheetName) || fileBranch || inferBranchHint(topBanner);
      const sheetSection = inferSectionHint(sheetName) || fileSection;
      const ctx = {
        defaultBranch: sheetBranch,
        defaultSection: sheetSection,
        defaultSemester: sheetSem,
        referenceDate,
      };

      let sheetParsed = [];

      // Strategy A: Header-based extraction
      const headerIdx = findHeaderRowIndex(matrix);
      if (headerIdx >= 0) {
        const objs = matrixToObjects(matrix, headerIdx);
        sheetParsed = objs.map(o => parseExcelRow(o, ctx)).filter(Boolean);
      }

      // Strategy B: 2D column-role inference (handles missing/unusual headers & merged cells)
      const byCols = extractFromMatrixByColumns(matrix);
      const colParsed = byCols.map(o => parseExcelRow(o, ctx)).filter(Boolean);

      // Prefer Strategy B if Strategy A missed lots of rows OR missed almost all student names!
      const namedRatio = list => (list.length ? list.filter(x => x.fullName && x.fullName !== `Student ${x.rollNumber}`).length / list.length : 0);
      if (colParsed.length > sheetParsed.length || (colParsed.length >= sheetParsed.length * 0.9 && namedRatio(colParsed) > namedRatio(sheetParsed) + 0.1)) {
        sheetParsed = colParsed;
      }

      // Strategy C: Direct cell scan (handles side-by-side or irregular tables)
      const byScan = extractFromMatrixRowScan(matrix);
      const scanParsed = byScan.map(o => parseExcelRow(o, ctx)).filter(Boolean);
      if (scanParsed.length > sheetParsed.length) {
        // Enrich scan results with any names/branches/sections found by A/B
        sheetParsed = deduplicateParsed([...sheetParsed, ...scanParsed]);
      }

      if (sheetParsed.length) {
        sheetNamesUsed.push(sheetName);
        if (!primarySem && sheetSem) primarySem = sheetSem;
        combinedParsed.push(...sheetParsed);
      }
    }

    const deduped = deduplicateParsed(combinedParsed);
    if (deduped.length) {
      return {
        parsed: deduped,
        rows: deduped.map(d => ({
          'Roll No': d.rollNumber,
          'Full Name': d.fullName,
          Branch: d.branch || '',
          Section: d.section || '',
          Year: d.year || '',
          Semester: d.semester || '',
          CGPA: d.cgpa ?? '',
          Email: d.email || '',
        })),
        defaultSemester: primarySem,
        defaultBranch: fileBranch,
        defaultSection: fileSection,
        sheetsProcessed: sheetNamesUsed.length,
        sheetNames: sheetNamesUsed,
        source: 'sheet',
      };
    }
  } catch {
    // Fall through to text extraction for arbitrary files
  }

  // 3. Plain text / delimited / arbitrary file fallback
  const asUtf8 = buffer.toString('utf8');
  const fromText = extractRowsFromFreeText(asUtf8, { defaultSemester: fileSem, referenceDate });
  if (fromText.length) {
    return {
      rows: fromText,
      defaultSemester: fileSem,
      defaultBranch: fileBranch,
      defaultSection: fileSection,
      sheetsProcessed: 1,
      sheetNames: ['text'],
      source: 'text',
    };
  }

  const asLatin = buffer.toString('latin1');
  const fromLatin = extractRowsFromFreeText(asLatin, { defaultSemester: fileSem, referenceDate });
  if (fromLatin.length) {
    return {
      rows: fromLatin,
      defaultSemester: fileSem,
      defaultBranch: fileBranch,
      defaultSection: fileSection,
      sheetsProcessed: 1,
      sheetNames: ['binary'],
      source: 'binary-scan',
    };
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
      pool.query(`select user_id, roll_number, full_name, email, branch, section, year, semester, cgpa from public.student_profiles`),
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
        cgpa: p.cgpa !== null && p.cgpa !== undefined ? Number(p.cgpa) : null,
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
    let namedCount = 0;
    let cgpaCount = 0;

    const defaultStatsStr = JSON.stringify(emptyStatsJson());
    const defaultBreakdownStr = JSON.stringify(emptyBreakdownJson());

    for (const item of deduped) {
      if (item.fullName && item.fullName !== `Student ${item.rollNumber}`) {
        namedCount += 1;
      }
      if (item.cgpa !== null && item.cgpa !== undefined) {
        cgpaCount += 1;
      }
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
            cgpa: item.cgpa !== null && item.cgpa !== undefined ? item.cgpa : null,
          };
          profileByUserId.set(user.id, nextProf);
          profileByRoll.set(item.rollNumber, nextProf);
          profilesToInsert.push(nextProf);
        } else {
          const nextBranch = item.branch || profile.branch || null;
          const nextSection = item.section || profile.section || null;
          const nextYear = item.year || profile.year || null;
          const nextSemester = item.semester || profile.semester || (nextYear ? inferSemesterForYear(nextYear) : null);
          const nextCgpa = item.cgpa !== null && item.cgpa !== undefined ? item.cgpa : (profile.cgpa ?? null);

          const profChanged = profile.fullName !== user.fullName
            || profile.email !== user.email
            || profile.rollNumber !== item.rollNumber
            || profile.branch !== nextBranch
            || profile.section !== nextSection
            || profile.year !== nextYear
            || profile.semester !== nextSemester
            || profile.cgpa !== nextCgpa;

          if (profChanged) {
            profile.fullName = user.fullName;
            profile.email = user.email;
            profile.rollNumber = item.rollNumber;
            profile.branch = nextBranch;
            profile.section = nextSection;
            profile.year = nextYear;
            profile.semester = nextSemester;
            profile.cgpa = nextCgpa;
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
           (user_id, full_name, email, roll_number, branch, section, year, semester, cgpa,
            platform_stats, contests, total_problems_solved, total_contests_attended,
            consistency_streak, skill_score, score_breakdown)
         select v.user_id, v.full_name, v.email, v.roll_number, v.branch, v.section, v.year, v.semester, v.cgpa,
                $10::jsonb, '[]'::jsonb, 0, 0, 0, 0, $11::jsonb
           from unnest(
             $1::text[],
             $2::text[],
             $3::text[],
             $4::text[],
             $5::text[],
             $6::text[],
             $7::integer[],
             $8::integer[],
             $9::double precision[]
           ) as v(user_id, full_name, email, roll_number, branch, section, year, semester, cgpa)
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
          chunk.map(p => p.cgpa),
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
                cgpa = v.cgpa,
                updated_at = now()
           from unnest(
             $1::text[],
             $2::text[],
             $3::text[],
             $4::text[],
             $5::text[],
             $6::text[],
             $7::integer[],
             $8::integer[],
             $9::double precision[]
           ) as v(user_id, full_name, email, roll_number, branch, section, year, semester, cgpa)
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
          chunk.map(p => p.cgpa),
        ]
      );
    }

    return {
      totalRows: deduped.length,
      created,
      updated,
      namedCount,
      cgpaCount,
      placeholderCount: deduped.length - namedCount,
      skipped,
    };
  }

  return {
    getDefaultPasswordHash,

    async upsertStudents(rawRows, { resetPasswords = false, defaultSemester = null, defaultBranch = null, defaultSection = null, preParsed = null, referenceDate = new Date() } = {}) {
      const parsed = Array.isArray(preParsed) && preParsed.length
        ? preParsed
        : rawRows
            .map(row => parseExcelRow(row, { defaultSemester, defaultBranch, defaultSection, referenceDate }))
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
      let namedCount = 0;
      const skipped = [];

      for (const item of deduped) {
        if (item.fullName && item.fullName !== `Student ${item.rollNumber}`) namedCount += 1;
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
              cgpa: item.cgpa !== null && item.cgpa !== undefined ? item.cgpa : null,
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
            if (item.cgpa !== null && item.cgpa !== undefined) profile.cgpa = item.cgpa;
            await profile.save();
          }
        } catch (err) {
          skipped.push({ rollNumber: item.rollNumber, reason: err.message });
        }
      }

      const cgpaCount = deduped.filter(x => x.cgpa !== null && x.cgpa !== undefined).length;
      return { totalRows: deduped.length, created, updated, namedCount, cgpaCount, placeholderCount: deduped.length - namedCount, skipped };
    },

    async importFileBuffer(buffer, { resetPasswords = false, originalName = '', mimeType = '' } = {}) {
      if (!buffer || !buffer.length) throw new AppError(400, 'Upload a non-empty student roster file.');
      const extracted = extractStudentRowsFromBuffer(buffer, { originalName, mimeType });
      const result = await this.upsertStudents(extracted.rows, {
        resetPasswords,
        defaultSemester: extracted.defaultSemester,
        defaultBranch: extracted.defaultBranch,
        defaultSection: extracted.defaultSection,
        preParsed: extracted.parsed || null,
      });
      return {
        ...result,
        source: extracted.source,
        sheetsProcessed: extracted.sheetsProcessed || 1,
        sheetNames: extracted.sheetNames || [],
      };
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
            CGPA: p.cgpa ?? '',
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
              CGPA: '',
              Email: '',
            },
          ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 12 }, { wch: 10 }, { wch: 7 }, { wch: 10 }, { wch: 9 }, { wch: 30 }];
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
          cgpa: p.cgpa !== null && p.cgpa !== undefined ? Number(p.cgpa) : null,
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
