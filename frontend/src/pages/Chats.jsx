import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { ConversationList } from '../components/chat/ConversationList.jsx';
import { ChatWindow } from '../components/chat/ChatWindow.jsx';
import { ErrorState } from '../components/common/StateViews.jsx';
import { chatService } from '../services/chat.service.js';
import { useToast } from '../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../services/api.js';
import '../components/chat/Chat.css';

export const Chats = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [activeConv, setActiveConv] = useState(null);
  const [convLoading, setConvLoading] = useState(false);
  const [convError, setConvError] = useState('');

  const loadConversation = useCallback(async (convId) => {
    if (!convId) {
      setActiveConv(null);
      setConvError('');
      return;
    }
    setConvLoading(true);
    setConvError('');
    try {
      const data = await chatService.getConversationById(convId);
      setActiveConv(data);
    } catch (err) {
      setConvError(extractApiErrorMessage(err, 'Unable to open this conversation.'));
      setActiveConv(null);
    } finally {
      setConvLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConversation(id);
  }, [id, loadConversation]);

  const handleToggleFavourite = async () => {
    if (!activeConv) return;
    try {
      const res = await chatService.toggleFavourite(activeConv._id);
      setActiveConv((prev) => (prev ? { ...prev, isFavourite: res.isFavourite } : prev));
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Could not update favourite status.'),
      });
    }
  };

  return (
    <AppLayout fullBleed>
      <div className={`chats-split-shell ${id ? 'thread-open' : ''}`}>
        <div className="chats-list-pane">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: '1.02rem', fontWeight: 700 }}>Conversations</h2>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => navigate('/users')}
            >
              New Chat
            </button>
          </div>

          <ConversationList
            activeConversationId={id}
            onSelectConversation={(conv) => navigate(`/chats/${conv._id}`)}
          />
        </div>

        <div className="chats-thread-pane">
          {!id ? (
            <div className="chats-placeholder">
              <div className="chat-empty-badge">
                <MessageSquare size={22} />
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>Select a conversation</h3>
              <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', maxWidth: 340, fontSize: '0.9rem' }}>
                Choose an existing conversation on the left or start a new one with any registered user.
              </p>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/users')}>
                Discover Users
              </button>
            </div>
          ) : convError ? (
            <div style={{ padding: 24 }}>
              <ErrorState message={convError} onRetry={() => loadConversation(id)} />
            </div>
          ) : convLoading && !activeConv ? (
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="skeleton" style={{ height: 54 }} />
              <div className="skeleton" style={{ height: 180 }} />
            </div>
          ) : (
            <ChatWindow
              targetType="conversation"
              targetId={id}
              conversation={activeConv}
              onBack={() => navigate('/chats')}
              onToggleFavourite={handleToggleFavourite}
            />
          )}
        </div>
      </div>
    </AppLayout>
  );
};

export default Chats;
