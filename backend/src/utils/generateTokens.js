import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

const getAccessSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) throw new Error('JWT_ACCESS_SECRET is not configured.');
  return secret;
};

const getRefreshSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET is not configured.');
  return secret;
};

export const parseDurationMs = (durationStr, fallbackMs) => {
  if (!durationStr || typeof durationStr !== 'string') return fallbackMs;
  const match = durationStr.trim().match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
};

export const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

export const generateTokenFamily = () => crypto.randomUUID();

export const generateAccessToken = (user) => {
  const expiresIn = process.env.ACCESS_TOKEN_EXPIRES_IN || '15m';
  return jwt.sign(
    {
      sub: String(user._id),
      username: user.username,
      type: 'access',
    },
    getAccessSecret(),
    { expiresIn }
  );
};

export const generateRefreshToken = (userId, tokenFamily) => {
  const expiresIn = process.env.REFRESH_TOKEN_EXPIRES_IN || '7d';
  return jwt.sign(
    {
      sub: String(userId),
      family: tokenFamily,
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    getRefreshSecret(),
    { expiresIn }
  );
};

export const verifyAccessToken = (token) => {
  const decoded = jwt.verify(token, getAccessSecret());
  if (decoded.type !== 'access') {
    throw new Error('Invalid token type.');
  }
  return decoded;
};

export const verifyRefreshToken = (token) => {
  const decoded = jwt.verify(token, getRefreshSecret());
  if (decoded.type !== 'refresh') {
    throw new Error('Invalid token type.');
  }
  return decoded;
};

export const REFRESH_COOKIE_NAME = 'pulsechat_refresh_token';

export const getRefreshCookieOptions = ({ rememberMe = true } = {}) => {
  const isProd = process.env.NODE_ENV === 'production';
  const maxAgeMs = parseDurationMs(
    process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
    7 * 24 * 60 * 60 * 1000
  );

  const options = {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
  };

  if (rememberMe) {
    options.maxAge = maxAgeMs;
  }

  return options;
};

export const getClearRefreshCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api/auth',
  };
};
