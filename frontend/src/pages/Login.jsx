import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';
import { getPostAuthRedirectPath } from '../components/common/ProtectedRoute.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../services/api.js';
import './Auth.css';

export const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = getPostAuthRedirectPath(location);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Please enter your email address or username.';
    }
    if (!password) {
      errors.password = 'Please enter your password.';
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await login({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      showToast({
        type: 'success',
        title: `Welcome back, ${user.name}`,
        message: 'You are now connected in real time.',
      });
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(extractApiErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="login"
      title="Welcome back"
      subtitle="Sign in with your email or username to access your chats and rooms."
      showcaseHeading="Real-time messaging built for teams."
      showcaseSubtext="Instant direct chats, invite-code rooms, and live online presence."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <div className="auth-alert" role="alert">
            {serverError}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="login-identifier" className="form-label">
            Email or username
          </label>
          <div className="input-icon-wrap">
            <Mail size={16} className="input-left-icon" aria-hidden="true" />
            <input
              id="login-identifier"
              type="text"
              autoComplete="username"
              className={`input-field ${fieldErrors.identifier ? 'input-error' : ''}`}
              placeholder="name@company.com or username"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldErrors.identifier) setFieldErrors((p) => ({ ...p, identifier: '' }));
              }}
            />
          </div>
          {fieldErrors.identifier && (
            <span className="field-error-text">{fieldErrors.identifier}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="login-password" className="form-label">
            Password
          </label>
          <div className="password-wrapper input-icon-wrap">
            <Lock size={16} className="input-left-icon" aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className={`input-field ${fieldErrors.password ? 'input-error' : ''}`}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
              }}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {fieldErrors.password && (
            <span className="field-error-text">{fieldErrors.password}</span>
          )}
        </div>

        <div className="auth-checkbox-row">
          <label className="auth-checkbox">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
            />
            <span>Keep me signed in on this device</span>
          </label>
        </div>

        <button type="submit" className="btn btn-primary auth-submit-btn" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 size={18} className="spin" /> : <LogIn size={18} />}
          {isSubmitting ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="auth-footer">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="auth-link">
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
};

export default Login;
