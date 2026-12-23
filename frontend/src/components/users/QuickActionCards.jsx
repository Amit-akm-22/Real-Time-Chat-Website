import { ArrowRight, BellDot, MessageSquare, PlusCircle, Users } from 'lucide-react';

export const QuickActionCards = ({
  unreadCount = 0,
  onOpenUnread,
  onOpenChats,
  onOpenUsers,
  onOpenRoomModal,
}) => {
  const actions = [
    {
      key: 'unread',
      title: 'Unread Messages',
      subtitle: unreadCount > 0 ? `${unreadCount} waiting for reply` : 'All caught up',
      icon: BellDot,
      badge: unreadCount,
      onClick: onOpenUnread,
    },
    {
      key: 'chats',
      title: 'Your Chats',
      subtitle: 'Manage active threads',
      icon: MessageSquare,
      onClick: onOpenChats,
    },
    {
      key: 'users',
      title: 'Available Users',
      subtitle: 'Browse & message people',
      icon: Users,
      onClick: onOpenUsers,
    },
    {
      key: 'room',
      title: 'Create / Join Room',
      subtitle: 'Start or enter group chat',
      icon: PlusCircle,
      onClick: onOpenRoomModal,
    },
  ];

  return (
    <section className="quick-actions-grid" aria-label="Quick actions">
      {actions.map(({ key, title, subtitle, icon: Icon, badge, onClick }) => (
        <button key={key} type="button" className="card quick-action-card" onClick={onClick}>
          <div className="quick-action-header">
            <span className="quick-action-icon">
              <Icon size={19} />
            </span>
            {badge > 0 ? (
              <span className="badge badge-primary">{badge}</span>
            ) : (
              <ArrowRight size={16} className="quick-action-arrow" />
            )}
          </div>
          <div className="quick-action-title">{title}</div>
          <div className="quick-action-subtitle">{subtitle}</div>
        </button>
      ))}
    </section>
  );
};
