import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, MessageSquarePlus, Search, Users } from 'lucide-react';
import { Avatar } from '../common/Avatar.jsx';
import { ListSkeleton } from '../common/LoadingSkeleton.jsx';
import { EmptyState, ErrorState } from '../common/StateViews.jsx';
import { userService } from '../../services/user.service.js';
import { chatService } from '../../services/chat.service.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../../services/api.js';
import { formatLastSeen } from '../../utils/formatDate.js';

export const UserDirectory = ({ compact = false }) => {
  const navigate = useNavigate();
  const { isUserOnline } = useSocket();
  const { showToast } = useToast();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'online'
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingId, setStartingId] = useState(null);

  const loadUsers = useCallback(async (q = '') => {
    setIsLoading(true);
    setError('');
    try {
      const data = await userService.getUsers({ q, limit: 50 });
      setUsers(Array.isArray(data?.users) ? data.users : []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load users.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadUsers]);

  const handleMessageUser = async (person) => {
    setStartingId(person._id);
    try {
      const conv = await chatService.createOrGetDirectConversation(person._id);
      navigate(`/chats/${conv._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Unable to open conversation.'),
      });
    } finally {
      setStartingId(null);
    }
  };

  const safeUsers = (Array.isArray(users) ? users : []).filter(
    (u) => u && typeof u === 'object'
  );

  const enrichedUsers = safeUsers
    .map((u) => ({
      ...u,
      liveOnline: Boolean(u._id && isUserOnline(u._id)) || Boolean(u.isOnline),
    }))
    .filter((u) => (statusFilter === 'online' ? u.liveOnline : true))
    .sort(
      (a, b) =>
        Number(b.liveOnline) - Number(a.liveOnline) ||
        (a.name || a.username || '').localeCompare(b.name || b.username || '')
    );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="directory-toolbar">
        <div className="directory-search-wrap">
          <Search size={16} className="directory-search-icon" />
          <input
            type="text"
            className="input-field directory-search-input"
            placeholder="Filter available users by name or username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="filter-pills">
          <button
            type="button"
            className={`filter-pill ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All Users ({safeUsers.length})
          </button>
          <button
            type="button"
            className={`filter-pill ${statusFilter === 'online' ? 'active' : ''}`}
            onClick={() => setStatusFilter('online')}
          >
            Online ({safeUsers.filter((u) => (u._id && isUserOnline(u._id)) || u.isOnline).length})
          </button>
        </div>
      </div>

      {isLoading ? (
        <ListSkeleton rows={compact ? 4 : 6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => loadUsers(search)} />
      ) : enrichedUsers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={statusFilter === 'online' ? 'No users online right now' : 'No users found'}
          description={
            statusFilter === 'online'
              ? 'Switch to All Users to start a conversation with offline teammates.'
              : 'No matching registered accounts were found.'
          }
          actionLabel={statusFilter === 'online' ? 'Show All Users' : undefined}
          onAction={statusFilter === 'online' ? () => setStatusFilter('all') : undefined}
        />
      ) : (
        <div className="users-list-shell" role="region" aria-label="Registered users directory">
          <div className="users-list-header" aria-hidden="true">
            <span>User</span>
            <span>Role / Bio</span>
            <span>Status</span>
            <span style={{ textAlign: 'right' }}>Action</span>
          </div>

          <div className="users-list">
            {enrichedUsers.map((person, index) => {
              const displayName = person.name || person.username || 'Unknown User';
              const handle = `@${person.username || 'user'}`;
              const statusText = person.liveOnline ? 'Online' : formatLastSeen(person.lastSeen);

              return (
                <div key={person._id || person.username || index} className="user-directory-row">
                  <div className="user-row-identity">
                    <Avatar
                      name={displayName}
                      src={person.avatar}
                      size={36}
                      showStatus
                      isOnline={person.liveOnline}
                    />
                    <div className="user-row-identity-text">
                      <span className="user-directory-name" title={displayName}>
                        {displayName}
                      </span>
                      <span className="user-directory-handle" title={handle}>
                        {handle}
                      </span>
                    </div>
                  </div>

                  <div
                    className="user-row-bio"
                    title={person.bio || 'Hey there! I am using PulseChat.'}
                  >
                    {person.bio || 'Hey there! I am using PulseChat.'}
                  </div>

                  <div className="user-row-status">
                    <span
                      className={`user-status-pill ${person.liveOnline ? 'online' : 'offline'}`}
                    >
                      <span className="user-status-dot" aria-hidden="true" />
                      <span>{statusText}</span>
                    </span>
                  </div>

                  <div className="user-row-action">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm user-chat-btn"
                      onClick={() => handleMessageUser(person)}
                      disabled={startingId === person._id}
                    >
                      {startingId === person._id ? (
                        <Loader2 size={14} className="spin" />
                      ) : (
                        <MessageSquarePlus size={14} />
                      )}
                      <span>Chat</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
