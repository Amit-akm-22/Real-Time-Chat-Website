import { CheckCircle2, Keyboard, Lock, Radio, ShieldCheck, Zap } from 'lucide-react';
import { useSocket } from '../../hooks/useSocket.js';

export const SupportInfoTab = () => {
  const { connectionStatus, isConnected } = useSocket();

  return (
    <div className="support-grid">
      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span className="quick-action-icon">
            <Radio size={19} />
          </span>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Live Connection Diagnostics</h3>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Real-time Socket.IO transport &amp; session security status
            </p>
          </div>
        </div>

        <div className="support-list">
          <div className="support-row">
            <span>WebSocket Status</span>
            <span className={`badge ${isConnected ? 'badge-success' : 'badge-muted'}`}>
              {connectionStatus}
            </span>
          </div>
          <div className="support-row">
            <span>Access Token Storage</span>
            <span className="badge badge-soft">In-Memory Only</span>
          </div>
          <div className="support-row">
            <span>Refresh Token Rotation</span>
            <span className="badge badge-success">HttpOnly Cookie + Family Reuse Guard</span>
          </div>
          <div className="support-row">
            <span>Message Delivery Guarantee</span>
            <span className="badge badge-soft">Persisted Before Broadcast</span>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <span className="quick-action-icon">
            <Keyboard size={19} />
          </span>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>Shortcuts &amp; Usage Tips</h3>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Navigate and message faster across desktop and mobile
            </p>
          </div>
        </div>

        <ul className="support-tips">
          <li>
            <Zap size={16} color="var(--accent)" />
            <span>
              Press <strong>Enter</strong> to send messages immediately, or{' '}
              <strong>Shift + Enter</strong> to add a new line.
            </span>
          </li>
          <li>
            <Lock size={16} color="var(--accent)" />
            <span>
              Private rooms generate a unique <code>RM-XXXXXX</code> invite code that you can copy
              and share with teammates.
            </span>
          </li>
          <li>
            <ShieldCheck size={16} color="var(--accent)" />
            <span>
              Visit <strong>Profile &amp; Settings</strong> anytime to sign out across all active
              browser sessions.
            </span>
          </li>
          <li>
            <CheckCircle2 size={16} color="var(--accent)" />
            <span>
              Scroll up in any conversation or room to seamlessly load older message history via
              cursor pagination.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
};
