import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { AppError } from '../middleware/auth.js';
import { ACCESS_TOKEN_SECONDS, REFRESH_SESSION_SECONDS } from './jwtService.js';

const BCRYPT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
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

function sha256(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function randomSecret() {
  return crypto.randomBytes(32).toString('base64url');
}

function splitRefreshToken(raw) {
  if (typeof raw !== 'string' || raw.length !== 80) return null;
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [id, secret] = parts;
  if (!/^[0-9a-f-]{36}$/.test(id) || !/^[A-Za-z0-9_-]{43}$/.test(secret)) return null;
  return [id, secret];
}

function unauthorized() {
  return new AppError(401, 'Invalid credentials or expired session.');
}

export function createAuthService({ UserModel, RefreshTokenModel, jwtService, allowedStudentDomain = '' }) {
  const domain = allowedStudentDomain.trim().toLowerCase();
  const dummyHash = bcrypt.hashSync(crypto.randomUUID(), BCRYPT_ROUNDS);

  async function createUser({ fullName, email, password, branch }, role) {
    const cleanName = String(fullName || '').trim();
    if (cleanName.length < 2) {
      throw new AppError(400, 'Enter your full name.');
    }
    const cleanEmail = normalizeEmail(email);
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw new AppError(400, 'Enter a valid email address.');
    }
    validatePassword(password);
    const cleanBranch = branch ? String(branch).trim().toUpperCase() : null;
    if (role === 'HOD' && !cleanBranch) {
      throw new AppError(400, 'Select a branch/department for the HOD account.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    try {
      const user = await UserModel.create({
        email: cleanEmail,
        fullName: cleanName,
        passwordHash,
        branch: cleanBranch,
        role,
        status: 'ACTIVE',
        credentialVersion: crypto.randomUUID(),
      });
      return user.toSafeJSON();
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError(409, 'An account with this email already exists.');
      }
      throw err;
    }
  }

  function makeSessionResult(user, sessionId, secret, expiresAt) {
    return {
      response: {
        accessToken: jwtService.issueAccessToken(user, sessionId),
        expiresIn: ACCESS_TOKEN_SECONDS,
        user: user.toSafeJSON(),
      },
      refreshToken: `${sessionId}.${secret}`,
      expiresAt,
    };
  }

  return {
    async registerStudent(body) {
      const cleanEmail = normalizeEmail(body?.email);
      if (domain && !cleanEmail.endsWith(`@${domain}`)) {
        throw new AppError(400, 'Use your institution email address.');
      }
      return createUser(body || {}, 'STUDENT');
    },

    async createHod(body) {
      return createUser(body || {}, 'HOD');
    },

    async bootstrapAdmin(email, password) {
      if (!email && !password) return false;
      if (!email || !password) {
        throw new Error('Set both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD.');
      }
      const exists = await UserModel.exists({ role: 'ADMIN' });
      if (exists) return false;
      await createUser({ fullName: 'SkillKrama Admin', email, password }, 'ADMIN');
      return true;
    },

    async login({ email, identifier, password, role } = {}) {
      const rawId = String(identifier ?? email ?? '').trim();
      const pw = typeof password === 'string' ? password : '';
      const rawRole = String(role || '').trim().toUpperCase();
      const expectedRole = ['STUDENT', 'HOD', 'ADMIN'].includes(rawRole) ? rawRole : null;
      let user = null;
      if (rawId.includes('@')) {
        user = await UserModel.findOne({ email: normalizeEmail(rawId) });
      } else if (rawId) {
        const roll = rawId.toUpperCase();
        user = await UserModel.findOne({ rollNumber: roll });
      }
      const hash = user ? user.passwordHash : dummyHash;
      const matches = Buffer.byteLength(pw, 'utf8') <= 72 && (await bcrypt.compare(pw, hash));
      if (!matches || !user || user.status !== 'ACTIVE') {
        throw unauthorized();
      }
      if (expectedRole) {
        const deptRoles = ['HOD', 'DEPUTY_HOD', 'FACULTY'];
        const roleMatches = expectedRole === 'HOD'
          ? deptRoles.includes(user.role)
          : user.role === expectedRole;
        if (!roleMatches) {
          const label = { STUDENT: 'Student', HOD: 'HOD', DEPUTY_HOD: 'HOD', FACULTY: 'HOD', ADMIN: 'Admin' }[user.role] || user.role;
          throw new AppError(403, `Use the ${label} tab to sign in with this account.`);
        }
      }
      const sessionId = crypto.randomUUID();
      const secret = randomSecret();
      const expiresAt = new Date(Date.now() + REFRESH_SESSION_SECONDS * 1000);
      await RefreshTokenModel.create({
        _id: sessionId,
        userId: String(user._id),
        tokenHash: sha256(secret),
        credentialVersion: user.credentialVersion,
        expiresAt,
      });
      return makeSessionResult(user, sessionId, secret, expiresAt);
    },

    async refresh(rawToken) {
      const parts = splitRefreshToken(rawToken);
      if (!parts) throw unauthorized();
      const [sessionId, secret] = parts;
      const nextSecret = randomSecret();

      const rotated = await RefreshTokenModel.findOneAndUpdate(
        {
          _id: sessionId,
          tokenHash: sha256(secret),
          expiresAt: { $gt: new Date() },
        },
        { $set: { tokenHash: sha256(nextSecret) } },
        { new: true }
      );
      if (!rotated) throw unauthorized();

      const user = await UserModel.findById(rotated.userId);
      if (!user || user.status !== 'ACTIVE' || user.credentialVersion !== rotated.credentialVersion) {
        throw unauthorized();
      }
      return makeSessionResult(user, rotated._id, nextSecret, rotated.expiresAt);
    },

    async revokeSession(sessionId, userId) {
      if (!sessionId || !userId) return;
      await RefreshTokenModel.deleteOne({ _id: sessionId, userId: String(userId) });
    },

    async logout(rawToken) {
      const parts = splitRefreshToken(rawToken);
      if (!parts) return;
      const [sessionId, secret] = parts;
      await RefreshTokenModel.deleteOne({ _id: sessionId, tokenHash: sha256(secret) });
    },

    async changePassword(user, { currentPassword, newPassword } = {}) {
      validatePassword(newPassword);
      const cur = typeof currentPassword === 'string' ? currentPassword : '';
      const valid = Buffer.byteLength(cur, 'utf8') <= 72 && (await bcrypt.compare(cur, user.passwordHash));
      if (!valid) throw unauthorized();

      const nextHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      const updated = await UserModel.updateOne(
        { _id: user._id, passwordHash: user.passwordHash },
        { $set: { passwordHash: nextHash, credentialVersion: crypto.randomUUID() } }
      );
      if (updated.matchedCount !== 1) throw unauthorized();
      await RefreshTokenModel.deleteMany({ userId: String(user._id) });
    },
  };
}
