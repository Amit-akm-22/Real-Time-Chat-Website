import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_ORIGIN, refreshAccessToken } from '../services/api.js';
import { formatMessagePreview } from '../services/chat.service.js';
import { useAuth } from '../hooks/useAuth.js';

export const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { accessToken, isAuthenticated, user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [notifications, setNotifications] = useState([]);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocket(null);
      setConnectionStatus('disconnected');
      setOnlineUserIds(new Set());
      setNotifications([]);
      return undefined;
    }

    // Reuse existing socket when token rotates without forcing unnecessary disconnect unless disconnected
    if (socketRef.current) {
      socketRef.current.auth = { token: accessToken };
      if (!socketRef.current.connected) {
        socketRef.current.connect();
      }
      return undefined;
    }

    setConnectionStatus('connecting');
    const instance = io(SOCKET_ORIGIN, {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 8000,
    });

    socketRef.current = instance;
    setSocket(instance);

    instance.on('connect', () => {
      setConnectionStatus('connected');
    });

    instance.io.on('reconnect_attempt', () => {
      setConnectionStatus('reconnecting');
    });

    instance.io.on('reconnect', () => {
      setConnectionStatus('connected');
    });

    instance.on('disconnect', () => {
      setConnectionStatus('disconnected');
    });

    instance.on('connect_error', async (err) => {
      setConnectionStatus('error');
      if (err?.message?.toLowerCase().includes('expired')) {
        try {
          const { accessToken: newToken } = await refreshAccessToken();
          instance.auth = { token: newToken };
          instance.connect();
        } catch {
          // AuthContext handles logout on failed refresh
        }
      }
    });

    instance.on('onlineUsers', ({ userIds = [] }) => {
      setOnlineUserIds(new Set(userIds.map(String)));
    });

    instance.on('userOnline', ({ userId }) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.add(String(userId));
        return next;
      });
    });

    instance.on('userOffline', ({ userId }) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const next = new Set(prev);
        next.delete(String(userId));
        return next;
      });
    });

    instance.on('receiveMessage', (payload) => {
      const msg = payload?.message;
      if (!msg) return;
      const senderId = String(msg.sender?._id || msg.sender || '');
      if (senderId === String(user?._id)) return;

      if (payload.isNotification) {
        setNotifications((prev) => [
          {
            id: String(msg._id),
            senderName: msg.sender?.name || 'User',
            senderUsername: msg.sender?.username || '',
            senderAvatar: msg.sender?.avatar || '',
            content: formatMessagePreview(msg),
            conversationId: payload.conversationId || null,
            roomId: payload.roomId || null,
            createdAt: msg.createdAt,
            read: false,
          },
          ...prev.filter((item) => item.id !== String(msg._id)).slice(0, 24),
        ]);
      }
    });

    return () => {
      instance.removeAllListeners();
      instance.disconnect();
      socketRef.current = null;
      setSocket(null);
      setConnectionStatus('disconnected');
    };
  }, [isAuthenticated, accessToken, user?._id]);

  const isUserOnline = useCallback(
    (userId) => onlineUserIds.has(String(userId)),
    [onlineUserIds]
  );

  const markNotificationRead = useCallback((notificationId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    );
  }, []);

  const clearNotificationsForTarget = useCallback(({ conversationId, roomId }) => {
    setNotifications((prev) =>
      prev.filter((n) => {
        if (conversationId && n.conversationId === String(conversationId)) return false;
        if (roomId && n.roomId === String(roomId)) return false;
        return true;
      })
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const value = useMemo(
    () => ({
      socket,
      connectionStatus,
      isConnected: connectionStatus === 'connected',
      onlineUserIds,
      isUserOnline,
      notifications,
      unreadNotificationCount: notifications.filter((n) => !n.read).length,
      markNotificationRead,
      clearNotificationsForTarget,
      markAllNotificationsRead,
    }),
    [
      socket,
      connectionStatus,
      onlineUserIds,
      isUserOnline,
      notifications,
      markNotificationRead,
      clearNotificationsForTarget,
      markAllNotificationsRead,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
};
