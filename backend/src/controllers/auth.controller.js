import asyncHandler from '../utils/asyncHandler.js';
import {
  REFRESH_COOKIE_NAME,
  getClearRefreshCookieOptions,
  getRefreshCookieOptions,
} from '../utils/generateTokens.js';
import {
  formatAuthUser,
  hasValidRefreshSession,
  loginUser,
  registerUser,
  revokeAllUserSessions,
  revokeRefreshToken,
  rotateRefreshSession,
} from '../services/auth.service.js';
import User from '../models/User.js';

export const register = asyncHandler(async (req, res) => {
  const { name, username, email, password } = req.body;
  const result = await registerUser({
    name,
    username,
    email,
    password,
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions({ rememberMe: true })
  );

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const identifier = req.body.identifier || req.body.email || req.body.username;
  const { password, rememberMe = true } = req.body;

  const result = await loginUser({
    identifier,
    password,
    userAgent: req.get('user-agent') || '',
    ipAddress: req.ip || '',
  });

  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getRefreshCookieOptions({ rememberMe })
  );

  res.status(200).json({
    success: true,
    message: 'Logged in successfully.',
    data: {
      user: result.user,
      accessToken: result.accessToken,
    },
  });
});

export const getSessionStatus = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const hasSession = await hasValidRefreshSession(rawRefreshToken);

  if (!hasSession && rawRefreshToken) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
  }

  res.status(200).json({
    success: true,
    data: { hasSession },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

  try {
    const result = await rotateRefreshSession({
      rawRefreshToken,
      userAgent: req.get('user-agent') || '',
      ipAddress: req.ip || '',
    });

    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions({ rememberMe: true })
    );

    res.status(200).json({
      success: true,
      message: 'Access token refreshed.',
      data: {
        user: result.user,
        accessToken: result.accessToken,
      },
    });
  } catch (err) {
    res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await revokeRefreshToken(rawRefreshToken);

  res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await revokeAllUserSessions(req.user._id);
  res.clearCookie(REFRESH_COOKIE_NAME, getClearRefreshCookieOptions());

  res.status(200).json({
    success: true,
    message: 'Logged out from all active devices.',
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: formatAuthUser(req.user),
    },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, avatar } = req.body;
  const updates = {};
  if (typeof name === 'string') updates.name = name.trim();
  if (typeof bio === 'string') updates.bio = bio.trim();
  if (typeof avatar === 'string') updates.avatar = avatar.trim();

  const updatedUser = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true }
  );

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    data: {
      user: formatAuthUser(updatedUser),
    },
  });
});
