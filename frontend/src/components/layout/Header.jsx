import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Hash,
  Home,
  LogOut,
  MessageSquare,
  Moon,
  ShieldAlert,
  Sun,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { Logo } from '../common/Logo.jsx';
import { Avatar } from '../common/Avatar.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatSmartTimestamp } from '../../utils/formatDate.js';

export const Header = ({ unreadMessagesCount = 0 }) => {
  const navigate = useNavigate();
  const { user, logout, logoutAll } = useAuth();
  const {
    connectionStatus,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useSocket();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setShowNotifMenu(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleLogout = async () => {
    setShowProfileMenu(false);
    await logout();
    showToast({ type: 'info', message: 'Signed out cleanly.' });
    navigate('/login');
  };

  const handleLogoutAll = async () => {
    setShowProfileMenu(false);
    await logoutAll();
    showToast({ type: 'info', message: 'Signed out from all active devices.' });
    navigate('/login');
  };

  const totalNotifBadge = unreadNotificationCount || unreadMessagesCount;

  const handleOpenNotification = (notif) => {
    markNotificationRead(notif.id);
    setShowNotifMenu(false);
    if (notif.conversationId) {
      navigate(`/chats/${notif.conversationId}`);
    } else if (notif.roomId) {
      navigate(`/rooms/${notif.roomId}`);
    }
  };

  const navItems = [
    { to: '/dashboard', label: 'Home', icon: Home },
    { to: '/chats', label: 'Chats', icon: MessageSquare, badge: unreadMessagesCount },
    { to: '/users', label: 'Users', icon: Users },
    { to: '/rooms', label: 'Rooms', icon: Hash },
    { to: '/profile', label: 'Profile', icon: UserIcon },
  ];

  const statusColor =
    connectionStatus === 'connected'
      ? 'var(--success)'
      : connectionStatus === 'reconnecting' || connectionStatus === 'connecting'
      ? 'var(--warning)'
      : 'var(--danger)';

  const statusLabel =
    connectionStatus === 'connected'
      ? 'Connected'
      : connectionStatus === 'reconnecting'
      ? 'Reconnecting'
      : connectionStatus === 'connecting'
      ? 'Connecting'
      : 'Offline';

  return (
    <header className="app-header">
      <div className="header-left">
        <Link to="/dashboard" className="header-brand-link" aria-label="PulseChat Home">
          <Logo size={34} />
        </Link>
      </div>

      <div className="header-right">
        <nav className="header-top-nav" aria-label="Primary navigation">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `header-nav-link ${isActive ? 'active' : ''}`}
              title={label}
            >
              <Icon size={17} style={{ flexShrink: 0 }} />
              <span className="header-nav-label">{label}</span>
              {badge > 0 && <span className="header-nav-badge">{badge > 99 ? '99+' : badge}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="header-socket-pill" title={`Real-time socket: ${statusLabel}`}>
          <span className="socket-dot" style={{ backgroundColor: statusColor }} />
          <span className="header-socket-label">{statusLabel}</span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            {isDark ? <Sun size={19} /> : <Moon size={19} />}
          </button>

          <div className="header-dropdown-wrap" ref={notifRef}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                setShowNotifMenu((p) => !p);
                setShowProfileMenu(false);
              }}
              aria-label="Notifications"
              aria-expanded={showNotifMenu}
            >
              <Bell size={19} />
              {totalNotifBadge > 0 && (
                <span className="icon-badge-dot">{totalNotifBadge > 99 ? '99+' : totalNotifBadge}</span>
              )}
            </button>

            {showNotifMenu && (
              <div className="dropdown-menu notifications-dropdown" role="menu">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '6px 10px 8px',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>Notifications</span>
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--accent)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                      }}
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="dropdown-divider" />

                {notifications.length === 0 ? (
                  <div
                    style={{
                      padding: '20px 12px',
                      textAlign: 'center',
                      color: 'var(--text-muted)',
                      fontSize: '0.84rem',
                    }}
                  >
                    {unreadMessagesCount > 0 ? (
                      <span>
                        You have <strong>{unreadMessagesCount}</strong> unread message
                        {unreadMessagesCount === 1 ? '' : 's'}.{' '}
                        <Link
                          to="/chats"
                          onClick={() => setShowNotifMenu(false)}
                          style={{ color: 'var(--accent)', fontWeight: 600 }}
                        >
                          Open chats
                        </Link>
                      </span>
                    ) : (
                      'No new real-time notifications.'
                    )}
                  </div>
                ) : (
                  <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                    {notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="dropdown-item"
                        onClick={() => handleOpenNotification(n)}
                        style={{
                          alignItems: 'flex-start',
                          background: n.read ? 'transparent' : 'var(--accent-soft)',
                          marginBottom: 4,
                        }}
                      >
                        <Avatar name={n.senderName} src={n.senderAvatar} size={32} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 6,
                              fontSize: '0.82rem',
                              fontWeight: 600,
                            }}
                          >
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {n.senderName}
                            </span>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                              {formatSmartTimestamp(n.createdAt)}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: '0.78rem',
                              color: 'var(--text-secondary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {n.content}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <div className="dropdown-divider" />
                <Link
                  to="/notifications"
                  className="dropdown-item"
                  onClick={() => setShowNotifMenu(false)}
                  style={{ justifyContent: 'center', color: 'var(--accent)', fontWeight: 600 }}
                >
                  View all notifications
                </Link>
              </div>
            )}
          </div>

          <div className="header-dropdown-wrap" ref={profileRef}>
            <button
              type="button"
              className="header-profile-btn"
              onClick={() => {
                setShowProfileMenu((p) => !p);
                setShowNotifMenu(false);
              }}
              aria-label="Open profile menu"
              aria-expanded={showProfileMenu}
            >
              <Avatar name={user?.name} src={user?.avatar} size={30} showStatus isOnline />
              <span className="header-profile-name">{user?.name}</span>
              <ChevronDown size={15} color="var(--text-muted)" />
            </button>

            {showProfileMenu && (
              <div className="dropdown-menu" style={{ width: 235 }} role="menu">
                <div style={{ padding: '8px 10px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{user?.name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    @{user?.username}
                  </div>
                </div>
                <div className="dropdown-divider" />
                <Link
                  to="/profile"
                  className="dropdown-item"
                  onClick={() => setShowProfileMenu(false)}
                >
                  <UserIcon size={16} />
                  Profile &amp; Settings
                </Link>
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    toggleTheme();
                    setShowProfileMenu(false);
                  }}
                >
                  {isDark ? <Sun size={16} /> : <Moon size={16} />}
                  {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                </button>
                <div className="dropdown-divider" />
                <button type="button" className="dropdown-item" onClick={handleLogoutAll}>
                  <ShieldAlert size={16} />
                  Sign out all devices
                </button>
                <button type="button" className="dropdown-item danger" onClick={handleLogout}>
                  <LogOut size={16} />
                  Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
