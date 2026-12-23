import { useState } from 'react';
import { Hash, KeyRound, Loader2, Lock, Globe, X } from 'lucide-react';
import { roomService } from '../../services/room.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../../services/api.js';

export const CreateJoinRoomModal = ({ isOpen, initialMode = 'create', onClose, onSuccess }) => {
  const { showToast } = useToast();
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Room name must be at least 2 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const room = await roomService.createRoom({
        name: name.trim(),
        description: description.trim(),
        isPrivate,
      });
      showToast({
        type: 'success',
        title: 'Room created',
        message: `${room.name} (${room.roomCode}) is ready!`,
      });
      setName('');
      setDescription('');
      setIsPrivate(false);
      onSuccess?.(room);
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to create room.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoinByCode = async (e) => {
    e.preventDefault();
    setError('');
    if (!roomCode.trim()) {
      setError('Please enter a valid room code (e.g., RM-ABC123).');
      return;
    }

    setIsSubmitting(true);
    try {
      const room = await roomService.joinRoomByCode(roomCode.trim().toUpperCase());
      showToast({
        type: 'success',
        title: 'Joined room',
        message: `You joined ${room.name}.`,
      });
      setRoomCode('');
      onSuccess?.(room);
      onClose();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to join room with that code.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="room-modal-title">
      <div className="modal-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <h3 id="room-modal-title" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>
            Create or Join a Group Room
          </h3>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'create'}
            className={`modal-tab-btn ${mode === 'create' ? 'active' : ''}`}
            onClick={() => {
              setMode('create');
              setError('');
            }}
          >
            <Hash size={15} />
            Create Room
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'join'}
            className={`modal-tab-btn ${mode === 'join' ? 'active' : ''}`}
            onClick={() => {
              setMode('join');
              setError('');
            }}
          >
            <KeyRound size={15} />
            Join with Code
          </button>
        </div>

        {error && (
          <div className="auth-alert" style={{ marginBottom: 14 }} role="alert">
            {error}
          </div>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label htmlFor="room-name" className="form-label">
                Room Name
              </label>
              <input
                id="room-name"
                type="text"
                className="input-field"
                placeholder="e.g. Engineering Standup"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
            </div>

            <div className="form-group">
              <label htmlFor="room-desc" className="form-label">
                Description (optional)
              </label>
              <textarea
                id="room-desc"
                rows={3}
                className="textarea-field"
                placeholder="What is this room about?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
              />
            </div>

            <div className="room-privacy-toggle">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                }}
              >
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
                />
                <span>
                  <strong>Private room</strong> — requires invite code to join
                </span>
                {isPrivate ? <Lock size={15} color="var(--warning)" /> : <Globe size={15} color="var(--accent)" />}
              </label>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting && <Loader2 size={16} className="spin" />}
                Create Room
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleJoinByCode} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label htmlFor="join-room-code" className="form-label">
                Room Invite Code
              </label>
              <input
                id="join-room-code"
                type="text"
                className="input-field"
                placeholder="e.g. RM-8X4K2P"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                style={{ textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting && <Loader2 size={16} className="spin" />}
                Join Room
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
