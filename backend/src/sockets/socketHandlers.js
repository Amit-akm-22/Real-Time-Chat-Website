import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Room from '../models/Room.js';
import User from '../models/User.js';
import { getPaginatedMessages, sendMessageToTarget } from '../services/message.service.js';

const buildRoomOnlinePayload = async (roomDoc, isUserOnlineFn) => {
  const populated = await Room.findById(roomDoc._id)
    .populate('members', 'name username avatar isOnline lastSeen')
    .lean();

  if (!populated) return { roomId: String(roomDoc._id), onlineUsers: [], onlineCount: 0, memberCount: 0 };

  const onlineUsers = (populated.members || []).filter((member) =>
    isUserOnlineFn(String(member._id))
  );

  return {
    roomId: String(populated._id),
    onlineUsers,
    onlineCount: onlineUsers.length,
    memberCount: (populated.members || []).length,
  };
};

export const registerSocketHandlers = (
  io,
  socket,
  { isUserOnline, getOnlineUserIds, unregisterUserSocket }
) => {
  const userId = socket.userId;

  socket.on('joinRoom', async (payload = {}, ack) => {
    try {
      const { roomId, cursor = null, limit = 30 } = payload || {};
      if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
        const msg = 'Valid roomId is required.';
        socket.emit('messageError', { message: msg, event: 'joinRoom' });
        return ack?.({ ok: false, error: msg });
      }

      const room = await Room.findById(roomId).lean();
      if (!room) {
        const msg = 'Room not found.';
        socket.emit('messageError', { message: msg, event: 'joinRoom' });
        return ack?.({ ok: false, error: msg });
      }

      const isMember = room.members.some((m) => String(m) === userId);
      if (!isMember) {
        const msg = 'You are not authorized to join this room.';
        socket.emit('messageError', { message: msg, event: 'joinRoom' });
        return ack?.({ ok: false, error: msg });
      }

      const channel = `room:${roomId}`;
      await socket.join(channel);

      const history = await getPaginatedMessages({
        targetType: 'room',
        targetId: roomId,
        userId,
        cursor,
        limit,
      });

      const roomUsersPayload = await buildRoomOnlinePayload(room, isUserOnline);
      io.to(channel).emit('roomUsers', roomUsersPayload);

      socket.to(channel).emit('userOnline', {
        userId,
        user: { ...socket.user, isOnline: true },
        roomId: String(roomId),
      });

      return ack?.({
        ok: true,
        ...history,
        roomUsers: roomUsersPayload,
      });
    } catch (err) {
      const msg = err.message || 'Failed to join room.';
      socket.emit('messageError', { message: msg, event: 'joinRoom' });
      return ack?.({ ok: false, error: msg });
    }
  });

  socket.on('leaveRoom', async (payload = {}, ack) => {
    try {
      const { roomId } = payload || {};
      if (!roomId) return ack?.({ ok: true });

      const channel = `room:${roomId}`;
      await socket.leave(channel);

      if (mongoose.Types.ObjectId.isValid(roomId)) {
        const room = await Room.findById(roomId).lean();
        if (room) {
          const roomUsersPayload = await buildRoomOnlinePayload(room, isUserOnline);
          io.to(channel).emit('roomUsers', roomUsersPayload);
        }
      }
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('joinConversation', async (payload = {}, ack) => {
    try {
      const { conversationId, cursor = null, limit = 30 } = payload || {};
      if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
        const msg = 'Valid conversationId is required.';
        socket.emit('messageError', { message: msg, event: 'joinConversation' });
        return ack?.({ ok: false, error: msg });
      }

      const conversation = await Conversation.findById(conversationId).lean();
      if (!conversation) {
        const msg = 'Conversation not found.';
        socket.emit('messageError', { message: msg, event: 'joinConversation' });
        return ack?.({ ok: false, error: msg });
      }

      const isParticipant = conversation.participants.some((p) => String(p) === userId);
      if (!isParticipant) {
        const msg = 'You are not authorized to access this conversation.';
        socket.emit('messageError', { message: msg, event: 'joinConversation' });
        return ack?.({ ok: false, error: msg });
      }

      const channel = `conversation:${conversationId}`;
      await socket.join(channel);

      const history = await getPaginatedMessages({
        targetType: 'conversation',
        targetId: conversationId,
        userId,
        cursor,
        limit,
      });

      return ack?.({
        ok: true,
        ...history,
      });
    } catch (err) {
      const msg = err.message || 'Failed to join conversation.';
      socket.emit('messageError', { message: msg, event: 'joinConversation' });
      return ack?.({ ok: false, error: msg });
    }
  });

  socket.on('leaveConversation', async (payload = {}, ack) => {
    try {
      const { conversationId } = payload || {};
      if (conversationId) {
        await socket.leave(`conversation:${conversationId}`);
      }
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('chatMessage', async (payload = {}, ack) => {
    const {
      conversationId = null,
      roomId = null,
      content = '',
      messageType = 'text',
      attachments = [],
      clientMessageId = null,
    } = payload || {};

    try {
      if (conversationId && !mongoose.Types.ObjectId.isValid(conversationId)) {
        throw new Error('Invalid conversationId.');
      }
      if (roomId && !mongoose.Types.ObjectId.isValid(roomId)) {
        throw new Error('Invalid roomId.');
      }

      const result = await sendMessageToTarget({
        senderId: userId,
        conversationId,
        roomId,
        content,
        messageType,
        attachments,
        clientMessageId,
        isUserOnlineFn: isUserOnline,
      });

      if (!result.isDuplicate) {
        if (result.targetType === 'conversation') {
          const channel = `conversation:${result.target._id}`;
          io.to(channel).emit('receiveMessage', {
            message: result.message,
            conversationId: String(result.target._id),
          });
          for (const recipientId of result.recipientIds) {
            io.to(`user:${recipientId}`).except(channel).emit('receiveMessage', {
              message: result.message,
              conversationId: String(result.target._id),
              isNotification: true,
            });
          }
          if (result.message.deliveredTo.length > 1) {
            io.to(channel).emit('messageStatus', {
              conversationId: String(result.target._id),
              messageId: String(result.message._id),
              status: 'delivered',
              deliveredTo: result.message.deliveredTo,
            });
          }
        } else {
          const channel = `room:${result.target._id}`;
          io.to(channel).emit('receiveMessage', {
            message: result.message,
            roomId: String(result.target._id),
          });
          for (const recipientId of result.recipientIds) {
            io.to(`user:${recipientId}`).except(channel).emit('receiveMessage', {
              message: result.message,
              roomId: String(result.target._id),
              isNotification: true,
            });
          }
        }
      }

      return ack?.({
        ok: true,
        message: result.message,
        isDuplicate: result.isDuplicate,
      });
    } catch (err) {
      const errorMessage = err.message || 'Unable to send message.';
      socket.emit('messageError', {
        message: errorMessage,
        clientMessageId,
        conversationId,
        roomId,
      });
      return ack?.({
        ok: false,
        error: errorMessage,
        clientMessageId,
      });
    }
  });

  socket.on('typing', async (payload = {}) => {
    const { conversationId = null, roomId = null } = payload || {};
    if (conversationId && socket.rooms.has(`conversation:${conversationId}`)) {
      socket.to(`conversation:${conversationId}`).emit('typing', {
        userId,
        user: socket.user,
        conversationId: String(conversationId),
      });
    } else if (roomId && socket.rooms.has(`room:${roomId}`)) {
      socket.to(`room:${roomId}`).emit('typing', {
        userId,
        user: socket.user,
        roomId: String(roomId),
      });
    }
  });

  socket.on('stopTyping', async (payload = {}) => {
    const { conversationId = null, roomId = null } = payload || {};
    if (conversationId && socket.rooms.has(`conversation:${conversationId}`)) {
      socket.to(`conversation:${conversationId}`).emit('stopTyping', {
        userId,
        conversationId: String(conversationId),
      });
    } else if (roomId && socket.rooms.has(`room:${roomId}`)) {
      socket.to(`room:${roomId}`).emit('stopTyping', {
        userId,
        roomId: String(roomId),
      });
    }
  });

  socket.on('disconnecting', () => {
    socket.data.joinedRoomIds = Array.from(socket.rooms)
      .filter((r) => r.startsWith('room:'))
      .map((r) => r.slice(5));
  });

  socket.on('disconnect', async () => {
    const { isLastConnection } = unregisterUserSocket(userId, socket.id);

    if (isLastConnection) {
      const lastSeen = new Date();
      try {
        await User.findByIdAndUpdate(userId, {
          $set: { isOnline: false, lastSeen },
        });
      } catch {
        // Non-fatal database sync error
      }
      io.emit('userOffline', { userId, lastSeen });
      io.emit('onlineUsers', { userIds: getOnlineUserIds() });
    }

    const joinedRoomIds = socket.data.joinedRoomIds || [];
    for (const roomId of joinedRoomIds) {
      try {
        const room = await Room.findById(roomId).lean();
        if (room) {
          const roomUsersPayload = await buildRoomOnlinePayload(room, isUserOnline);
          io.to(`room:${roomId}`).emit('roomUsers', roomUsersPayload);
        }
      } catch {
        // Ignore room cleanup failure
      }
    }
  });
};
