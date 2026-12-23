import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import User from '../models/User.js';
import { getPaginatedMessages } from '../services/message.service.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const PARTICIPANT_SELECT = 'name username avatar bio isOnline lastSeen';

const formatConversation = (convDoc, currentUserId) => {
  const conv = typeof convDoc.toObject === 'function' ? convDoc.toObject() : convDoc;
  const userIdStr = String(currentUserId);
  const participants = conv.participants || [];
  const partner =
    participants.find((p) => String(p._id || p) !== userIdStr) || participants[0] || null;

  let unreadCount = 0;
  if (conv.unreadCounts) {
    if (typeof conv.unreadCounts.get === 'function') {
      unreadCount = Number(conv.unreadCounts.get(userIdStr) || 0);
    } else {
      unreadCount = Number(conv.unreadCounts[userIdStr] || 0);
    }
  }

  const isFavourite = (conv.favourites || []).some((id) => String(id) === userIdStr);
  const isAccepted = (conv.acceptedBy || []).some((id) => String(id) === userIdStr);

  return {
    _id: conv._id,
    type: 'direct',
    participants,
    partner,
    lastMessage: conv.lastMessage || null,
    lastMessageAt: conv.lastMessageAt,
    unreadCount,
    isFavourite,
    isAccepted,
    createdAt: conv.createdAt,
    updatedAt: conv.updatedAt,
  };
};

export const getConversations = asyncHandler(async (req, res) => {
  const { filter = 'all', q = '', sort = 'newest' } = req.query;

  const docs = await Conversation.find({ participants: req.user._id })
    .populate('participants', PARTICIPANT_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .sort({ lastMessageAt: -1 })
    .lean();

  let formatted = docs.map((doc) => formatConversation(doc, req.user._id));
  const totalUnread = formatted.reduce((sum, item) => sum + item.unreadCount, 0);

  if (filter === 'accepted') {
    formatted = formatted.filter((c) => c.isAccepted);
  } else if (filter === 'unread') {
    formatted = formatted.filter((c) => c.unreadCount > 0);
  } else if (filter === 'favourites') {
    formatted = formatted.filter((c) => c.isFavourite);
  }

  const searchTerm = String(q).trim().toLowerCase();
  if (searchTerm) {
    formatted = formatted.filter((c) => {
      const partnerName = c.partner?.name?.toLowerCase() || '';
      const partnerUsername = c.partner?.username?.toLowerCase() || '';
      const lastContent = c.lastMessage?.content?.toLowerCase() || '';
      return (
        partnerName.includes(searchTerm) ||
        partnerUsername.includes(searchTerm) ||
        lastContent.includes(searchTerm)
      );
    });
  }

  if (sort === 'oldest') {
    formatted.sort((a, b) => new Date(a.lastMessageAt) - new Date(b.lastMessageAt));
  } else if (sort === 'unread') {
    formatted.sort((a, b) => {
      if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
      return new Date(b.lastMessageAt) - new Date(a.lastMessageAt);
    });
  } else if (sort === 'name') {
    formatted.sort((a, b) =>
      (a.partner?.name || '').localeCompare(b.partner?.name || '')
    );
  } else {
    formatted.sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));
  }

  res.status(200).json({
    success: true,
    data: {
      conversations: formatted,
      totalUnread,
    },
  });
});

