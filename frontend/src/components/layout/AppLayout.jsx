import { useCallback, useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { Header } from './Header.jsx';
import { MobileBottomNav } from './MobileBottomNav.jsx';
import { useSocket } from '../../hooks/useSocket.js';
import { userService } from '../../services/user.service.js';
import './Layout.css';

export const AppLayout = ({
  children,
  fullBleed = false,
}) => {
  const { socket, connectionStatus } = useSocket();
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);

  const fetchUnreadCount = useCallback(async () => {
    try {
      const stats = await userService.getStats();
      setUnreadMessagesCount(Number(stats?.unreadMessages || 0));
    } catch {
      // Ignore transient failure
    }
  }, []);

  useEffect(() => {
    fetchUnreadCount();
  }, [fetchUnreadCount]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleRefreshStats = () => {
      fetchUnreadCount();
    };
    socket.on('receiveMessage', handleRefreshStats);
    socket.on('messageStatus', handleRefreshStats);
    return () => {
      socket.off('receiveMessage', handleRefreshStats);
      socket.off('messageStatus', handleRefreshStats);
    };
  }, [socket, fetchUnreadCount]);

  return (
    <div className="app-shell">
      <div className="app-main-wrapper">
        <Header unreadMessagesCount={unreadMessagesCount} />

        {(connectionStatus === 'reconnecting' || connectionStatus === 'error') && (
          <div className="connection-banner" role="status">
            <WifiOff size={15} />
            <span>
              {connectionStatus === 'reconnecting'
                ? 'Connection interrupted. Reconnecting to real-time server...'
                : 'Real-time connection unavailable. Retrying automatically...'}
            </span>
          </div>
        )}

        <main
          className="app-content"
          style={
            fullBleed
              ? { padding: 0, maxWidth: 'none', display: 'flex', flexDirection: 'column', minHeight: 0 }
              : undefined
          }
        >
          {children}
        </main>
      </div>

      <MobileBottomNav unreadMessagesCount={unreadMessagesCount} />
    </div>
  );
};
