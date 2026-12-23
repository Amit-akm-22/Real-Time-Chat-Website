import { Link } from 'react-router-dom';
import { Home } from 'lucide-react';
import { Logo } from '../components/common/Logo.jsx';

export const NotFound = () => (
  <div
    style={{
      minHeight: '100dvh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      background: 'var(--bg-app)',
    }}
  >
    <div className="card" style={{ padding: 36, textAlign: 'center', maxWidth: 420, width: '100%' }}>
      <Logo size={38} />
      <h1 style={{ margin: '18px 0 8px', fontSize: '2.2rem', fontWeight: 700, color: 'var(--accent)' }}>
        404
      </h1>
      <h2 style={{ margin: '0 0 8px', fontSize: '1.15rem' }}>Page not found</h2>
      <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        The page you requested does not exist or has moved.
      </p>
      <Link to="/dashboard" className="btn btn-primary">
        <Home size={16} />
        Back to Dashboard
      </Link>
    </div>
  </div>
);

export default NotFound;
