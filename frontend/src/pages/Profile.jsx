import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, LogOut, Moon, Save, ShieldAlert, Sun } from 'lucide-react';
import { AppLayout } from '../components/layout/AppLayout.jsx';
import { Avatar } from '../components/common/Avatar.jsx';
import { ConfirmDialog } from '../components/common/ConfirmDialog.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../context/ThemeContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { extractApiErrorMessage } from '../services/api.js';

export const Profile = () => {
  const navigate = useNavigate();
  const { user, updateProfile, logout, logoutAll } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [isLoggingOutAll, setIsLoggingOutAll] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      showToast({ type: 'error', message: 'Name must be at least 2 characters.' });
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        avatar: avatar.trim(),
      });
      showToast({ type: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      showToast({
        type: 'error',
        message: extractApiErrorMessage(err, 'Failed to update profile.'),
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogoutAll = async () => {
    setIsLoggingOutAll(true);
    try {
      await logoutAll();
      showToast({ type: 'info', message: 'Signed out from all sessions.' });
      navigate('/login', { replace: true });
    } finally {
      setIsLoggingOutAll(false);
      setConfirmLogoutAll(false);
    }
  };

  return (
    <AppLayout>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 22 }}>
            <Avatar name={name || user?.name} src={avatar} size={64} showStatus isOnline />
            <div>
              <h2 style={{ margin: '0 0 2px', fontSize: '1.15rem', fontWeight: 700 }}>
                {user?.name}
              </h2>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                @{user?.username} · {user?.email}
              </div>
            </div>
          </div>

          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <div className="form-group">
              <label htmlFor="prof-name" className="form-label">
                Full name
              </label>
              <input
                id="prof-name"
                type="text"
                className="input-field"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={60}
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-bio" className="form-label">
                Bio / Status message
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                className="textarea-field"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={160}
              />
            </div>

            <div className="form-group">
              <label htmlFor="prof-avatar" className="form-label">
                Avatar Image URL (optional)
              </label>
              <input
                id="prof-avatar"
                type="url"
                className="input-field"
                placeholder="https://example.com/avatar.png"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
              Save Changes
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card" style={{ padding: 22 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700 }}>Appearance</h3>
            <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Switch between clean light mode and dark slate theme.
            </p>
            <button type="button" className="btn btn-secondary" onClick={toggleTheme}>
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
              {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>

          <div className="card" style={{ padding: 22 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700 }}>
              Session &amp; Security
            </h3>
            <p style={{ margin: '0 0 16px', color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.5 }}>
              Access tokens are stored strictly in memory and refresh sessions rotate automatically
              using HttpOnly cookies.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmLogoutAll(true)}
              >
                <ShieldAlert size={16} />
                Sign out all devices
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={async () => {
                  await logout();
                  navigate('/login', { replace: true });
                }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmLogoutAll}
        title="Sign Out All Devices"
        message="This will revoke every active refresh session across all browsers and devices. You will need to log in again."
        confirmLabel="Sign Out Everywhere"
        variant="danger"
        isLoading={isLoggingOutAll}
        onConfirm={handleLogoutAll}
        onCancel={() => setConfirmLogoutAll(false)}
      />
    </AppLayout>
  );
};

export default Profile;
