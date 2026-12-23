export const ListSkeleton = ({ rows = 5 }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-color)',
            background: 'var(--bg-surface)',
          }}
        >
          <div className="skeleton" style={{ width: 42, height: 42, borderRadius: '9999px', flexShrink: 0 }} />
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="skeleton" style={{ width: '42%', height: 14 }} />
            <div className="skeleton" style={{ width: '74%', height: 12 }} />
          </div>
          <div className="skeleton" style={{ width: 42, height: 12 }} />
        </div>
      ))}
    </div>
  );
};

export const StatCardsSkeleton = () => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
      gap: 14,
    }}
  >
    {[1, 2, 3, 4].map((n) => (
      <div key={n} className="card" style={{ padding: 18 }}>
        <div className="skeleton" style={{ width: 90, height: 12, marginBottom: 12 }} />
        <div className="skeleton" style={{ width: 54, height: 26 }} />
      </div>
    ))}
  </div>
);
