import { useState } from 'react';
import { getInitials } from '../../utils/formatDate.js';

const AVATAR_TONES = [
  { bg: '#E8F2FF', fg: '#0878F9' },
  { bg: '#E6F7F1', fg: '#0D9488' },
  { bg: '#EEF2FF', fg: '#4F46E5' },
  { bg: '#FFF4E5', fg: '#D97706' },
  { bg: '#F3E8FF', fg: '#7C3AED' },
];

const pickTone = (name = '') => {
  const safeName = String(name || '');
  let hash = 0;
  for (let i = 0; i < safeName.length; i += 1) {
    hash = (hash * 31 + safeName.charCodeAt(i)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
};

export const Avatar = ({
  name = '',
  src = '',
  size = 40,
  isOnline = false,
  showStatus = false,
  isRoom = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const tone = pickTone(name);
  const dotSize = Math.max(9, Math.round(size * 0.26));

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: isRoom ? '12px' : '9999px',
        backgroundColor: tone.bg,
        color: tone.fg,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: Math.max(12, Math.round(size * 0.36)),
        userSelect: 'none',
        overflow: 'visible',
        border: '1px solid var(--border-color)',
      }}
    >
      {src && !imgFailed ? (
        <img
          src={src}
          alt={name || 'Avatar'}
          onError={() => setImgFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            borderRadius: isRoom ? '11px' : '9999px',
          }}
        />
      ) : (
        <span>{getInitials(name)}</span>
      )}

      {showStatus && (
        <span
          title={isOnline ? 'Online' : 'Offline'}
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: dotSize,
            height: dotSize,
            borderRadius: '9999px',
            backgroundColor: isOnline ? 'var(--success)' : '#94a3b8',
            border: '2px solid var(--bg-surface)',
          }}
        />
      )}
    </div>
  );
};
