import mongoose from 'mongoose';
import Attachment from '../models/Attachment.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Room from '../models/Room.js';
import ApiError from '../utils/ApiError.js';

const SENDER_PUBLIC_FIELDS = 'name username avatar isOnline lastSeen';

export const serializeMessage = (msg) => {
  const obj = typeof msg.toObject === 'function' ? msg.toObject() : msg;
  return {
    _id: obj._id,
    sender: obj.sender,
    conversation: obj.conversation || null,
    room: obj.room || null,
    content: obj.content || '',
    messageType: obj.messageType,
    attachments: obj.attachments || [],
    clientMessageId: obj.clientMessageId || null,
    deliveredTo: obj.deliveredTo || [],
    readBy: obj.readBy || [],
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
  };
};

export const sendMessageToTarget = async ({
  senderId,
  conversationId = null,
  roomId = null,
  content = '',
  messageType = 'text',
  attachments = [],
  clientMessageId = null,
  isUserOnlineFn = () => false,
}) => {
  const cleanContent = typeof content === 'string' ? content.trim() : '';
  const requestedAttachmentIds = Array.isArray(attachments)
    ? [
        ...new Set(
          attachments
            .map((a) => String(typeof a === 'object' && a !== null ? a.fileId || a._id || '' : a))
            .filter(Boolean)
        ),
      ]
    : [];

  if (!cleanContent && requestedAttachmentIds.length === 0) {
    throw new ApiError(400, 'Message cannot be empty. Provide text or at least one file.');
  }
  if (cleanContent.length > 4000) {
    throw new ApiError(400, 'Message cannot exceed 4000 characters.');
  }
  if (requestedAttachmentIds.length > 4) {
    throw new ApiError(400, 'You can attach up to 4 files per message.');
  }

  const hasConversation = Boolean(conversationId);
  const hasRoom = Boolean(roomId);
  if (hasConversation === hasRoom) {
    throw new ApiError(400, 'Specify either a conversationId or a roomId.');
  }

  const senderIdStr = String(senderId);
  let targetDoc;
  let targetType;
  let recipientIds = [];

  if (hasConversation) {
    targetType = 'conversation';
    targetDoc = await Conversation.findById(conversationId);
    if (!targetDoc) {
      throw new ApiError(404, 'Conversation not found.');
    }
    const isParticipant = targetDoc.participants.some((id) => String(id) === senderIdStr);
    if (!isParticipant) {
      throw new ApiError(403, 'You are not a participant in this conversation.');
    }
    recipientIds = targetDoc.participants
      .map((id) => String(id))
      .filter((id) => id !== senderIdStr);
  } else {
    targetType = 'room';
    targetDoc = await Room.findById(roomId);
    if (!targetDoc) {
      throw new ApiError(404, 'Room not found.');
    }
    const isMember = targetDoc.members.some((id) => String(id) === senderIdStr);
    if (!isMember) {
      throw new ApiError(403, 'You must join this room before sending messages.');
    }
    recipientIds = targetDoc.members
      .map((id) => String(id))
      .filter((id) => id !== senderIdStr);
  }

  const cleanClientId =
    typeof clientMessageId === 'string' && clientMessageId.trim()
      ? clientMessageId.trim()
      : null;

  if (cleanClientId) {
    const existing = await Message.findOne({
      sender: senderId,
      clientMessageId: cleanClientId,
    }).populate('sender', SENDER_PUBLIC_FIELDS);

    if (existing) {
      return {
        message: serializeMessage(existing),
        isDuplicate: true,
        targetType,
        target: targetDoc,
        recipientIds,
      };
    }
  }

  let verifiedAttachments = [];
  if (requestedAttachmentIds.length > 0) {
    for (const fid of requestedAttachmentIds) {
      if (!mongoose.Types.ObjectId.isValid(fid)) {
        throw new ApiError(400, 'Invalid attachment file ID.');
      }
    }

    const attachmentQuery = {
      _id: { $in: requestedAttachmentIds },
      uploadedBy: senderId,
      ...(hasConversation ? { conversation: targetDoc._id } : { room: targetDoc._id }),
    };
    const foundDocs = await Attachment.find(attachmentQuery).lean();
    if (foundDocs.length !== requestedAttachmentIds.length) {
      throw new ApiError(403, 'One or more attachments are invalid or unauthorized.');
    }

    const docById = new Map(foundDocs.map((d) => [String(d._id), d]));
    verifiedAttachments = requestedAttachmentIds.map((fid) => {
      const doc = docById.get(fid);
      return {
        fileId: doc._id,
        filename: doc.filename,
        mimeType: doc.mimeType,
        size: doc.size,
        kind: doc.kind,
      };
    });
  }

  let effectiveMessageType = messageType;
  if (effectiveMessageType !== 'system') {
    if (verifiedAttachments.length > 0 && !cleanContent) {
      const allImages = verifiedAttachments.every((a) => a.kind === 'image');
      effectiveMessageType = allImages ? 'image' : 'file';
    } else {
      effectiveMessageType = 'text';
    }
  }

  const deliveredTo = [senderId];
  for (const recipientId of recipientIds) {
    if (isUserOnlineFn(recipientId)) {
      deliveredTo.push(recipientId);
    }
  }

  let createdMessage;
  try {
    createdMessage = await Message.create({
      sender: senderId,
      conversation: hasConversation ? targetDoc._id : null,
      room: hasRoom ? targetDoc._id : null,
      content: cleanContent,
      messageType: effectiveMessageType,
      attachments: verifiedAttachments,
      clientMessageId: cleanClientId,
      deliveredTo,
      readBy: [senderId],
    });
  } catch (err) {
    if (err.code === 11000 && cleanClientId) {
      const existing = await Message.findOne({
        sender: senderId,
        clientMessageId: cleanClientId,
      }).populate('sender', SENDER_PUBLIC_FIELDS);
      if (existing) {
        return {
          message: serializeMessage(existing),
          isDuplicate: true,
          targetType,
          target: targetDoc,
          recipientIds,
        };
      }
    }
    throw err;
  }

  targetDoc.lastMessage = createdMessage._id;
  targetDoc.lastMessageAt = createdMessage.createdAt;
  if (!targetDoc.unreadCounts) {
    targetDoc.unreadCounts = new Map();
  }
  for (const recipientId of recipientIds) {
    const currentCount = Number(targetDoc.unreadCounts.get(recipientId) || 0);
    targetDoc.unreadCounts.set(recipientId, currentCount + 1);
  }
  if (targetType === 'conversation') {
    const alreadyAccepted = targetDoc.acceptedBy.some((id) => String(id) === senderIdStr);
    if (!alreadyAccepted) {
      targetDoc.acceptedBy.push(senderId);
    }
  }
  await targetDoc.save();

  const populated = await Message.findById(createdMessage._id).populate(
    'sender',
    SENDER_PUBLIC_FIELDS
  );

  return {
    message: serializeMessage(populated),
    isDuplicate: false,
    targetType,
    target: targetDoc,
    recipientIds,
  };
};

