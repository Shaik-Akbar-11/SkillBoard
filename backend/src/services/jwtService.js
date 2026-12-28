import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';

export const ACCESS_TOKEN_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_SESSION_SECONDS = 30 * 24 * 60 * 60; // 30 days

function resolveSecret(rawSecret) {
  if (!rawSecret || rawSecret.trim().length < 32) {
    throw new Error('JWT_SECRET must be set to a random string or Base64 value of at least 32 characters.');
  }
  return rawSecret.trim();
}

export function createJwtService(rawSecret) {
  const secret = resolveSecret(rawSecret);

  return {
    issueAccessToken(user, sessionId) {
      return jwt.sign(
        {
          sub: String(user._id),
          sid: sessionId,
          role: user.role,
          email: user.email,
        },
        secret,
        {
          algorithm: 'HS256',
          expiresIn: ACCESS_TOKEN_SECONDS,
          issuer: 'skillboard',
          jwtid: crypto.randomUUID(),
        }
      );
    },

    verifyAccessToken(token) {
      return jwt.verify(token, secret, {
        algorithms: ['HS256'],
        issuer: 'skillboard',
      });
    },
  };
}
