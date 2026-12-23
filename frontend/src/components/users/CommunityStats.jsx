import { MailCheck, MessageCircle, Radio, Users } from 'lucide-react';
import { StatCardsSkeleton } from '../common/LoadingSkeleton.jsx';

export const CommunityStats = ({ stats, isLoading }) => {
  if (isLoading && !stats) {
    return <StatCardsSkeleton />;
  }

  const items = [
    {
      label: 'Total Registered Users',
      value: stats?.totalUsers ?? 0,
      icon: Users,
      tone: 'var(--accent)',
      soft: 'var(--accent-soft)',
    },
    {
      label: 'Users Online',
      value: stats?.onlineUsers ?? 0,
      icon: Radio,
      tone: 'var(--success)',
      soft: 'var(--success-soft)',
    },
    {
      label: 'Conversations',
      value: stats?.conversationsCount ?? 0,
      icon: MessageCircle,
      tone: '#6366f1',
      soft: 'rgba(99, 102, 241, 0.12)',
    },
    {
      label: 'Unread Messages',
      value: stats?.unreadMessages ?? 0,
      icon: MailCheck,
      tone: 'var(--warning)',
      soft: 'var(--warning-soft)',
    },
  ];

  return (
    <section className="stats-grid" aria-label="Community statistics">
      {items.map(({ label, value, icon: Icon, tone, soft }) => (
        <div key={label} className="card stat-card">
          <div className="stat-card-top">
            <span className="stat-label">{label}</span>
            <span className="stat-icon-pill" style={{ color: tone, background: soft }}>
              <Icon size={17} />
            </span>
          </div>
          <div className="stat-value">{value}</div>
        </div>
      ))}
    </section>
  );
};
