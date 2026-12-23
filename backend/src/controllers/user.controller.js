import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Room from '../models/Room.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PUBLIC_USER_SELECT = 'name username avatar bio isOnline lastSeen createdAt';

export const getUsers = asyncHandler(async (req, res) => {
  const { q = '', includeSelf = 'false', page = '1', limit = '30' } = req.query;
  const pageNum = Math.max(Number(page) || 1, 1);
  const limitNum = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const skip = (pageNum - 1) * limitNum;

  const filter = {};
  if (includeSelf !== 'true') {
    filter._id = { $ne: req.user._id };
  }

  const trimmedQuery = String(q).trim();
  if (trimmedQuery) {
    const safeRegex = new RegExp(escapeRegex(trimmedQuery), 'i');
    filter.$or = [{ name: safeRegex }, { username: safeRegex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select(PUBLIC_USER_SELECT)
      .sort({ isOnline: -1, lastSeen: -1, name: 1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: {
      users,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum) || 1,
      },
    },
  });
});

export const searchUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const limitNum = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);

  const filter = { _id: { $ne: req.user._id } };
  if (q) {
    const safeRegex = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: safeRegex }, { username: safeRegex }];
  }

  const users = await User.find(filter)
    .select(PUBLIC_USER_SELECT)
    .sort({ isOnline: -1, name: 1 })
    .limit(limitNum)
    .lean();

  res.status(200).json({
    success: true,
    data: {
      users,
    },
  });
});

export const getOnlineUsers = asyncHandler(async (req, res) => {
  const users = await User.find({
    _id: { $ne: req.user._id },
    isOnline: true,
  })
    .select(PUBLIC_USER_SELECT)
    .sort({ name: 1 })
    .lean();

  res.status(200).json({
    success: true,
    data: {
      users,
      count: users.length,
    },
  });
});

export const getCommunityStats = asyncHandler(async (req, res) => {
  const userIdStr = String(req.user._id);

  const [totalUsers, onlineUsers, userConversations, userRooms] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isOnline: true }),
    Conversation.find({ participants: req.user._id }).select('unreadCounts').lean(),
    Room.find({ members: req.user._id }).select('unreadCounts').lean(),
  ]);

  let unreadMessages = 0;
  for (const conv of userConversations) {
    if (conv.unreadCounts && conv.unreadCounts[userIdStr]) {
      unreadMessages += Number(conv.unreadCounts[userIdStr]);
    }
  }
  for (const room of userRooms) {
    if (room.unreadCounts && room.unreadCounts[userIdStr]) {
      unreadMessages += Number(room.unreadCounts[userIdStr]);
    }
  }

  res.status(200).json({
    success: true,
    data: {
      totalUsers,
      onlineUsers,
      conversationsCount: userConversations.length + userRooms.length,
      directConversationsCount: userConversations.length,
      joinedRoomsCount: userRooms.length,
      unreadMessages,
    },
  });
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select(PUBLIC_USER_SELECT).lean();
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  res.status(200).json({
    success: true,
    data: { user },
  });
});