export const getPaginatedMessages = async ({
  targetType,
  targetId,
  userId,
  cursor = null,
  limit = 30,
}) => {
  const numericLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const userIdStr = String(userId);

  if (targetType === 'conversation') {
    const conversation = await Conversation.findById(targetId).select('participants').lean();
    if (!conversation) {
      throw new ApiError(404, 'Conversation not found.');
    }
    const isParticipant = conversation.participants.some((id) => String(id) === userIdStr);
    if (!isParticipant) {
      throw new ApiError(403, 'You are not authorized to access messages in this conversation.');
    }
  } else if (targetType === 'room') {
    const room = await Room.findById(targetId).select('members').lean();
    if (!room) {
      throw new ApiError(404, 'Room not found.');
    }
    const isMember = room.members.some((id) => String(id) === userIdStr);
    if (!isMember) {
      throw new ApiError(403, 'You must be a member of this room to view its messages.');
    }
  } else {
    throw new ApiError(400, 'Invalid message target type.');
  }

  const query =
    targetType === 'conversation'
      ? { conversation: targetId }
      : { room: targetId };

  if (cursor) {
    if (!mongoose.Types.ObjectId.isValid(cursor)) {
      throw new ApiError(400, 'Invalid pagination cursor.');
    }
    query._id = { $lt: new mongoose.Types.ObjectId(cursor) };
  }

  const rows = await Message.find(query)
    .sort({ _id: -1 })
    .limit(numericLimit + 1)
    .populate('sender', SENDER_PUBLIC_FIELDS)
    .lean();

  const hasMore = rows.length > numericLimit;
  const pageDesc = hasMore ? rows.slice(0, numericLimit) : rows;
  const orderedAsc = pageDesc.reverse().map(serializeMessage);
  const nextCursor = hasMore && orderedAsc.length > 0 ? String(orderedAsc[0]._id) : null;

  return {
    messages: orderedAsc,
    nextCursor,
    hasMore,
  };
};
