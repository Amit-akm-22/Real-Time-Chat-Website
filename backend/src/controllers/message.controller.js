import { getPaginatedMessages, sendMessageToTarget } from '../services/message.service.js';
import { isUserOnline } from '../sockets/socket.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getMessagesByTarget = asyncHandler(async (req, res) => {
  const { conversationId } = req.params;
  const { cursor, limit, type = 'conversation' } = req.query;

  const targetType = type === 'room' ? 'room' : 'conversation';
  const result = await getPaginatedMessages({
    targetType,
    targetId: conversationId,
    userId: req.user._id,
    cursor,
    limit,
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const createMessage = asyncHandler(async (req, res) => {
  const {
    conversationId = null,
    roomId = null,
    content = '',
    messageType = 'text',
    attachments = [],
    clientMessageId = null,
  } = req.body;

  const result = await sendMessageToTarget({
    senderId: req.user._id,
    conversationId,
    roomId,
    content,
    messageType,
    attachments,
    clientMessageId,
    isUserOnlineFn: isUserOnline,
  });

  if (!result.isDuplicate) {
    const io = req.app.get('io');
    if (io) {
      if (result.targetType === 'conversation') {
        io.to(`conversation:${result.target._id}`).emit('receiveMessage', {
          message: result.message,
          conversationId: String(result.target._id),
        });
        for (const recipientId of result.recipientIds) {
          io.to(`user:${recipientId}`).emit('receiveMessage', {
            message: result.message,
            conversationId: String(result.target._id),
            isNotification: true,
          });
        }
      } else {
        io.to(`room:${result.target._id}`).emit('receiveMessage', {
          message: result.message,
          roomId: String(result.target._id),
        });
        for (const recipientId of result.recipientIds) {
          io.to(`user:${recipientId}`).emit('receiveMessage', {
            message: result.message,
            roomId: String(result.target._id),
            isNotification: true,
          });
        }
      }
    }
  }

  res.status(result.isDuplicate ? 200 : 201).json({
    success: true,
    message: result.isDuplicate ? 'Message already processed.' : 'Message sent.',
    data: {
      message: result.message,
      isDuplicate: result.isDuplicate,
    },
  });
});
