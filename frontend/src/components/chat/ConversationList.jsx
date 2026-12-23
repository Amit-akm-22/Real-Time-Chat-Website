import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  MessageSquare,
  Search,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import { Avatar } from '../common/Avatar.jsx';
import { ListSkeleton } from '../common/LoadingSkeleton.jsx';
import { EmptyState, ErrorState } from '../common/StateViews.jsx';
import { chatService } from '../../services/chat.service.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatMessagePreview } from '../../services/chat.service.js';
import { extractApiErrorMessage } from '../../services/api.js';
import { formatSmartTimestamp } from '../../utils/formatDate.js';

export const ConversationList = ({
  activeConversationId = null,
  onSelectConversation,
  externalFilter = null,
  onFilterChange,
  onUnreadTotalChange,
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, isUserOnline } = useSocket();
  const { showToast } = useToast();

  const [conversations, setConversations] = useState([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [filter, setFilter] = useState(externalFilter || 'all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [showSortOptions, setShowSortOptions] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (externalFilter && externalFilter !== filter) {
      setFilter(externalFilter);
    }
  }, [externalFilter]);

  const handleFilterClick = (nextFilter) => {
    setFilter(nextFilter);
    onFilterChange?.(nextFilter);
  };

  const loadConversations = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await chatService.getConversations({
        filter,
        q: search.trim(),
        sort,
      });
      setConversations(data.conversations || []);
      const unread = Number(data.totalUnread || 0);
      setTotalUnread(unread);
      onUnreadTotalChange?.(unread);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load conversations.'));
    } finally {
      setIsLoading(false);
    }
  }, [filter, search, sort, onUnreadTotalChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadConversations();
    }, 220);
    return () => clearTimeout(timer);
  }, [loadConversations]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleLiveUpdate = () => {
      loadConversations();
    };
    socket.on('receiveMessage', handleLiveUpdate);
    socket.on('messageStatus', handleLiveUpdate);
    return () => {
      socket.off('receiveMessage', handleLiveUpdate);
      socket.off('messageStatus', handleLiveUpdate);
    };
  }, [socket, loadConversations]);

  const handleToggleFavourite = async (e, convId) => {
    e.stopPropagation();
    try {
      const res = await chatService.toggleFavourite(convId);
      setConversations((prev) =>
        prev
          .map((c) => (c._id === convId ? { ...c, isFavourite: res.isFavourite } : c))
          .filter((c) => (filter === 'favourites' ? c.isFavourite : true))
      );
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Could not update favourite status.'),
      });
    }
  };

  const handleAccept = async (e, convId) => {
    e.stopPropagation();
    try {
      await chatService.acceptConversation(convId);
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, isAccepted: true } : c))
      );
      showToast({ type: 'success', message: 'Conversation accepted.' });
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Could not accept conversation.'),
      });
    }
  };

  const handleOpen = (conv) => {
    if (onSelectConversation) {
      onSelectConversation(conv);
    } else {
      navigate(`/chats/${conv._id}`);
    }
  };

  const renderLastStatusIcon = (conv) => {
    const last = conv.lastMessage;
    if (!last) return null;
    const senderId = String(last.sender?._id || last.sender || '');
    if (senderId !== String(user?._id)) return null;

    const readCount = (last.readBy || []).length;
    const deliveredCount = (last.deliveredTo || []).length;

    if (readCount > 1) {
      return <CheckCheck size={14} color="var(--accent)" style={{ flexShrink: 0 }} />;
    }
    if (deliveredCount > 1) {
      return <CheckCheck size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />;
    }
    return <Check size={14} color="var(--text-muted)" style={{ flexShrink: 0 }} />;
  };

  return (
    <div className="conversation-list-root">
      <div className="conv-controls">
        <div className="conv-search-row">
          <div className="directory-search-wrap" style={{ flex: 1 }}>
            <Search size={15} className="directory-search-icon" />
            <input
              type="text"
              className="input-field directory-search-input"
              placeholder="Search conversations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search conversations"
            />
          </div>

          <button
            type="button"
            className={`btn btn-secondary btn-sm ${showSortOptions ? 'active-filter-btn' : ''}`}
            onClick={() => setShowSortOptions((p) => !p)}
            aria-label="Toggle sorting options"
            title="Filter & sort options"
          >
            <SlidersHorizontal size={15} />
          </button>
        </div>

        {showSortOptions && (
          <div className="conv-sort-bar">
            <label htmlFor="conv-sort-select" style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600 }}>
              Sort by:
            </label>
            <select
              id="conv-sort-select"
              className="select-field"
              style={{ width: 'auto', padding: '4px 10px', fontSize: '0.82rem' }}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="newest">Newest activity</option>
              <option value="oldest">Oldest activity</option>
              <option value="unread">Unread first</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        )}

        <div className="filter-pills" role="tablist" aria-label="Conversation filters">
          {[
            { key: 'all', label: 'All' },
            { key: 'accepted', label: 'Accepted' },
            { key: 'unread', label: 'Unread', badge: totalUnread },
            { key: 'favourites', label: 'Favourites' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={`filter-pill ${filter === item.key ? 'active' : ''}`}
              onClick={() => handleFilterClick(item.key)}
            >
              <span>{item.label}</span>
              {item.badge > 0 && <span className="filter-pill-badge">{item.badge}</span>}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadConversations} />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={
            filter === 'unread'
              ? 'No unread conversations'
              : filter === 'favourites'
              ? 'No favourite conversations yet'
              : 'No conversations yet'
          }
          description="Search for registered users or browse Available Users to start a real-time chat."
          actionLabel={filter !== 'all' ? 'View All Chats' : 'Browse Users'}
          onAction={() => (filter !== 'all' ? handleFilterClick('all') : navigate('/users'))}
        />
      ) : (
        <div className="conv-items-stack">
          {conversations.map((conv) => {
            const partner = conv.partner;
            const online = partner ? isUserOnline(partner._id) || partner.isOnline : false;
            const isActive = String(activeConversationId) === String(conv._id);
            const lastSenderId = String(conv.lastMessage?.sender?._id || conv.lastMessage?.sender || '');
            const isOwnLast = lastSenderId && lastSenderId === String(user?._id);

            return (
              <div
                key={conv._id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpen(conv)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpen(conv);
                  }
                }}
                className={`conv-row ${isActive ? 'active' : ''} ${
                  conv.unreadCount > 0 ? 'has-unread' : ''
                }`}
              >
                <Avatar
                  name={partner?.name || 'User'}
                  src={partner?.avatar}
                  size={44}
                  showStatus
                  isOnline={online}
                />

                <div className="conv-row-body">
                  <div className="conv-row-top">
                    <div className="conv-partner-title">
                      <span className="conv-partner-name">{partner?.name || 'Unknown User'}</span>
                      <span className="conv-partner-handle">@{partner?.username}</span>
                    </div>
                    <span className="conv-time">
                      {formatSmartTimestamp(conv.lastMessageAt || conv.updatedAt)}
                    </span>
                  </div>

                  <div className="conv-row-bottom">
                    <div className="conv-preview">
                      {renderLastStatusIcon(conv)}
                      <span className="conv-preview-text">
                        {conv.lastMessage
                          ? `${isOwnLast ? 'You: ' : ''}${formatMessagePreview(conv.lastMessage)}`
                          : 'No messages yet — say hello!'}
                      </span>
                    </div>

                    <div className="conv-row-actions">
                      {!conv.isAccepted && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                          onClick={(e) => handleAccept(e, conv._id)}
                        >
                          Accept
                        </button>
                      )}
                      {conv.unreadCount > 0 && (
                        <span className="badge badge-primary">{conv.unreadCount}</span>
                      )}
                      <button
                        type="button"
                        className="conv-star-btn"
                        onClick={(e) => handleToggleFavourite(e, conv._id)}
                        aria-label={conv.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                        title={conv.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                      >
                        <Star
                          size={15}
                          fill={conv.isFavourite ? '#f59e0b' : 'none'}
                          color={conv.isFavourite ? '#f59e0b' : 'var(--text-muted)'}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
