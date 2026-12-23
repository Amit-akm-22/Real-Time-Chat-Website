import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Hash, KeyRound, Loader2, Lock } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { ChatWindow } from '../components/chat/ChatWindow.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { ErrorState } from '../components/common/StateViews.jsx';
import { roomService } from '../services/room.service.js';
import { useToast } from '../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../services/api.js';
import '../components/chat/Chat.css';

export const ChatRoom = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [needsPrivateCode, setNeedsPrivateCode] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const loadRoom = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setNeedsPrivateCode(false);
    try {
      const roomData = await roomService.getRoomById(id);
      setRoom(roomData);
      if (roomData.isMember) {
        const memRes = await roomService.getRoomMembers(id);
        setMembers(memRes.members || []);
      }
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403) {
        setNeedsPrivateCode(true);
      } else {
        setError(extractApiErrorMessage(err, 'Unable to load chat room.'));
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const handleJoinPublic = async () => {
    setIsJoining(true);
    try {
      await roomService.joinRoom(id);
      showToast({ type: 'success', message: 'Joined room successfully.' });
      await loadRoom();
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Unable to join room.'),
      });
    } finally {
      setIsJoining(false);
    }
  };

  const handleJoinWithCode = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setIsJoining(true);
    try {
      await roomService.joinRoom(id, inviteCode.trim().toUpperCase());
      showToast({ type: 'success', message: 'Joined private room!' });
      await loadRoom();
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Invalid room code.'),
      });
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeaveRoom = async () => {
    setIsLeaving(true);
    try {
      await roomService.leaveRoom(id);
      showToast({ type: 'info', message: `Left ${room?.name || 'room'}.` });
      navigate('/rooms', { replace: true });
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Unable to leave room.'),
      });
    } finally {
      setIsLeaving(false);
      setConfirmLeaveOpen(false);
    }
  };

  return (
    <AppLayout fullBleed>
      <div className="room-page-container">
        {isLoading ? (
          <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="skeleton" style={{ height: 56 }} />
            <div className="skeleton" style={{ height: 220 }} />
          </div>
        ) : needsPrivateCode ? (
          <div style={{ margin: 'auto', padding: 20, maxWidth: 420, width: '100%' }}>
            <div className="card" style={{ padding: 24, textAlign: 'center' }}>
              <div className="chat-empty-badge">
                <Lock size={22} />
              </div>
              <h3 style={{ margin: '0 0 8px' }}>Private Room</h3>
              <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                Enter the room invite code to join and access its messages.
              </p>
              <form onSubmit={handleJoinWithCode} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Enter code (e.g. RM-ABC123)"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '0.06em' }}
                />
                <button type="submit" className="btn btn-primary" disabled={isJoining}>
                  {isJoining ? <Loader2 size={16} className="spin" /> : <KeyRound size={16} />}
                  Join Private Room
                </button>
              </form>
            </div>
          </div>
        ) : error ? (
          <div style={{ padding: 24 }}>
            <ErrorState message={error} onRetry={loadRoom} />
          </div>
        ) : room && !room.isMember ? (
          <div style={{ margin: 'auto', padding: 20, maxWidth: 420, width: '100%' }}>
            <div className="card" style={{ padding: 24, textAlign: 'center' }}>
              <div className="chat-empty-badge">
                <Hash size={22} />
              </div>
              <h3 style={{ margin: '0 0 6px' }}>{room.name}</h3>
              <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                {room.description || 'Join this public room to view history and chat in real time.'}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleJoinPublic}
                disabled={isJoining}
              >
                {isJoining && <Loader2 size={16} className="spin" />}
                Join Room ({room.memberCount} members)
              </button>
            </div>
          </div>
        ) : (
          <ChatWindow
            targetType="room"
            targetId={id}
            room={room}
            roomMembers={members}
            onBack={() => navigate('/rooms')}
            onLeaveRoomClick={() => setConfirmLeaveOpen(true)}
          />
        )}
      </div>

      <ConfirmDialog
        isOpen={confirmLeaveOpen}
        title="Leave Room"
        message={`Are you sure you want to leave "${room?.name || 'this room'}"? You can rejoin later.`}
        confirmLabel="Leave Room"
        variant="danger"
        isLoading={isLeaving}
        onConfirm={handleLeaveRoom}
        onCancel={() => setConfirmLeaveOpen(false)}
      />
    </AppLayout>
  );
};

export default ChatRoom;
