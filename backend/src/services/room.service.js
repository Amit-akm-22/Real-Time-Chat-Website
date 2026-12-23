import crypto from 'node:crypto';
import Room from '../models/Room.js';
import ApiError from '../utils/ApiError.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const generateRoomCode = () => {
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return `RM-${code}`;
};

export const generateUniqueRoomCode = async () => {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const candidate = generateRoomCode();
    const exists = await Room.exists({ roomCode: candidate });
    if (!exists) return candidate;
  }
  throw new ApiError(500, 'Unable to generate a unique room code. Please try again.');
};

export const formatRoomForUser = (roomDoc, currentUserId) => {
  const obj = typeof roomDoc.toObject === 'function' ? roomDoc.toObject() : roomDoc;
  const userIdStr = String(currentUserId);
  const members = obj.members || [];
  const admins = obj.admins || [];

  const isMember = members.some((m) => String(m._id || m) === userIdStr);
  const isAdmin = admins.some((a) => String(a._id || a) === userIdStr);
  const onlineCount = members.filter((m) => Boolean(m?.isOnline)).length;

  let unreadCount = 0;
  if (obj.unreadCounts) {
    if (typeof obj.unreadCounts.get === 'function') {
      unreadCount = Number(obj.unreadCounts.get(userIdStr) || 0);
    } else {
      unreadCount = Number(obj.unreadCounts[userIdStr] || 0);
    }
  }

  return {
    _id: obj._id,
    name: obj.name,
    description: obj.description,
    roomCode: isMember || !obj.isPrivate ? obj.roomCode : undefined,
    createdBy: obj.createdBy,
    isPrivate: Boolean(obj.isPrivate),
    memberCount: members.length,
    onlineCount,
    isMember,
    isAdmin,
    unreadCount,
    lastMessage: obj.lastMessage || null,
    lastMessageAt: obj.lastMessageAt,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};
