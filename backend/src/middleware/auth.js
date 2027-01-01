export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export function requestGuard(req, res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    if (req.headers['x-skillboard-request'] !== '1') {
      return res.status(403).json({ message: 'Missing required request guard header.' });
    }
  }
  return next();
}

export function createRateLimiter() {
  const buckets = new Map();
  const WINDOW_MS = 60_000;

  return {
    check(key, limit) {
      const now = Date.now();
      if (buckets.size > 500) {
        for (const [k, v] of buckets.entries()) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      const entry = buckets.get(key);
      if (!entry || now >= entry.resetAt) {
        buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
        return;
      }
      entry.count += 1;
      if (entry.count > limit) {
        throw new AppError(429, 'Too many requests. Please wait a minute and try again.');
      }
    },
    middleware(prefix, limit, keyFn) {
      return (req, _res, next) => {
        try {
          const id = keyFn ? keyFn(req) : req.ip || 'unknown';
          this.check(`${prefix}:${id}`, limit);
          next();
        } catch (err) {
          next(err);
        }
      };
    },
  };
}

export function createAuthMiddleware({ jwtService, UserModel, RefreshTokenModel }) {
  async function extractUser(req) {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    const token = header.slice(7).trim();
    if (!token) return null;

    let claims;
    try {
      claims = jwtService.verifyAccessToken(token);
    } catch {
      return null;
    }

    const userId = claims?.sub;
    const sessionId = claims?.sid;
    if (!userId || !sessionId) return null;

    const user = await UserModel.findById(userId);
    if (!user || user.status !== 'ACTIVE') return null;

    const activeSession = await RefreshTokenModel.exists({
      _id: sessionId,
      userId: String(user._id),
      credentialVersion: user.credentialVersion,
      expiresAt: { $gt: new Date() },
    });
    if (!activeSession) return null;

    return { user, sessionId };
  }

  async function optionalAuth(req, _res, next) {
    try {
      const result = await extractUser(req);
      if (result) {
        req.user = result.user;
        req.sessionId = result.sessionId;
      }
      next();
    } catch {
      next();
    }
  }

  async function requireAuth(req, res, next) {
    try {
      const result = await extractUser(req);
      if (!result) {
        return res.status(401).json({ message: 'Sign in required.' });
      }
      req.user = result.user;
      req.sessionId = result.sessionId;
      return next();
    } catch (err) {
      return next(err);
    }
  }

  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({ message: 'Sign in required.' });
      }
      if (!roles.includes(req.user.role)) {
        return res.status(403).json({ message: 'Access denied.' });
      }
      return next();
    };
  }

  return { optionalAuth, requireAuth, requireRole };
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ message: err.message });
  }
  if (err?.code === 11000 || err?.code === '23505') {
    return res.status(409).json({ message: 'A record with that unique value already exists.' });
  }
  if (err?.name === 'ValidationError' || err?.name === 'CastError' || err?.code === '22P02') {
    return res.status(400).json({ message: 'Invalid request. Check the required fields.' });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON request body.' });
  }
  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Uploaded file is too large. Please upload a smaller file.' });
    }
    return res.status(400).json({ message: err.message || 'Invalid file upload.' });
  }
  const msg = String(err?.message || '');
  if (
    ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', 'ECONNRESET', '57P01', '57P03', '53300', '40P01', '08001', '08006', '08000'].includes(err?.code)
    || /MaxClientsInSessionMode|max clients|connection timeout|Connection terminated/i.test(msg)
  ) {
    return res.status(503).json({ message: 'Database is temporarily busy. Please retry in a moment.' });
  }
  console.error('[SkillBoard Error]', err);
  return res.status(500).json({ message: 'Unexpected server error. Please try again.' });
}
