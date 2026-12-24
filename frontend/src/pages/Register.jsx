import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AtSign, Eye, EyeOff, Loader2, Lock, Mail, User, UserPlus } from 'lucide-react';
import { AuthLayout } from '../components/auth/AuthLayout.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../services/api.js';
import {
  evaluatePasswordStrength,
  validateEmail,
  validateName,
  validateUsername,
} from '../utils/validators.js';
import './Auth.css';

export const Register = () => {
  const navigate = useNavigate();
  const { register } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const strength = evaluatePasswordStrength(form.password);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');

    const errors = {};
    const nameErr = validateName(form.name);
    if (nameErr) errors.name = nameErr;

    const userErr = validateUsername(form.username);
    if (userErr) errors.username = userErr;

    const emailErr = validateEmail(form.email);
    if (emailErr) errors.email = emailErr;

    if (!form.password || form.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (form.confirmPassword !== form.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSubmitting(true);
    try {
      const created = await register({
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      showToast({
        type: 'success',
        title: 'Account created',
        message: `Welcome to PulseChat, ${created.name}!`,
      });
      navigate('/chats', { replace: true });
    } catch (err) {
      const apiErrors = err?.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        const mapped = {};
        for (const item of apiErrors) {
          if (item.field) mapped[item.field] = item.message;
        }
        setFieldErrors((prev) => ({ ...prev, ...mapped }));
      }
      setServerError(extractApiErrorMessage(err, 'Registration failed. Please review your details.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      mode="register"
      title="Create your account"
      subtitle="Join PulseChat to discover people, create rooms, and message live."
      showcaseHeading="Get started in seconds."
      showcaseSubtext="Create your profile and collaborate across direct chats and group rooms."
    >
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <div className="auth-alert" role="alert">
            {serverError}
          </div>
        )}

        <div className="auth-form-row">
          <div className="form-group">
            <label htmlFor="reg-name" className="form-label">
              Full name
            </label>
            <div className="input-icon-wrap">
              <User size={16} className="input-left-icon" aria-hidden="true" />
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                className={`input-field ${fieldErrors.name ? 'input-error' : ''}`}
                placeholder="Alex Morgan"
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
              />
            </div>
            {fieldErrors.name && <span className="field-error-text">{fieldErrors.name}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="reg-username" className="form-label">
              Username
            </label>
            <div className="input-icon-wrap">
              <AtSign size={16} className="input-left-icon" aria-hidden="true" />
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                className={`input-field ${fieldErrors.username ? 'input-error' : ''}`}
                placeholder="alex_morgan"
                value={form.username}
                onChange={(e) => updateField('username', e.target.value.toLowerCase())}
              />
            </div>
            {fieldErrors.username && (
              <span className="field-error-text">{fieldErrors.username}</span>
            )}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="reg-email" className="form-label">
            Email address
          </label>
          <div className="input-icon-wrap">
            <Mail size={16} className="input-left-icon" aria-hidden="true" />
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              className={`input-field ${fieldErrors.email ? 'input-error' : ''}`}
              placeholder="alex@example.com"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
            />
          </div>
          {fieldErrors.email && <span className="field-error-text">{fieldErrors.email}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="reg-password" className="form-label">
            Password
          </label>
          <div className="password-wrapper input-icon-wrap">
            <Lock size={16} className="input-left-icon" aria-hidden="true" />
            <input
              id="reg-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className={`input-field ${fieldErrors.password ? 'input-error' : ''}`}
              placeholder="Minimum 8 characters"
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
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
          {form.password && (
            <div className="strength-meter">
              <div className="strength-bars">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className="strength-bar"
                    style={{
                      backgroundColor:
                        step <= strength.score ? strength.color : 'var(--border-color)',
                    }}
                  />
                ))}
              </div>
              <span style={{ fontSize: '0.76rem', color: strength.color, fontWeight: 600 }}>
                Password strength: {strength.label}
              </span>
            </div>
          )}
          {fieldErrors.password && (
            <span className="field-error-text">{fieldErrors.password}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="reg-confirm" className="form-label">
            Confirm password
          </label>
          <div className="password-wrapper input-icon-wrap">
            <Lock size={16} className="input-left-icon" aria-hidden="true" />
            <input
              id="reg-confirm"
              type={showConfirm ? 'text' : 'password'}
              autoComplete="new-password"
              className={`input-field ${fieldErrors.confirmPassword ? 'input-error' : ''}`}
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            >
              {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <span className="field-error-text">{fieldErrors.confirmPassword}</span>
          )}
        </div>

        <button type="submit" className="btn btn-primary auth-submit-btn" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 size={18} className="spin" /> : <UserPlus size={18} />}
          {isSubmitting ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      <div className="auth-footer">
        Already have an account?{' '}
        <Link to="/login" className="auth-link">
          Sign in
        </Link>
      </div>
    </AuthLayout>
  );
};

export default Register;
