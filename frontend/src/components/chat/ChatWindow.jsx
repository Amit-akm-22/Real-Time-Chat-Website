import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  Hash,
  Image as ImageIcon,
  Loader2,
  LogOut,
  Paperclip,
  RotateCw,
  Send,
  Star,
  Users,
  X,
} from 'lucide-react';
import { Avatar } from '../common/Avatar.jsx';
import { EmojiPickerButton } from './EmojiPickerButton.jsx';
import { AttachmentPreviewList } from './AttachmentPreview.jsx';
import { ErrorState } from '../common/StateViews.jsx';
import { formatFileSize } from '../../services/chat.service.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useChat } from '../../hooks/useChat.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatLastSeen, formatMessageTime } from '../../utils/formatDate.js';
import './Chat.css';

export const ChatWindow = ({
  targetType,
  targetId,
  conversation = null,
  room = null,
  roomMembers = [],
  onBack,
  onToggleFavourite,
  onLeaveRoomClick,
  onUnreadCleared,
}) => {
  const { user } = useAuth();
  const { isUserOnline, connectionStatus } = useSocket();
  const { showToast } = useToast();

  const {
    messages,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    typingUsers,
    roomOnlineUsers,
    loadOlderMessages,
    sendMessage,
    notifyTyping,
    stopTypingSignal,
  } = useChat({ targetType, targetId, onUnreadCleared });

  const [draft, setDraft] = useState('');
  const [stagedFiles, setStagedFiles] = useState([]);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [showMembersDrawer, setShowMembersDrawer] = useState(false);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);

  const listRef = useRef(null);
  const textareaRef = useRef(null);
  const imageInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const prevScrollHeightRef = useRef(0);
  const isPrependingRef = useRef(false);

  useEffect(() => {
    setDraft('');
    setStagedFiles((prev) => {
      prev.forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
      return [];
    });
    setShowMembersDrawer(false);
    shouldAutoScrollRef.current = true;
  }, [targetId, targetType]);

  // Preserve scroll position when prepending older messages, otherwise auto-scroll to latest
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;

    if (isPrependingRef.current) {
      const diff = el.scrollHeight - prevScrollHeightRef.current;
      el.scrollTop = diff;
      isPrependingRef.current = false;
      return;
    }

    if (shouldAutoScrollRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const handleLoadOlder = async () => {
    const el = listRef.current;
    if (!el || isLoadingMore || !hasMore) return;
    prevScrollHeightRef.current = el.scrollHeight;
    isPrependingRef.current = true;
    await loadOlderMessages();
  };

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 90;
    shouldAutoScrollRef.current = nearBottom;
    setShowScrollBottomBtn(!nearBottom && messages.length > 6);

    if (el.scrollTop < 70 && hasMore && !isLoadingMore && !isLoading) {
      handleLoadOlder();
    }
  };

  const scrollToBottom = () => {
    const el = listRef.current;
    if (!el) return;
    shouldAutoScrollRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    setShowScrollBottomBtn(false);
  };

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const ALLOWED_FILE_TYPES = [
    ...ALLOWED_IMAGE_TYPES,
    'application/pdf',
    'text/plain',
    'text/csv',
    'application/json',
    'application/zip',
    'application/x-zip-compressed',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  ];

  const stageFiles = (incomingFileList) => {
    const incoming = Array.from(incomingFileList || []);
    if (incoming.length === 0) return;

    const validItems = [];
    for (const file of incoming) {
      if (file.size > 5 * 1024 * 1024) {
        showToast({ type: 'error', message: `${file.name} exceeds the 5 MB limit.` });
        continue;
      }
      if (!ALLOWED_FILE_TYPES.includes(file.type)) {
        showToast({
          type: 'error',
          message: `${file.name} has an unsupported format.`,
        });
        continue;
      }
      const isImage = ALLOWED_IMAGE_TYPES.includes(file.type);
      validItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        isImage,
        previewUrl: isImage ? URL.createObjectURL(file) : '',
      });
    }

    if (validItems.length === 0) return;

    setStagedFiles((prev) => {
      const combined = [...prev, ...validItems];
      if (combined.length > 4) {
        showToast({ type: 'info', message: 'Maximum 4 attachments per message.' });
        combined.slice(4).forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
        return combined.slice(0, 4);
      }
      return combined;
    });
    textareaRef.current?.focus();
  };

  const removeStagedFile = (id) => {
    setStagedFiles((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const handlePaste = (e) => {
    const items = e.clipboardData?.files;
    if (items && items.length > 0) {
      e.preventDefault();
      stageFiles(items);
    }
  };

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed && stagedFiles.length === 0) return;
    shouldAutoScrollRef.current = true;
    const filesToSend = stagedFiles.map((item) => item.file);
    stagedFiles.forEach((item) => item.previewUrl && URL.revokeObjectURL(item.previewUrl));
    setStagedFiles([]);
    setDraft('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await sendMessage(trimmed, { files: filesToSend });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleDraftChange = (e) => {
    setDraft(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
    if (e.target.value.trim()) {
      notifyTyping();
    } else {
      stopTypingSignal();
    }
  };

  const handleInsertEmoji = (emoji) => {
    setDraft((prev) => `${prev}${emoji}`);
    textareaRef.current?.focus();
  };

  const partner = conversation?.partner;
  const partnerOnline = partner ? isUserOnline(partner._id) || partner.isOnline : false;

  const activeRoomOnlineCount =
    roomOnlineUsers.length > 0
      ? roomOnlineUsers.length
      : roomMembers.filter((m) => isUserOnline(m._id) || m.isOnline).length || room?.onlineCount || 0;

  const handleCopyCode = async () => {
    if (!room?.roomCode) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      showToast({ type: 'info', message: `Copied room code: ${room.roomCode}` });
    } catch {
      showToast({ type: 'info', message: `Room code: ${room.roomCode}` });
    }
  };

  const renderMessageTick = (msg) => {
    if (msg.localStatus === 'sending') {
      return <Clock size={12} title="Sending..." />;
    }
    if (msg.localStatus === 'failed') {
      return <AlertCircle size={12} color="#fecaca" title="Failed to send" />;
    }
    const readCount = (msg.readBy || []).length;
    const deliveredCount = (msg.deliveredTo || []).length;
    if (readCount > 1) {
      return <CheckCheck size={13} title="Read" />;
    }
    if (deliveredCount > 1) {
      return <CheckCheck size={13} style={{ opacity: 0.78 }} title="Delivered" />;
    }
    return <Check size={13} style={{ opacity: 0.78 }} title="Sent" />;
  };

  const typingText =
    typingUsers.length === 1
      ? `${typingUsers[0]} is typing`
      : typingUsers.length === 2
      ? `${typingUsers[0]} and ${typingUsers[1]} are typing`
      : typingUsers.length > 2
      ? `${typingUsers[0]} and ${typingUsers.length - 1} others are typing`
      : '';

  return (
    <div className="chat-window">
      {/* Chat Header */}
      <div className="chat-window-header">
        <div className="chat-header-left">
          {onBack && (
            <button
              type="button"
              className="btn-icon chat-back-btn"
              onClick={onBack}
              aria-label="Back to list"
            >
              <ArrowLeft size={19} />
            </button>
          )}

          {targetType === 'conversation' ? (
            <Avatar
              name={partner?.name || 'User'}
              src={partner?.avatar}
              size={40}
              showStatus
              isOnline={partnerOnline}
            />
          ) : (
            <div className="room-avatar-badge" style={{ width: 40, height: 40 }}>
              <Hash size={19} />
            </div>
          )}

          <div style={{ minWidth: 0 }}>
            <div className="chat-header-title">
              {targetType === 'conversation' ? partner?.name || 'Conversation' : room?.name || 'Room'}
            </div>
            <div className="chat-header-subtitle">
              {targetType === 'conversation' ? (
                partnerOnline ? (
                  <span style={{ color: 'var(--success)', fontWeight: 600 }}>Online</span>
                ) : (
                  <span>{formatLastSeen(partner?.lastSeen)}</span>
                )
              ) : (
                <span>
                  <strong style={{ color: 'var(--success)' }}>{activeRoomOnlineCount} online</strong>
                  {' · '}
                  {room?.memberCount || roomMembers.length} members
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="chat-header-actions">
          {targetType === 'conversation' && onToggleFavourite && (
            <button
              type="button"
              className="btn-icon"
              onClick={onToggleFavourite}
              aria-label={conversation?.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
              title={conversation?.isFavourite ? 'Favourited' : 'Mark favourite'}
            >
              <Star
                size={18}
                fill={conversation?.isFavourite ? '#f59e0b' : 'none'}
                color={conversation?.isFavourite ? '#f59e0b' : 'var(--text-secondary)'}
              />
            </button>
          )}

          {targetType === 'room' && (
            <>
              {room?.roomCode && (
                <button
                  type="button"
                  className="room-code-chip"
                  onClick={handleCopyCode}
                  title="Copy room code"
                >
                  <span>{room.roomCode}</span>
                  <Copy size={12} />
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowMembersDrawer((p) => !p)}
              >
                <Users size={15} />
                <span className="hide-xs">Members</span>
              </button>
              {onLeaveRoomClick && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onLeaveRoomClick}
                  title="Leave room"
                  style={{ color: 'var(--danger)' }}
                >
                  <LogOut size={15} />
                  <span className="hide-xs">Leave</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Main Content + Optional Room Members Drawer */}
      <div
        className="chat-body-split"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target) setIsDraggingOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          if (e.dataTransfer?.files?.length) {
            stageFiles(e.dataTransfer.files);
          }
        }}
      >
        {isDraggingOver && (
          <div className="chat-drop-overlay" aria-hidden="true">
            Drop images or files here to attach
          </div>
        )}
        <div className="chat-messages-pane">
          <div className="chat-messages-scroll" ref={listRef} onScroll={handleScroll}>
            {hasMore && (
              <div style={{ textAlign: 'center', marginBottom: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleLoadOlder}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore && <Loader2 size={14} className="spin" />}
                  {isLoadingMore ? 'Loading older messages...' : 'Load older messages'}
                </button>
              </div>
            )}

            {isLoading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingTop: 12 }}>
                <div className="skeleton" style={{ width: '58%', height: 48, borderRadius: 14 }} />
                <div
                  className="skeleton"
                  style={{ width: '48%', height: 44, borderRadius: 14, alignSelf: 'flex-end' }}
                />
                <div className="skeleton" style={{ width: '64%', height: 56, borderRadius: 14 }} />
              </div>
            ) : error ? (
              <ErrorState message={error} onRetry={() => window.location.reload()} />
            ) : messages.length === 0 ? (
              <div className="chat-empty-thread">
                <div className="chat-empty-badge">
                  {targetType === 'room' ? <Hash size={22} /> : <Send size={20} />}
                </div>
                <h4 style={{ margin: '0 0 6px' }}>
                  {targetType === 'room'
                    ? `Welcome to ${room?.name || 'this room'}`
                    : `Start chatting with ${partner?.name || 'your contact'}`}
                </h4>
                <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                  Messages are delivered in real time and saved securely to history.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const senderId = String(msg.sender?._id || msg.sender || '');
                const isOwn = senderId === String(user?._id);
                const prevSenderId =
                  idx > 0 ? String(messages[idx - 1].sender?._id || messages[idx - 1].sender || '') : '';
                const showSenderHeader = !isOwn && senderId !== prevSenderId;

                return (
                  <div
                    key={msg._id || msg.clientMessageId}
                    className={`msg-row ${isOwn ? 'own' : 'other'}`}
                  >
                    {!isOwn && (
                      <div style={{ width: 32, flexShrink: 0 }}>
                        {showSenderHeader && (
                          <Avatar
                            name={msg.sender?.name || 'User'}
                            src={msg.sender?.avatar}
                            size={30}
                          />
                        )}
                      </div>
                    )}

                    <div className={`msg-bubble-col ${isOwn ? 'own' : 'other'}`}>
                      {showSenderHeader && targetType === 'room' && (
                        <span className="msg-sender-name">{msg.sender?.name || 'Member'}</span>
                      )}

                      <div
                        className={`msg-bubble ${isOwn ? 'own' : 'other'} ${
                          msg.localStatus === 'sending' ? 'sending' : ''
                        } ${msg.localStatus === 'failed' ? 'failed' : ''}`}
                      >
                        <AttachmentPreviewList
                          attachments={msg.attachments}
                          isOwn={isOwn}
                        />
                        {msg.content && <div className="msg-content">{msg.content}</div>}
                        <div className="msg-meta">
                          <span>{formatMessageTime(msg.createdAt)}</span>
                          {isOwn && renderMessageTick(msg)}
                        </div>
                      </div>

                      {msg.localStatus === 'failed' && (
                        <button
                          type="button"
                          className="msg-retry-btn"
                          onClick={() =>
                            sendMessage(msg.content, {
                              existingClientMessageId: msg.clientMessageId,
                              files: msg.pendingFiles || [],
                            })
                          }
                        >
                          <RotateCw size={12} />
                          <span>{msg.errorText || 'Failed. Retry'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {showScrollBottomBtn && (
            <button
              type="button"
              className="scroll-bottom-btn"
              onClick={scrollToBottom}
              aria-label="Scroll to latest messages"
            >
              <ArrowDown size={15} />
              <span>Latest</span>
            </button>
          )}

          {/* Typing Indicator */}
          <div className="typing-bar" aria-live="polite">
            {typingText && (
              <div className="typing-pill">
                <span>{typingText}</span>
                <span className="typing-dots" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              </div>
            )}
          </div>

          {/* Staged Attachments Tray */}
          {stagedFiles.length > 0 && (
            <div className="staged-attachments-tray" aria-label="Selected attachments">
              {stagedFiles.map((item) => (
                <div key={item.id} className="staged-attachment-chip">
                  {item.isImage && item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="staged-thumb"
                    />
                  ) : (
                    <div className="staged-file-icon">
                      <FileText size={16} />
                    </div>
                  )}
                  <div className="staged-meta">
                    <span className="staged-name" title={item.file.name}>
                      {item.file.name}
                    </span>
                    <span className="staged-size">{formatFileSize(item.file.size)}</span>
                  </div>
                  <button
                    type="button"
                    className="staged-remove-btn"
                    onClick={() => removeStagedFile(item.id)}
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Composer */}
          <div className="chat-composer">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              multiple
              hidden
              onChange={(e) => {
                stageFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.csv,.json,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx,image/png,image/jpeg,image/gif,image/webp"
              multiple
              hidden
              onChange={(e) => {
                stageFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <EmojiPickerButton onSelect={handleInsertEmoji} />

            <button
              type="button"
              className="btn-icon"
              onClick={() => imageInputRef.current?.click()}
              aria-label="Attach image"
              title="Send image"
            >
              <ImageIcon size={20} />
            </button>

            <button
              type="button"
              className="btn-icon"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach file"
              title="Send file"
            >
              <Paperclip size={19} />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              className="chat-composer-input"
              placeholder={
                connectionStatus === 'disconnected'
                  ? 'Reconnecting — message will send via secure fallback...'
                  : 'Type a message... (Enter to send, Shift+Enter for new line)'
              }
              value={draft}
              onChange={handleDraftChange}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              aria-label="Message input"
            />

            <button
              type="button"
              className="btn btn-primary chat-send-btn"
              onClick={handleSend}
              disabled={!draft.trim() && stagedFiles.length === 0}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          </div>
        </div>

        {/* Optional Room Members Side Drawer */}
        {targetType === 'room' && showMembersDrawer && (
          <aside className="room-members-drawer" aria-label="Room members">
            <div className="room-members-header">
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                Members ({roomMembers.length})
              </span>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowMembersDrawer(false)}
                aria-label="Close members list"
              >
                <X size={16} />
              </button>
            </div>
            <div className="room-members-list">
              {roomMembers.map((member) => {
                const online = isUserOnline(member._id) || member.isOnline;
                return (
                  <div key={member._id} className="room-member-row">
                    <Avatar
                      name={member.name || member.username || 'User'}
                      src={member.avatar}
                      size={32}
                      showStatus
                      isOnline={online}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {member.name || member.username || 'Member'}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        @{member.username || 'user'}
                        {member.isAdmin ? ' · Admin' : ''}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
