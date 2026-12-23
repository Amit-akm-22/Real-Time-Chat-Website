import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Copy,
  Globe,
  Hash,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Plus,
  Search,
  Users,
} from 'lucide-react';
import { ListSkeleton } from '../common/LoadingSkeleton.jsx';
import { EmptyState, ErrorState } from '../common/StateViews.jsx';
import { CreateJoinRoomModal } from './CreateJoinRoomModal.jsx';
import { roomService } from '../../services/room.service.js';
import { formatMessagePreview } from '../../services/chat.service.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useToast } from '../../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../../services/api.js';
import { formatSmartTimestamp } from '../../utils/formatDate.js';

export const RoomDirectory = () => {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const { showToast } = useToast();

  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'joined' | 'public'
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [joiningId, setJoiningId] = useState(null);
  const [modalState, setModalState] = useState({ open: false, mode: 'create' });

  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await roomService.getRooms({ q: search.trim(), filter });
      setRooms(data || []);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load chat rooms.'));
    } finally {
      setIsLoading(false);
    }
  }, [search, filter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRooms();
    }, 260);
    return () => clearTimeout(timer);
  }, [loadRooms]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadRooms();
    socket.on('receiveMessage', refresh);
    socket.on('roomUsers', refresh);
    return () => {
      socket.off('receiveMessage', refresh);
      socket.off('roomUsers', refresh);
    };
  }, [socket, loadRooms]);

  const handleJoinRoom = async (room) => {
    setJoiningId(room._id);
    try {
      await roomService.joinRoom(room._id);
      showToast({ type: 'success', message: `Joined ${room.name}` });
      navigate(`/rooms/${room._id}`);
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Could not join room.'),
      });
    } finally {
      setJoiningId(null);
    }
  };

  const handleCopyCode = async (e, code) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      showToast({ type: 'info', message: `Copied room code ${code}` });
    } catch {
      showToast({ type: 'info', message: `Room code: ${code}` });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="directory-toolbar">
        <div className="directory-search-wrap">
          <Search size={16} className="directory-search-icon" />
          <input
            type="text"
            className="input-field directory-search-input"
            placeholder="Search rooms by name, topic, or code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setModalState({ open: true, mode: 'join' })}
          >
            <KeyRound size={15} />
            Join with Code
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setModalState({ open: true, mode: 'create' })}
          >
            <Plus size={15} />
            Create Room
          </button>
        </div>
      </div>

      <div className="filter-pills">
        {[
          { key: 'all', label: 'All Rooms' },
          { key: 'joined', label: 'Joined' },
          { key: 'public', label: 'Public' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            className={`filter-pill ${filter === item.key ? 'active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <ListSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRooms} />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon={Hash}
          title="No group rooms found"
          description="Create a new room or join an existing private room using its invite code."
          actionLabel="Create Room"
          onAction={() => setModalState({ open: true, mode: 'create' })}
        />
      ) : (
        <div className="rooms-grid">
          {rooms.map((room) => (
            <div key={room._id} className="card room-card">
              <div className="room-card-header">
                <div className="room-avatar-badge">
                  <Hash size={19} />
                </div>

                <div className="room-header-content">
                  <h3 className="room-card-name">{room.name}</h3>
                  <div className="room-badges-row">
                    <span className={`badge ${room.isPrivate ? 'badge-muted' : 'badge-soft'}`}>
                      {room.isPrivate ? (
                        <Lock size={11} style={{ marginRight: 4 }} />
                      ) : (
                        <Globe size={11} style={{ marginRight: 4 }} />
                      )}
                      {room.isPrivate ? 'Private' : 'Public'}
                    </span>

                    {room.roomCode && (
                      <button
                        type="button"
                        className="room-code-chip"
                        onClick={(e) => handleCopyCode(e, room.roomCode)}
                        title="Copy room invite code"
                      >
                        <span>{room.roomCode}</span>
                        <Copy size={12} />
                      </button>
                    )}

                    {room.unreadCount > 0 && (
                      <span className="badge badge-primary">{room.unreadCount} unread</span>
                    )}
                  </div>
                </div>
              </div>

              <p className="room-card-desc">
                {room.description || 'Real-time group workspace for collaborative messaging.'}
              </p>

              {room.lastMessage && (
                <div className="room-last-msg">
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                    {room.lastMessage.sender?.name || 'Member'}:{' '}
                  </span>
                  <span>{formatMessagePreview(room.lastMessage)}</span>
                </div>
              )}

              <div className="room-card-footer">
                <div className="room-meta-counts">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Users size={14} />
                    {room.memberCount}
                  </span>
                  <span className="room-online-indicator">
                    <span className="room-online-dot" />
                    {room.onlineCount} online
                  </span>
                  {room.lastMessageAt && (
                    <span>{formatSmartTimestamp(room.lastMessageAt)}</span>
                  )}
                </div>

                {room.isMember ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/rooms/${room._id}`)}
                  >
                    Open Room
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleJoinRoom(room)}
                    disabled={joiningId === room._id}
                  >
                    {joiningId === room._id ? (
                      <Loader2 size={14} className="spin" />
                    ) : (
                      <LogIn size={14} />
                    )}
                    Join Room
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <CreateJoinRoomModal
        isOpen={modalState.open}
        initialMode={modalState.mode}
        onClose={() => setModalState((p) => ({ ...p, open: false }))}
        onSuccess={(room) => {
          loadRooms();
          if (room?._id) navigate(`/rooms/${room._id}`);
        }}
      />
    </div>
  );
};
