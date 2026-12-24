import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { Logo } from './Logo.jsx';

export const getPostAuthRedirectPath = (location) => {
  const rawFrom = location?.state?.from?.pathname;
  return rawFrom && (rawFrom.startsWith('/chats/') || rawFrom.startsWith('/rooms/'))
    ? rawFrom
    : '/chats';
};

export const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          background: 'var(--bg-app)',
        }}
      >
        <Logo size={42} />
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Restoring your secure session...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export const PublicRoute = ({ children }) => {
  const { isAuthenticated, isInitializing } = useAuth();
  const location = useLocation();

  if (isInitializing) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg-app)',
        }}
      >
        <Logo size={42} />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={getPostAuthRedirectPath(location)} replace />;
  }

  return children;
};
