export const validateEmail = (email) => {
  if (!email || !email.trim()) return 'Email address is required.';
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return 'Please enter a valid email address.';
  return '';
};

export const validateUsername = (username) => {
  const val = (username || '').trim();
  if (!val) return 'Username is required.';
  if (val.length < 3) return 'Username must be at least 3 characters.';
  if (val.length > 30) return 'Username cannot exceed 30 characters.';
  if (!/^[a-zA-Z0-9_]+$/.test(val)) {
    return 'Username can only contain letters, numbers, and underscores.';
  }
  return '';
};

export const validateName = (name) => {
  const val = (name || '').trim();
  if (!val) return 'Full name is required.';
  if (val.length < 2) return 'Full name must be at least 2 characters.';
  if (val.length > 60) return 'Full name cannot exceed 60 characters.';
  return '';
};

export const evaluatePasswordStrength = (password = '') => {
  if (!password) {
    return { score: 0, label: '', color: 'var(--border-color)' };
  }

  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;

  const levels = {
    1: { label: 'Weak', color: 'var(--danger)' },
    2: { label: 'Fair', color: 'var(--warning)' },
    3: { label: 'Good', color: 'var(--accent)' },
    4: { label: 'Strong', color: 'var(--success)' },
  };

  const level = levels[score] || levels[1];
  return { score, ...level };
};
