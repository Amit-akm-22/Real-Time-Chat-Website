import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Hash, HelpCircle, MessageSquare, Users } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { CommunityDiscoveryCard } from '../components/users/CommunityDiscoveryCard.jsx';
import { CommunityStats } from '../components/users/CommunityStats.jsx';
import { QuickActionCards } from '../components/users/QuickActionCards.jsx';
import { ConversationList } from '../components/chat/ConversationList.jsx';
import { UserDirectory } from '../components/users/UserDirectory.jsx';
import { RoomDirectory } from '../components/rooms/RoomDirectory.jsx';
import { SupportInfoTab } from '../components/users/SupportInfoTab.jsx';
import { CreateJoinRoomModal } from '../components/rooms/CreateJoinRoomModal.jsx';
import { userService } from '../services/user.service.js';
import { useSocket } from '../hooks/useSocket.js';
import './Dashboard.css';

export const Dashboard = () => {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const tabsRef = useRef(null);

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('chats'); // 'chats' | 'users' | 'rooms' | 'support'
  const [chatFilter, setChatFilter] = useState('all');
  const [showRoomModal, setShowRoomModal] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const data = await userService.getStats();
      setStats(data);
    } catch {
      // Keep previous stats on transient failure
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadStats();
    socket.on('userOnline', refresh);
    socket.on('userOffline', refresh);
    socket.on('receiveMessage', refresh);
    socket.on('messageStatus', refresh);
    return () => {
      socket.off('userOnline', refresh);
      socket.off('userOffline', refresh);
      socket.off('receiveMessage', refresh);
      socket.off('messageStatus', refresh);
    };
  }, [socket, loadStats]);

  const scrollToTabs = () => {
    tabsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tabs = [
    { key: 'chats', label: 'Your Chats', icon: MessageSquare, badge: stats?.unreadMessages || 0 },
    { key: 'users', label: 'Available Users', icon: Users },
    { key: 'rooms', label: 'Group Chats', icon: Hash },
    { key: 'support', label: 'Support / Information', icon: HelpCircle },
  ];

  return (
    <AppLayout>
      <div className="dashboard-stack">
        <CommunityDiscoveryCard />

        <CommunityStats stats={stats} isLoading={statsLoading} />

        <QuickActionCards
          unreadCount={stats?.unreadMessages || 0}
          onOpenUnread={() => {
            setActiveTab('chats');
            setChatFilter('unread');
            scrollToTabs();
          }}
          onOpenChats={() => {
            setActiveTab('chats');
            setChatFilter('all');
            scrollToTabs();
          }}
          onOpenUsers={() => {
            setActiveTab('users');
            scrollToTabs();
          }}
          onOpenRoomModal={() => setShowRoomModal(true)}
        />

        <section ref={tabsRef} className="card dashboard-tabs-card" aria-label="Chat workspace navigation">
          <div className="dashboard-tabs-bar" role="tablist">
            {tabs.map(({ key, label, icon: Icon, badge }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeTab === key}
                className={`dashboard-tab-btn ${activeTab === key ? 'active' : ''}`}
                onClick={() => setActiveTab(key)}
              >
                <Icon size={17} />
                <span>{label}</span>
                {badge > 0 && <span className="badge badge-primary">{badge}</span>}
              </button>
            ))}
          </div>

          {activeTab === 'chats' && (
            <ConversationList
              externalFilter={chatFilter}
              onFilterChange={setChatFilter}
              onSelectConversation={(conv) => navigate(`/chats/${conv._id}`)}
            />
          )}

          {activeTab === 'users' && <UserDirectory compact />}

          {activeTab === 'rooms' && <RoomDirectory />}

          {activeTab === 'support' && <SupportInfoTab />}
        </section>
      </div>

      <CreateJoinRoomModal
        isOpen={showRoomModal}
        initialMode="create"
        onClose={() => setShowRoomModal(false)}
        onSuccess={(room) => {
          loadStats();
          if (room?._id) navigate(`/rooms/${room._id}`);
        }}
      />
    </AppLayout>
  );
};

export default Dashboard;
