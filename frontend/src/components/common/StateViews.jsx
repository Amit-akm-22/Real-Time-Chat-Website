import { AlertTriangle, RefreshCw } from 'lucide-react';

export const EmptyState = ({ icon: Icon, title, description, actionLabel, onAction }) => (
  <div
    style={{
      textAlign: 'center',
      padding: '40px 20px',
      borderRadius: 'var(--radius-lg)',
      border: '1px dashed var(--border-strong)',
      background: 'var(--bg-subtle)',
    }}
  >
    {Icon && (
      <div
        style={{
          width: 48,
          height: 48,
          margin: '0 auto 12px',
          borderRadius: '14px',
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={22} />
      </div>
    )}
    <h4 style={{ margin: '0 0 6px', fontSize: '1rem', fontWeight: 600 }}>{title}</h4>
    {description && (
      <p
        style={{
          margin: '0 auto',
          maxWidth: 360,
          color: 'var(--text-secondary)',
          fontSize: '0.88rem',
          lineHeight: 1.5,
        }}
      >
        {description}
      </p>
    )}
    {actionLabel && onAction && (
      <button type="button" className="btn btn-primary btn-sm" onClick={onAction} style={{ marginTop: 16 }}>
        {actionLabel}
      </button>
    )}
  </div>
);

export const ErrorState = ({ message = 'Unable to load data.', onRetry }) => (
  <div
    style={{
      textAlign: 'center',
      padding: '32px 20px',
      borderRadius: 'var(--radius-lg)',
      border: '1px solid var(--border-color)',
      background: 'var(--bg-surface)',
    }}
  >
    <div
      style={{
        width: 44,
        height: 44,
        margin: '0 auto 12px',
        borderRadius: '12px',
        background: 'var(--danger-soft)',
        color: 'var(--danger)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AlertTriangle size={20} />
    </div>
    <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{message}</p>
    {onRetry && (
      <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
        <RefreshCw size={15} />
        Try again
      </button>
    )}
  </div>
);
