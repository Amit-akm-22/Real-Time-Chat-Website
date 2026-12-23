import { Server } from 'socket.io';
import { getAllowedOrigins } from '../config/cors.js';
import User from '../models/User.js';
import socketAuthMiddleware from './socketAuth.js';
import { registerSocketHandlers } from './socketHandlers.js';

/**
 * In-memory userId -> Set<socketId> presence registry.
 * Note: In multi-instance production deployments, replace or back this registry
 * with a shared store such as Redis + @socket.io/redis-adapter.
 */
const userSockets = new Map();

export const isUserOnline = (userId) => {
  const key = String(userId);
  const sockets = userSockets.get(key);
  return Boolean(sockets && sockets.size > 0);
};

export const getOnlineUserIds = () => Array.from(userSockets.keys());

export const registerUserSocket = (userId, socketId) => {
  const key = String(userId);
  let set = userSockets.get(key);
  const isFirstConnection = !set || set.size === 0;
  if (!set) {
    set = new Set();
    userSockets.set(key, set);
  }
  set.add(socketId);
  return { isFirstConnection, connectionCount: set.size };
};

export const unregisterUserSocket = (userId, socketId) => {
  const key = String(userId);
  const set = userSockets.get(key);
  if (!set) {
    return { isLastConnection: true, connectionCount: 0 };
  }
  set.delete(socketId);
  if (set.size === 0) {
    userSockets.delete(key);
    return { isLastConnection: true, connectionCount: 0 };
  }
  return { isLastConnection: false, connectionCount: set.size };
};

export const clearPresenceRegistry = () => {
  userSockets.clear();
};

export const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const allowed = getAllowedOrigins();
        const normalized = origin.replace(/\/+$/, '');
        if (allowed.includes(normalized)) return callback(null, true);
        return callback(new Error(`Socket origin ${origin} not allowed.`));
      },
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  io.use(socketAuthMiddleware);

  io.on('connection', async (socket) => {
    const { userId, user } = socket;
    socket.join(`user:${userId}`);

    const { isFirstConnection } = registerUserSocket(userId, socket.id);

    if (isFirstConnection) {
      try {
        await User.findByIdAndUpdate(userId, {
          $set: { isOnline: true, lastSeen: new Date() },
        });
      } catch {
        // Non-fatal database sync error
      }
      io.emit('userOnline', { userId, user: { ...user, isOnline: true } });
    }

    socket.emit('onlineUsers', { userIds: getOnlineUserIds() });
    if (isFirstConnection) {
      socket.broadcast.emit('onlineUsers', { userIds: getOnlineUserIds() });
    }

    registerSocketHandlers(io, socket, {
      isUserOnline,
      getOnlineUserIds,
      unregisterUserSocket,
    });
  });

  return io;
};
