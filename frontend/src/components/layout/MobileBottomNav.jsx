import { NavLink } from 'react-router-dom';
import { Bell, Hash, Home, MessageSquare, Users } from 'lucide-react';
import { useSocket } from '../../hooks/useSocket.js';

export const MobileBottomNav = ({ unreadMessagesCount = 0 }) => {
  const { unreadNotificationCount } = useSocket();
  const notifCount = unreadNotificationCount || unreadMessagesCount;

  const items = [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/users', label: 'Users', icon: Users },
    { to: '/rooms', label: 'Rooms', icon: Hash },
    { to: '/notifications', label: 'Notifications', icon: Bell, badge: notifCount },
    { to: '/chats', label: 'Chats', icon: MessageSquare, badge: unreadMessagesCount },
  ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile bottom navigation">
      {items.map(({ to, label, icon: Icon, badge }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
        >
          <Icon size={20} />
          <span>{label}</span>
          {badge > 0 && <span className="bottom-nav-badge">{badge > 99 ? '99+' : badge}</span>}
        </NavLink>
      ))}
    </nav>
  );
};
