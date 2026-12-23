import User from '../models/User.js';
import RefreshSession from '../models/RefreshSession.js';
import ApiError from '../utils/ApiError.js';
import {
  generateAccessToken,
  generateRefreshToken,
  generateTokenFamily,
  hashToken,
  parseDurationMs,
  verifyRefreshToken,
} from '../utils/generateTokens.js';

export const formatAuthUser = (user) => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  avatar: user.avatar,
  bio: user.bio,
  isOnline: user.isOnline,
  lastSeen: user.lastSeen,
  createdAt: user.createdAt,
});

const getRefreshExpiryDate = () => {
  const ttlMs = parseDurationMs(
    process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
    7 * 24 * 60 * 60 * 1000
  );
  return new Date(Date.now() + ttlMs);
};

const createSessionTokens = async ({ user, tokenFamily, userAgent = '', ipAddress = '' }) => {
  const family = tokenFamily || generateTokenFamily();
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user._id, family);
  const hashedToken = hashToken(refreshToken);

  await RefreshSession.create({
    user: user._id,
    hashedToken,
    tokenFamily: family,
    expiresAt: getRefreshExpiryDate(),
    userAgent: String(userAgent).slice(0, 300),
    ipAddress: String(ipAddress).slice(0, 100),
  });

  return { accessToken, refreshToken };
};

export const registerUser = async ({ name, username, email, password, userAgent, ipAddress }) => {
  const normalizedUsername = username.trim().toLowerCase();
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({
    $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
  }).lean();

  if (existingUser) {
    if (existingUser.email === normalizedEmail) {
      throw new ApiError(409, 'An account with this email address already exists.', [
        { field: 'email', message: 'Email address is already in use.' },
      ]);
    }
    throw new ApiError(409, 'This username is already taken.', [
      { field: 'username', message: 'Username is already taken.' },
    ]);
  }

  const user = await User.create({
    name: name.trim(),
    username: normalizedUsername,
    email: normalizedEmail,
    password,
  });

  const { accessToken, refreshToken } = await createSessionTokens({
    user,
    userAgent,
    ipAddress,
  });

  return {
    user: formatAuthUser(user),
    accessToken,
    refreshToken,
  };
};

export const loginUser = async ({ identifier, password, userAgent, ipAddress }) => {
  const normalized = identifier.trim().toLowerCase();

  const user = await User.findOne({
    $or: [{ email: normalized }, { username: normalized }],
  }).select('+password');

  if (!user) {
    throw new ApiError(401, 'Invalid email/username or password.');
  }

  const isPasswordMatch = await user.comparePassword(password);
  if (!isPasswordMatch) {
    throw new ApiError(401, 'Invalid email/username or password.');
  }

  const { accessToken, refreshToken } = await createSessionTokens({
    user,
    userAgent,
    ipAddress,
  });

  return {
    user: formatAuthUser(user),
    accessToken,
    refreshToken,
  };
};

export const rotateRefreshSession = async ({ rawRefreshToken, userAgent, ipAddress }) => {
  if (!rawRefreshToken) {
    throw new ApiError(401, 'Refresh token is missing.');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new ApiError(401, 'Refresh session expired or invalid. Please log in again.');
  }

  const hashedToken = hashToken(rawRefreshToken);
  const existingSession = await RefreshSession.findOne({ hashedToken });

  if (!existingSession) {
    if (decoded.family) {
      await RefreshSession.updateMany(
        { tokenFamily: decoded.family, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    throw new ApiError(401, 'Refresh session not recognized. Please log in again.');
  }

  // Reuse detection: if a previously rotated/revoked token is presented again, revoke the entire token family.
  if (existingSession.revokedAt) {
    await RefreshSession.updateMany(
      { tokenFamily: existingSession.tokenFamily, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(
      401,
      'Refresh token reuse detected. Session has been revoked for your security.'
    );
  }

  if (existingSession.expiresAt <= new Date()) {
    existingSession.revokedAt = new Date();
    await existingSession.save();
    throw new ApiError(401, 'Refresh session expired. Please log in again.');
  }

  const user = await User.findById(existingSession.user);
  if (!user) {
    await RefreshSession.updateMany(
      { tokenFamily: existingSession.tokenFamily, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'User account not found.');
  }

  const newRefreshToken = generateRefreshToken(user._id, existingSession.tokenFamily);
  const newHashedToken = hashToken(newRefreshToken);

  const lockedOldSession = await RefreshSession.findOneAndUpdate(
    { _id: existingSession._id, revokedAt: null },
    {
      $set: {
        revokedAt: new Date(),
        replacedByTokenHash: newHashedToken,
      },
    },
    { new: true }
  );

  if (!lockedOldSession) {
    await RefreshSession.updateMany(
      { tokenFamily: existingSession.tokenFamily, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'Refresh token already consumed. Please log in again.');
  }

  await RefreshSession.create({
    user: user._id,
    hashedToken: newHashedToken,
    tokenFamily: existingSession.tokenFamily,
    expiresAt: getRefreshExpiryDate(),
    userAgent: String(userAgent).slice(0, 300),
    ipAddress: String(ipAddress).slice(0, 100),
  });

  const accessToken = generateAccessToken(user);

  return {
    user: formatAuthUser(user),
    accessToken,
    refreshToken: newRefreshToken,
  };
};

export const revokeRefreshToken = async (rawRefreshToken) => {
  if (!rawRefreshToken) return;
  const hashedToken = hashToken(rawRefreshToken);
  const session = await RefreshSession.findOne({ hashedToken });
  if (!session) return;

  await RefreshSession.updateMany(
    { tokenFamily: session.tokenFamily, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const revokeAllUserSessions = async (userId) => {
  await RefreshSession.updateMany(
    { user: userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
};

export const hasValidRefreshSession = async (rawRefreshToken) => {
  if (!rawRefreshToken) return false;
  try {
    verifyRefreshToken(rawRefreshToken);
  } catch {
    return false;
  }

  const hashedToken = hashToken(rawRefreshToken);
  const session = await RefreshSession.findOne({
    hashedToken,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select('_id')
    .lean();

  return Boolean(session);
};
