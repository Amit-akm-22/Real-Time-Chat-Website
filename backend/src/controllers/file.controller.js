import mongoose from 'mongoose';
import Attachment from '../models/Attachment.js';
import Conversation from '../models/Conversation.js';
import Room from '../models/Room.js';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  sanitizeFilename,
} from '../middleware/upload.middleware.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const uploadFiles = asyncHandler(async (req, res) => {
  const { conversationId = null, roomId = null } = req.body || {};

  const hasConversation = Boolean(conversationId);
  const hasRoom = Boolean(roomId);
  if (hasConversation === hasRoom) {
    throw new ApiError(400, 'Specify either a conversationId or a roomId for upload.');
  }

  const userIdStr = String(req.user._id);

  if (hasConversation) {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      throw new ApiError(400, 'Invalid conversationId.');
    }
    const conv = await Conversation.findById(conversationId).select('participants').lean();
    if (!conv) throw new ApiError(404, 'Conversation not found.');
    const isParticipant = conv.participants.some((id) => String(id) === userIdStr);
    if (!isParticipant) {
      throw new ApiError(403, 'You are not a participant in this conversation.');
    }
  } else {
    if (!mongoose.Types.ObjectId.isValid(roomId)) {
      throw new ApiError(400, 'Invalid roomId.');
    }
    const room = await Room.findById(roomId).select('members').lean();
    if (!room) throw new ApiError(404, 'Room not found.');
    const isMember = room.members.some((id) => String(id) === userIdStr);
    if (!isMember) {
      throw new ApiError(403, 'You must join this room before uploading files.');
    }
  }

  const uploadedFiles = req.files || [];
  if (uploadedFiles.length === 0) {
    throw new ApiError(400, 'Please select at least one image or file to upload.');
  }

  const docsToInsert = uploadedFiles.map((file) => ({
    uploadedBy: req.user._id,
    conversation: hasConversation ? conversationId : null,
    room: hasRoom ? roomId : null,
    filename: sanitizeFilename(file.originalname),
    mimeType: file.mimetype,
    size: file.size,
    kind: ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype) ? 'image' : 'file',
    data: file.buffer,
  }));

  const createdDocs = await Attachment.insertMany(docsToInsert);

  const attachments = createdDocs.map((doc) => ({
    fileId: doc._id,
    filename: doc.filename,
    mimeType: doc.mimeType,
    size: doc.size,
    kind: doc.kind,
  }));

  res.status(201).json({
    success: true,
    message: 'Files uploaded successfully.',
    data: { attachments },
  });
});

export const getFileById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { download = '0' } = req.query;

  const attachment = await Attachment.findById(id).select('+data');
  if (!attachment) {
    throw new ApiError(404, 'File not found.');
  }

  const userIdStr = String(req.user._id);
  let isAuthorized = String(attachment.uploadedBy) === userIdStr;

  if (!isAuthorized && attachment.conversation) {
    const conv = await Conversation.findById(attachment.conversation).select('participants').lean();
    isAuthorized = Boolean(conv && conv.participants.some((pid) => String(pid) === userIdStr));
  } else if (!isAuthorized && attachment.room) {
    const room = await Room.findById(attachment.room).select('members').lean();
    isAuthorized = Boolean(room && room.members.some((mid) => String(mid) === userIdStr));
  }

  if (!isAuthorized) {
    throw new ApiError(403, 'You are not authorized to access this file.');
  }

  const safeFilename = encodeURIComponent(attachment.filename);
  const canInline =
    download !== '1' && ALLOWED_IMAGE_MIME_TYPES.has(attachment.mimeType);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Type', attachment.mimeType);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.setHeader(
    'Content-Disposition',
    `${canInline ? 'inline' : 'attachment'}; filename*=UTF-8''${safeFilename}`
  );

  res.status(200).send(attachment.data);
});