export const createOrGetDirectConversation = asyncHandler(async (req, res) => {
  const recipientId = req.body.recipientId || req.body.userId;
  if (!recipientId) {
    throw new ApiError(400, 'Recipient user ID is required.');
  }
  if (String(recipientId) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot start a direct conversation with yourself.');
  }

  const recipient = await User.findById(recipientId).select(PARTICIPANT_SELECT);
  if (!recipient) {
    throw new ApiError(404, 'Recipient user not found.');
  }

  const pairKey = Conversation.buildParticipantPairKey(req.user._id, recipient._id);

  let conversation;
  try {
    conversation = await Conversation.findOneAndUpdate(
      { participantPairKey: pairKey },
      {
        $setOnInsert: {
          participants: [req.user._id, recipient._id],
          participantPairKey: pairKey,
          lastMessageAt: new Date(),
        },
        $addToSet: { acceptedBy: req.user._id },
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    if (err.code === 11000) {
      conversation = await Conversation.findOne({ participantPairKey: pairKey });
    } else {
      throw err;
    }
  }

  const populated = await Conversation.findById(conversation._id)
    .populate('participants', PARTICIPANT_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .lean();

  res.status(200).json({
    success: true,
    message: 'Direct conversation ready.',
    data: {
      conversation: formatConversation(populated, req.user._id),
    },
  });
});

export const getConversationById = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id)
    .populate('participants', PARTICIPANT_SELECT)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name username avatar' },
    })
    .lean();

  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.');
  }

  const isParticipant = conversation.participants.some(
    (p) => String(p._id || p) === String(req.user._id)
  );
  if (!isParticipant) {
    throw new ApiError(403, 'You are not authorized to access this conversation.');
  }

  res.status(200).json({
    success: true,
    data: {
      conversation: formatConversation(conversation, req.user._id),
    },
  });
});

export const getConversationMessages = asyncHandler(async (req, res) => {
  const { cursor, limit } = req.query;
  const result = await getPaginatedMessages({
    targetType: 'conversation',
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

export const toggleFavouriteConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.');
  }

  const userIdStr = String(req.user._id);
  const isParticipant = conversation.participants.some((id) => String(id) === userIdStr);
  if (!isParticipant) {
    throw new ApiError(403, 'You are not authorized to update this conversation.');
  }

  const alreadyFavourited = conversation.favourites.some((id) => String(id) === userIdStr);
  if (alreadyFavourited) {
    conversation.favourites = conversation.favourites.filter((id) => String(id) !== userIdStr);
  } else {
    conversation.favourites.push(req.user._id);
  }
  await conversation.save();

  res.status(200).json({
    success: true,
    message: alreadyFavourited
      ? 'Removed from favourites.'
      : 'Added to favourites.',
    data: {
      conversationId: conversation._id,
      isFavourite: !alreadyFavourited,
    },
  });
});

export const acceptConversation = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.');
  }

  const userIdStr = String(req.user._id);
  const isParticipant = conversation.participants.some((id) => String(id) === userIdStr);
  if (!isParticipant) {
    throw new ApiError(403, 'You are not authorized to accept this conversation.');
  }

  if (!conversation.acceptedBy.some((id) => String(id) === userIdStr)) {
    conversation.acceptedBy.push(req.user._id);
    await conversation.save();
  }

  res.status(200).json({
    success: true,
    message: 'Conversation accepted.',
    data: {
      conversationId: conversation._id,
      isAccepted: true,
    },
  });
});

export const markConversationAsRead = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new ApiError(404, 'Conversation not found.');
  }

  const userIdStr = String(req.user._id);
  const isParticipant = conversation.participants.some((id) => String(id) === userIdStr);
  if (!isParticipant) {
    throw new ApiError(403, 'You are not authorized to access this conversation.');
  }

  if (!conversation.unreadCounts) {
    conversation.unreadCounts = new Map();
  }
  conversation.unreadCounts.set(userIdStr, 0);
  await conversation.save();

  await Message.updateMany(
    {
      conversation: conversation._id,
      sender: { $ne: req.user._id },
      readBy: { $ne: req.user._id },
    },
    { $addToSet: { readBy: req.user._id, deliveredTo: req.user._id } }
  );

  const io = req.app.get('io');
  if (io) {
    io.to(`conversation:${conversation._id}`).emit('messageStatus', {
      conversationId: String(conversation._id),
      readByUserId: userIdStr,
      status: 'read',
    });
  }

  res.status(200).json({
    success: true,
    message: 'Conversation marked as read.',
    data: {
      conversationId: conversation._id,
      unreadCount: 0,
    },
  });
});
