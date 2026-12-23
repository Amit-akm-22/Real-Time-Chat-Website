import logoImg from '../../assets/logo.png';

export const Logo = ({ size = 34, showText = true, textClassName = '' }) => {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <img
        src={logoImg}
        alt="PulseChat logo"
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          background: 'transparent',
          display: 'block',
          flexShrink: 0,
        }}
      />
      {showText && (
        <span
          className={textClassName}
          style={{
            fontWeight: 700,
            fontSize: '1.125rem',
            letterSpacing: '-0.02em',
            color: 'var(--text-primary)',
          }}
        >
          PulseChat
        </span>
      )}
    </div>
  );
};
