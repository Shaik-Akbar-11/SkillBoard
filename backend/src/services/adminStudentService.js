import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import * as XLSX from 'xlsx';
import { AppError } from '../middleware/auth.js';
import { ALL_PLATFORMS, createNotConnectedStats } from '../models/StudentProfile.js';
import { recalculateSkillScore } from './skillScoreCalculator.js';

export const COMMON_DEFAULT_PASSWORD = process.env.DEFAULT_STUDENT_PASSWORD || 'SkillBoard@11';
const SETTINGS_ID = 'global';
const BCRYPT_ROUNDS = 12;

function normalizeRoll(raw) {
  return String(raw || '').trim().toUpperCase().replace(/\s+/g, '');
}

function defaultEmailForRoll(roll) {
  return `${roll.toLowerCase()}@students.skillboard.local`;
}

function pickField(row, keys) {
  for (const k of Object.keys(row || {})) {
    const clean = k.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (keys.includes(clean)) {
      const v = row[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        return String(v).trim();
      }
    }
  }
  return '';
}

function parseExcelRow(row) {
  const rollNumber = normalizeRoll(pickField(row, ['rollno', 'rollnumber', 'roll', 'regno', 'htno', 'username', 'id']));
  if (!rollNumber) return null;

  const fullName = pickField(row, ['name', 'fullname', 'studentname', 'student']);
  const branch = pickField(row, ['branch', 'dept', 'department']).toUpperCase();
  const section = pickField(row, ['section', 'sec']).toUpperCase();
  const yearRaw = pickField(row, ['year', 'yr']);
  const yearNum = yearRaw ? Number.parseInt(yearRaw, 10) : null;
  const year = yearNum >= 1 && yearNum <= 4 ? yearNum : null;
  const email = pickField(row, ['email', 'emailaddress', 'mail']).toLowerCase();

  return {
    rollNumber,
    fullName: fullName || `Student ${rollNumber}`,
    branch: branch || null,
    section: section || null,
    year,
    email: email || null,
  };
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

export function createAdminStudentService({ UserModel, ProfileModel, RefreshTokenModel, SettingModel }) {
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

  return {
    getDefaultPasswordHash,

    async upsertStudents(rawRows, { resetPasswords = false } = {}) {
      const parsed = rawRows.map(parseExcelRow).filter(Boolean);
      if (!parsed.length) {
        throw new AppError(400, 'No valid student rows found. Include a "Roll No" column.');
      }

      const defaultHash = await getDefaultPasswordHash();
      let created = 0;
      let updated = 0;
      const skipped = [];

      for (const item of parsed) {
        try {
          // Match existing student by rollNumber on User OR on StudentProfile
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
            // Only overwrite name if row provides a real non-placeholder name (or user currently has placeholder)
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
              ...Object.fromEntries(ALL_PLATFORMS.map(pl => [`${pl}Handle`, null])),
              platformStats: Object.fromEntries(ALL_PLATFORMS.map(pl => [pl, createNotConnectedStats(pl)])),
              contests: [],
              totalProblemsSolved: 0,
              totalContestsAttended: 0,
              consistencyStreak: 0,
              skillScore: 0,
              scoreBreakdown: { problems: 0, ratings: 0, contests: 0, consistency: 0, github: 0, hackerrank: 0 },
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
            await profile.save();
          }
        } catch (err) {
          skipped.push({ rollNumber: item.rollNumber, reason: err.message });
        }
      }

      return { totalRows: parsed.length, created, updated, skipped };
    },

    async importExcelBuffer(buffer, { resetPasswords = false } = {}) {
      if (!buffer || !buffer.length) throw new AppError(400, 'Upload a valid Excel (.xlsx, .xls) or CSV file.');
      const wb = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new AppError(400, 'Excel file contains no sheets.');
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { defval: '' });
      return this.upsertStudents(rows, { resetPasswords });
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
            Email: p.email && !p.email.endsWith('@students.skillboard.local') ? p.email : '',
          }))
        : [
            {
              'Roll No': '',
              'Full Name': '',
              Branch: '',
              Section: '',
              Year: '',
              Email: '',
            },
          ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 12 }, { wch: 10 }, { wch: 7 }, { wch: 30 }];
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
