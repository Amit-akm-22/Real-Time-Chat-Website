import Room from '../models/Room.js';
import Message from '../models/Message.js';
import { getPaginatedMessages } from '../services/message.service.js';
import { formatRoomForUser, generateUniqueRoomCode } from '../services/room.service.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const MEMBER_SELECT = 'name username avatar isOnline lastSeen';

export const createRoom = asyncHandler(async (req, res) => {
  const { name, description = '', isPrivate = false } = req.body;
  const roomCode = await generateUniqueRoomCode();

  const room = await Room.create({
    name: name.trim(),
    description: description.trim(),
    roomCode,
    createdBy: req.user._id,
    members: [req.user._id],
    admins: [req.user._id],
    isPrivate: Boolean(isPrivate),
    lastMessageAt: new Date(),
  });

  const populated = await Room.findById(room._id)
    .populate('members', MEMBER_SELECT)
    .populate('createdBy', 'name username avatar');

  res.status(201).json({
    success: true,
    message: 'Chat room created successfully.',
    data: {
      room: formatRoomForUser(populated, req.user._id),
    },
  });
});

export const getRooms = asyncHandler(async (req, res) => {
  const { q = '', filter = 'all' } = req.query;
  const userId = req.user._id;

  const query = {};
  if (filter === 'joined') {
    query.members = userId;
  } else if (filter === 'public') {
    query.isPrivate = false;
  } else {
    query.$or = [{ isPrivate: false }, { members: userId }];
  }

  const trimmed = String(q).trim();
  if (trimmed) {
    const safeRegex = new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$and = [
      {
        $or: [{ name: safeRegex }, { description: safeRegex }, { roomCode: safeRegex }],
      },
    ];
  }

  const rooms = await Room.find(query)
    .populate('members', MEMBER_SELECT)
    .populate('createdBy', 'name username avatar')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .sort({ lastMessageAt: -1, createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: {
      rooms: rooms.map((r) => formatRoomForUser(r, userId)),
    },
  });
});

export const getRoomById = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id)
    .populate('members', MEMBER_SELECT)
    .populate('createdBy', 'name username avatar')
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .lean();

  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  const isMember = room.members.some((m) => String(m._id || m) === String(req.user._id));
  if (room.isPrivate && !isMember) {
    throw new ApiError(403, 'This room is private. Join using its invite code.');
  }

  res.status(200).json({
    success: true,
    data: {
      room: formatRoomForUser(room, req.user._id),
    },
  });
});

export const joinRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  const userIdStr = String(req.user._id);
  const alreadyMember = room.members.some((id) => String(id) === userIdStr);

  if (!alreadyMember) {
    if (room.isPrivate) {
      const providedCode = String(req.body?.roomCode || '').trim().toUpperCase();
      if (!providedCode || providedCode !== room.roomCode) {
        throw new ApiError(403, 'A valid room code is required to join this private room.');
      }
    }
    room.members.push(req.user._id);
    await room.save();
  }

  const populated = await Room.findById(room._id)
    .populate('members', MEMBER_SELECT)
    .populate('createdBy', 'name username avatar')
    .lean();

  res.status(200).json({
    success: true,
    message: alreadyMember ? 'Already a member of this room.' : 'Joined room successfully.',
    data: {
      room: formatRoomForUser(populated, req.user._id),
    },
  });
});

export const joinRoomByCode = asyncHandler(async (req, res) => {
  const normalizedCode = String(req.body.roomCode || '').trim().toUpperCase();
  if (!normalizedCode) {
    throw new ApiError(400, 'Room code is required.');
  }

  const room = await Room.findOne({ roomCode: normalizedCode });
  if (!room) {
    throw new ApiError(404, 'No room found with that room code.');
  }

  const userIdStr = String(req.user._id);
  const alreadyMember = room.members.some((id) => String(id) === userIdStr);
  if (!alreadyMember) {
    room.members.push(req.user._id);
    await room.save();
  }

  const populated = await Room.findById(room._id)
    .populate('members', MEMBER_SELECT)
    .populate('createdBy', 'name username avatar')
    .lean();

  res.status(200).json({
    success: true,
    message: 'Joined room successfully.',
    data: {
      room: formatRoomForUser(populated, req.user._id),
    },
  });
});

export const leaveRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  const userIdStr = String(req.user._id);
  const isMember = room.members.some((id) => String(id) === userIdStr);
  if (!isMember) {
    throw new ApiError(400, 'You are not a member of this room.');
  }

  room.members = room.members.filter((id) => String(id) !== userIdStr);
  room.admins = room.admins.filter((id) => String(id) !== userIdStr);
  if (room.unreadCounts) {
    room.unreadCounts.delete(userIdStr);
  }

  if (room.admins.length === 0 && room.members.length > 0) {
    room.admins.push(room.members[0]);
  }

  await room.save();

  const io = req.app.get('io');
  if (io) {
    io.to(`room:${room._id}`).emit('roomUsers', {
      roomId: String(room._id),
      memberCount: room.members.length,
    });
  }

  res.status(200).json({
    success: true,
    message: 'Left room successfully.',
    data: {
      roomId: room._id,
    },
  });
});

export const getRoomMembers = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id)
    .populate('members', MEMBER_SELECT)
    .lean();

  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  const isMember = room.members.some((m) => String(m._id) === String(req.user._id));
  if (room.isPrivate && !isMember) {
    throw new ApiError(403, 'You are not authorized to view members of this private room.');
  }

  const adminIds = new Set((room.admins || []).map((id) => String(id)));
  const members = (room.members || []).map((m) => ({
    ...m,
    isAdmin: adminIds.has(String(m._id)),
  }));

  members.sort(
    (a, b) =>
      Number(b.isOnline) - Number(a.isOnline) ||
      (a.name || a.username || '').localeCompare(b.name || b.username || '')
  );

  res.status(200).json({
    success: true,
    data: {
      members,
      onlineCount: members.filter((m) => m.isOnline).length,
      totalCount: members.length,
    },
  });
});

export const getRoomMessages = asyncHandler(async (req, res) => {
  const { cursor, limit } = req.query;
  const result = await getPaginatedMessages({
    targetType: 'room',
    targetId: req.params.id,
    userId: req.user._id,
    cursor,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const markRoomAsRead = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new ApiError(404, 'Room not found.');
  }

  const userIdStr = String(req.user._id);
  const isMember = room.members.some((id) => String(id) === userIdStr);
  if (!isMember) {
    throw new ApiError(403, 'You are not a member of this room.');
  }

  if (!room.unreadCounts) {
    room.unreadCounts = new Map();
  }
  room.unreadCounts.set(userIdStr, 0);
  await room.save();

  await Message.updateMany(
    {
      room: room._id,
      sender: { $ne: req.user._id },
      readBy: { $ne: req.user._id },
    },
    { $addToSet: { readBy: req.user._id, deliveredTo: req.user._id } }
  );

  res.status(200).json({
    success: true,
    message: 'Room marked as read.',
    data: {
      roomId: room._id,
      unreadCount: 0,
    },
  });
});
