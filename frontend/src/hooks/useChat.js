import { useCallback, useEffect, useRef, useState } from 'react';
import { chatService } from '../services/chat.service.js';
import { roomService } from '../services/room.service.js';
import { extractApiErrorMessage } from '../services/api.js';
import { useAuth } from './useAuth.js';
import { useSocket } from './useSocket.js';

const revokeLocalPreviews = (msg) => {
  msg?.attachments?.forEach((att) => {
    if (att.localPreviewUrl) URL.revokeObjectURL(att.localPreviewUrl);
  });
};

const createClientMsgId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cli-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
};

export const useChat = ({ targetType, targetId, onUnreadCleared } = {}) => {
  const { user } = useAuth();
  const { socket, isConnected, clearNotificationsForTarget } = useSocket();

  const [messages, setMessages] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [typingUsers, setTypingUsers] = useState({});
  const [roomOnlineUsers, setRoomOnlineUsers] = useState([]);

  const typingTimeoutRef = useRef(null);
  const lastTypingEmitRef = useRef(0);
  const isTypingActiveRef = useRef(false);

  const markTargetRead = useCallback(async () => {
    if (!targetId) return;
    try {
      if (targetType === 'conversation') {
        await chatService.markConversationRead(targetId);
        clearNotificationsForTarget({ conversationId: targetId });
      } else if (targetType === 'room') {
        await roomService.markRoomRead(targetId);
        clearNotificationsForTarget({ roomId: targetId });
      }
      onUnreadCleared?.(targetId);
    } catch {
      // Non-fatal read receipt error
    }
  }, [targetId, targetType, clearNotificationsForTarget, onUnreadCleared]);

  // Initial message fetch & socket channel join
  useEffect(() => {
    if (!targetId || !targetType) {
      setMessages([]);
      setNextCursor(null);
      setHasMore(false);
      setError('');
      setTypingUsers({});
      setRoomOnlineUsers([]);
      return undefined;
    }

    let cancelled = false;
    setMessages([]);
    setTypingUsers({});
    setIsLoading(true);
    setError('');

    const loadInitial = async () => {
      try {
        const res =
          targetType === 'conversation'
            ? await chatService.getConversationMessages(targetId, { limit: 30 })
            : await roomService.getRoomMessages(targetId, { limit: 30 });

        if (cancelled) return;
        setMessages(res.messages || []);
        setNextCursor(res.nextCursor || null);
        setHasMore(Boolean(res.hasMore));
        await markTargetRead();
      } catch (err) {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Unable to load chat history.'));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadInitial();

    return () => {
      cancelled = true;
    };
  }, [targetId, targetType, markTargetRead]);

  // Socket channel lifecycle and real-time listeners
  useEffect(() => {
    if (!socket || !targetId || !targetType) return undefined;

    const joinEvent = targetType === 'conversation' ? 'joinConversation' : 'joinRoom';
    const leaveEvent = targetType === 'conversation' ? 'leaveConversation' : 'leaveRoom';
    const payload =
      targetType === 'conversation' ? { conversationId: targetId } : { roomId: targetId };

    const joinChannel = () => {
      socket.emit(joinEvent, payload, (ack) => {
        if (ack?.ok && ack.roomUsers) {
          setRoomOnlineUsers(ack.roomUsers.onlineUsers || []);
        }
      });
    };

    if (socket.connected) {
      joinChannel();
    }

    const handleReconnect = () => {
      joinChannel();
    };

    const handleReceiveMessage = (eventPayload) => {
      const incoming = eventPayload?.message;
      if (!incoming) return;

      const matchesTarget =
        (targetType === 'conversation' &&
          String(eventPayload.conversationId || incoming.conversation) === String(targetId)) ||
        (targetType === 'room' &&
          String(eventPayload.roomId || incoming.room) === String(targetId));

      if (!matchesTarget) return;

      setMessages((prev) => {
        const idxById = prev.findIndex((m) => String(m._id) === String(incoming._id));
        if (idxById !== -1) {
          const next = [...prev];
          next[idxById] = { ...incoming, localStatus: 'confirmed' };
          return next;
        }

        if (incoming.clientMessageId) {
          const idxByClient = prev.findIndex(
            (m) => m.clientMessageId && m.clientMessageId === incoming.clientMessageId
          );
          if (idxByClient !== -1) {
            const next = [...prev];
            revokeLocalPreviews(next[idxByClient]);
            next[idxByClient] = { ...incoming, localStatus: 'confirmed' };
            return next;
          }
        }

        return [...prev, { ...incoming, localStatus: 'confirmed' }];
      });

      const senderId = String(incoming.sender?._id || incoming.sender || '');
      if (senderId && senderId !== String(user?._id)) {
        setTypingUsers((prev) => {
          if (!prev[senderId]) return prev;
          const next = { ...prev };
          delete next[senderId];
          return next;
        });
        markTargetRead();
      }
    };

    const handleTyping = (data) => {
      const matches =
        (targetType === 'conversation' && String(data.conversationId) === String(targetId)) ||
        (targetType === 'room' && String(data.roomId) === String(targetId));
      if (!matches || String(data.userId) === String(user?._id)) return;

      setTypingUsers((prev) => ({
        ...prev,
        [data.userId]: data.user?.name || data.user?.username || 'Someone',
      }));
    };

    const handleStopTyping = (data) => {
      const matches =
        (targetType === 'conversation' && String(data.conversationId) === String(targetId)) ||
        (targetType === 'room' && String(data.roomId) === String(targetId));
      if (!matches) return;

      setTypingUsers((prev) => {
        if (!prev[data.userId]) return prev;
        const next = { ...prev };
        delete next[data.userId];
        return next;
      });
    };

    const handleRoomUsers = (data) => {
      if (targetType === 'room' && String(data.roomId) === String(targetId)) {
        setRoomOnlineUsers(data.onlineUsers || []);
      }
    };

    const handleMessageStatus = (data) => {
      if (targetType === 'conversation' && String(data.conversationId) === String(targetId)) {
        if (data.status === 'read' && data.readByUserId) {
          setMessages((prev) =>
            prev.map((m) =>
              m.readBy?.includes(data.readByUserId)
                ? m
                : { ...m, readBy: [...(m.readBy || []), data.readByUserId] }
            )
          );
        } else if (data.status === 'delivered' && data.messageId) {
          setMessages((prev) =>
            prev.map((m) =>
              String(m._id) === String(data.messageId)
                ? { ...m, deliveredTo: data.deliveredTo || m.deliveredTo }
                : m
            )
          );
        }
      }
    };

    socket.on('connect', handleReconnect);
    socket.on('receiveMessage', handleReceiveMessage);
    socket.on('typing', handleTyping);
    socket.on('stopTyping', handleStopTyping);
    socket.on('roomUsers', handleRoomUsers);
    socket.on('messageStatus', handleMessageStatus);

    return () => {
      if (isTypingActiveRef.current) {
        socket.emit('stopTyping', payload);
        isTypingActiveRef.current = false;
      }
      socket.emit(leaveEvent, payload);
      socket.off('connect', handleReconnect);
      socket.off('receiveMessage', handleReceiveMessage);
      socket.off('typing', handleTyping);
      socket.off('stopTyping', handleStopTyping);
      socket.off('roomUsers', handleRoomUsers);
      socket.off('messageStatus', handleMessageStatus);
    };
  }, [socket, targetId, targetType, user?._id, markTargetRead]);

  const loadOlderMessages = useCallback(async () => {
    if (!targetId || !hasMore || !nextCursor || isLoadingMore) return 0;
    setIsLoadingMore(true);
    try {
      const res =
        targetType === 'conversation'
          ? await chatService.getConversationMessages(targetId, { cursor: nextCursor, limit: 30 })
          : await roomService.getRoomMessages(targetId, { cursor: nextCursor, limit: 30 });

      const older = res.messages || [];
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => String(m._id)));
        const uniqueOlder = older.filter((m) => !existingIds.has(String(m._id)));
        return [...uniqueOlder, ...prev];
      });
      setNextCursor(res.nextCursor || null);
      setHasMore(Boolean(res.hasMore));
      return older.length;
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load older messages.'));
      return 0;
    } finally {
      setIsLoadingMore(false);
    }
  }, [targetId, targetType, hasMore, nextCursor, isLoadingMore]);

  const stopTypingSignal = useCallback(() => {
    if (!socket || !isConnected || !targetId) return;
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    if (isTypingActiveRef.current) {
      const payload =
        targetType === 'conversation' ? { conversationId: targetId } : { roomId: targetId };
      socket.emit('stopTyping', payload);
      isTypingActiveRef.current = false;
    }
  }, [socket, isConnected, targetId, targetType]);

  const notifyTyping = useCallback(() => {
    if (!socket || !isConnected || !targetId) return;
    const now = Date.now();
    const payload =
      targetType === 'conversation' ? { conversationId: targetId } : { roomId: targetId };

    if (!isTypingActiveRef.current || now - lastTypingEmitRef.current > 1800) {
      socket.emit('typing', payload);
      lastTypingEmitRef.current = now;
      isTypingActiveRef.current = true;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    typingTimeoutRef.current = setTimeout(() => {
      stopTypingSignal();
    }, 1500);
  }, [socket, isConnected, targetId, targetType, stopTypingSignal]);

  const sendMessage = useCallback(
    async (rawContent, { existingClientMessageId = null, files = [] } = {}) => {
      const content = String(rawContent || '').trim();
      const pendingFiles = Array.isArray(files) ? files : [];
      if ((!content && pendingFiles.length === 0) || !targetId) return { ok: false };

      stopTypingSignal();

      const clientMessageId = existingClientMessageId || createClientMsgId();
      const optimisticAttachments = pendingFiles.map((file) => {
        const isImg = file.type?.startsWith('image/');
        return {
          fileId: '',
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          kind: isImg ? 'image' : 'file',
          localPreviewUrl: isImg ? URL.createObjectURL(file) : '',
        };
      });

      const optimisticMessage = {
        _id: `temp-${clientMessageId}`,
        clientMessageId,
        sender: user,
        conversation: targetType === 'conversation' ? targetId : null,
        room: targetType === 'room' ? targetId : null,
        content,
        messageType:
          pendingFiles.length > 0 && !content
            ? optimisticAttachments.every((a) => a.kind === 'image')
              ? 'image'
              : 'file'
            : 'text',
        attachments: optimisticAttachments,
        pendingFiles,
        deliveredTo: [user?._id],
        readBy: [user?._id],
        createdAt: new Date().toISOString(),
        localStatus: 'sending',
      };

      setMessages((prev) => {
        const existsIdx = prev.findIndex((m) => m.clientMessageId === clientMessageId);
        if (existsIdx !== -1) {
          const next = [...prev];
          next[existsIdx] = { ...next[existsIdx], localStatus: 'sending', errorText: '' };
          return next;
        }
        return [...prev, optimisticMessage];
      });

      let uploadedAttachments = [];
      if (pendingFiles.length > 0) {
        try {
          uploadedAttachments = await chatService.uploadAttachments({
            files: pendingFiles,
            ...(targetType === 'conversation'
              ? { conversationId: targetId }
              : { roomId: targetId }),
          });
        } catch (err) {
          const errMsg = extractApiErrorMessage(err, 'Failed to upload attachment(s).');
          setMessages((prev) =>
            prev.map((m) =>
              m.clientMessageId === clientMessageId
                ? { ...m, localStatus: 'failed', errorText: errMsg }
                : m
            )
          );
          return { ok: false, error: errMsg };
        }
      }

      const payload = {
        content,
        attachments: uploadedAttachments.map((a) => ({ fileId: a.fileId })),
        clientMessageId,
        ...(targetType === 'conversation' ? { conversationId: targetId } : { roomId: targetId }),
      };

      if (socket && isConnected) {
        return new Promise((resolve) => {
          let settled = false;
          const timer = setTimeout(() => {
            if (settled) return;
            settled = true;
            setMessages((prev) =>
              prev.map((m) =>
                m.clientMessageId === clientMessageId
                  ? { ...m, localStatus: 'failed', errorText: 'Delivery timed out. Tap retry.' }
                  : m
              )
            );
            resolve({ ok: false, error: 'Delivery timed out' });
          }, 8000);

          socket.emit('chatMessage', payload, (ack) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);

            if (ack?.ok && ack.message) {
              setMessages((prev) => {
                const idx = prev.findIndex(
                  (m) =>
                    m.clientMessageId === clientMessageId ||
                    String(m._id) === String(ack.message._id)
                );
                if (idx !== -1) {
                  const next = [...prev];
                  revokeLocalPreviews(next[idx]);
                  next[idx] = { ...ack.message, localStatus: 'confirmed' };
                  return next;
                }
                return [...prev, { ...ack.message, localStatus: 'confirmed' }];
              });
              resolve({ ok: true, message: ack.message });
            } else {
              const errMsg = ack?.error || 'Failed to send message';
              setMessages((prev) =>
                prev.map((m) =>
                  m.clientMessageId === clientMessageId
                    ? { ...m, localStatus: 'failed', errorText: errMsg }
                    : m
                )
              );
              resolve({ ok: false, error: errMsg });
            }
          });
        });
      }

      // REST fallback if socket is temporarily reconnecting
      try {
        const res = await chatService.sendMessage(payload);
        const saved = res.message;
        setMessages((prev) => {
          const idx = prev.findIndex((m) => m.clientMessageId === clientMessageId);
          if (idx !== -1) {
            const next = [...prev];
            revokeLocalPreviews(next[idx]);
            next[idx] = { ...saved, localStatus: 'confirmed' };
            return next;
          }
          return [...prev, { ...saved, localStatus: 'confirmed' }];
        });
        return { ok: true, message: saved };
      } catch (err) {
        const errMsg = extractApiErrorMessage(err, 'Unable to send message.');
        setMessages((prev) =>
          prev.map((m) =>
            m.clientMessageId === clientMessageId
              ? { ...m, localStatus: 'failed', errorText: errMsg }
              : m
          )
        );
        return { ok: false, error: errMsg };
      }
    },
    [socket, isConnected, targetId, targetType, user, stopTypingSignal]
  );

  return {
    messages,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    typingUsers: Object.values(typingUsers),
    roomOnlineUsers,
    loadOlderMessages,
    sendMessage,
    notifyTyping,
    stopTypingSignal,
  };
};
