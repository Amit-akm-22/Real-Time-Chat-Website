import { NavLink } from 'react-router-dom';
import { CheckCheck, Lock, MessageSquare, Paperclip, ShieldCheck, Zap } from 'lucide-react';
import { Logo } from '../common/Logo.jsx';
import { ThemeToggle } from '../common/ThemeToggle.jsx';

const HIGHLIGHTS = [
  { icon: Zap, text: 'Instant WebSocket sync & live typing' },
  { icon: ShieldCheck, text: 'Rotating HttpOnly JWT sessions' },
  { icon: Paperclip, text: 'Invite rooms & media sharing' },
];

export const AuthLayout = ({
  mode = 'login',
  title,
  subtitle,
  showcaseHeading,
  showcaseSubtext,
  children,
}) => {
  return (
    <div className="auth-page">
      <div className="auth-bg-glow" aria-hidden="true" />
      <ThemeToggle className="auth-theme-toggle" />

      <div className="auth-shell">
        <aside className="auth-showcase" aria-label="PulseChat platform overview">
          <div className="auth-showcase-top">
            <Logo size={30} />
            <span className="auth-live-pill">
              <span className="auth-live-dot" aria-hidden="true" />
              <span>Live</span>
            </span>
          </div>

          <div className="auth-showcase-copy">
            <h2 className="auth-showcase-title">{showcaseHeading}</h2>
            <p className="auth-showcase-sub">{showcaseSubtext}</p>
          </div>

          <div className="auth-preview-window" aria-hidden="true">
            <div className="auth-preview-header">
              <div className="auth-preview-room">
                <span className="auth-preview-avatar">
                  <MessageSquare size={13} />
                </span>
                <div>
                  <div className="auth-preview-room-name">General Lounge</div>
                  <div className="auth-preview-room-meta">4 active now</div>
                </div>
              </div>
              <span className="auth-preview-badge">Socket.IO</span>
            </div>

            <div className="auth-preview-messages">
              <div className="auth-preview-msg incoming">
                <span className="auth-preview-sender">Maya</span>
                <span>Room invite is live — ready to sync?</span>
              </div>

              <div className="auth-preview-msg outgoing">
                <span>Connected in real time.</span>
                <CheckCheck size={13} className="auth-preview-check" />
              </div>

              <div className="auth-preview-typing">
                <span className="auth-typing-dots">
                  <span />
                  <span />
                  <span />
                </span>
                <span className="auth-preview-typing-text">Alex is typing...</span>
              </div>
            </div>
          </div>

          <ul className="auth-highlights">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="auth-highlight-item">
                <span className="auth-highlight-icon">
                  <Icon size={13} />
                </span>
                <span className="auth-highlight-text">{text}</span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="auth-card" aria-label={mode === 'login' ? 'Sign In' : 'Create Account'}>
          <div className="auth-mobile-brand">
            <Logo size={34} />
          </div>

          <nav className="auth-mode-tabs" aria-label="Authentication mode">
            <NavLink
              to="/login"
              className={({ isActive }) => `auth-mode-tab ${isActive ? 'active' : ''}`}
            >
              Sign In
            </NavLink>
            <NavLink
              to="/register"
              className={({ isActive }) => `auth-mode-tab ${isActive ? 'active' : ''}`}
            >
              Create Account
            </NavLink>
          </nav>

          <div className="auth-header">
            <h1 className="auth-title">{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
          </div>

          {children}

          <div className="auth-security-note">
            <Lock size={12} />
            <span>Protected by rotating HttpOnly refresh sessions</span>
          </div>
        </section>
      </div>
    </div>
  );
};
