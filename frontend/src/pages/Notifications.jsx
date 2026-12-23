import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, MessageSquare } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { Avatar } from '../components/common/Avatar.jsx';
import { EmptyState } from '../components/common/StateViews.jsx';
import { useSocket } from '../hooks/useSocket.js';
import { chatService } from '../services/chat.service.js';
import { formatSmartTimestamp } from '../utils/formatDate.js';

export const Notifications = () => {
  const navigate = useNavigate();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useSocket();
  const [unreadConversations, setUnreadConversations] = useState([]);

  useEffect(() => {
    const loadUnread = async () => {
      try {
        const res = await chatService.getConversations({ filter: 'unread' });
        setUnreadConversations(res.conversations || []);
      } catch {
        // Ignore transient failure
      }
    };
    loadUnread();
  }, []);

  const hasItems = notifications.length > 0 || unreadConversations.length > 0;

  return (
    <AppLayout>
      <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>Activity Feed</h2>
          {notifications.length > 0 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={markAllNotificationsRead}>
              <CheckCheck size={15} />
              Mark all read
            </button>
          )}
        </div>

        {!hasItems ? (
          <EmptyState
            icon={Bell}
            title="You are all caught up"
            description="New direct messages and group room mentions will show up here in real time."
            actionLabel="Go to Chats"
            onAction={() => navigate('/chats')}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                role="button"
                tabIndex={0}
                onClick={() => {
                  markNotificationRead(n.id);
                  if (n.conversationId) navigate(`/chats/${n.conversationId}`);
                  else if (n.roomId) navigate(`/rooms/${n.roomId}`);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    markNotificationRead(n.id);
                    if (n.conversationId) navigate(`/chats/${n.conversationId}`);
                    else if (n.roomId) navigate(`/rooms/${n.roomId}`);
                  }
                }}
                className="conv-row"
                style={{
                  background: n.read ? 'var(--bg-surface)' : 'var(--accent-soft)',
                }}
              >
                <Avatar name={n.senderName} src={n.senderAvatar} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600 }}>{n.senderName}</span>
                    <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {formatSmartTimestamp(n.createdAt)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    {n.content}
                  </div>
                </div>
              </div>
            ))}

            {unreadConversations.map((conv) => (
              <div
                key={conv._id}
                role="button"
                tabIndex={0}
                onClick={() => navigate(`/chats/${conv._id}`)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(`/chats/${conv._id}`);
                }}
                className="conv-row has-unread"
              >
                <Avatar
                  name={conv.partner?.name}
                  src={conv.partner?.avatar}
                  size={40}
                  showStatus
                  isOnline={conv.partner?.isOnline}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ fontWeight: 600 }}>{conv.partner?.name}</span>
                    <span className="badge badge-primary">{conv.unreadCount} unread</span>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    <MessageSquare size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
                    {conv.lastMessage?.content || 'Unread conversation'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Notifications;
