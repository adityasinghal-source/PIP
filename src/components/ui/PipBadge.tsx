/** Pip's face as a flat badge — used in the logo, loading screen and favicon-style spots. */
export function PipBadge({ size = 64, happy = false }: { size?: number; happy?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="pip-shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset="1" stopColor="#e9e0cf" />
        </linearGradient>
      </defs>
      <line x1="38" y1="12" x2="41" y2="3" stroke="#3a4356" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="41.5" cy="3.5" r="3.5" fill="#ffb36b" />
      <rect x="3" y="27" width="6" height="12" rx="3" fill="#ff8a3d" />
      <rect x="55" y="27" width="6" height="12" rx="3" fill="#ff8a3d" />
      <rect x="6" y="11" width="52" height="44" rx="14" fill="url(#pip-shell)" stroke="#d8cdb8" strokeWidth="1.5" />
      <rect x="12" y="21" width="40" height="23" rx="8" fill="#1b2433" />
      {happy ? (
        <>
          <path d="M19 34 q5 -7 10 0" stroke="#79f2ff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M35 34 q5 -7 10 0" stroke="#79f2ff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <>
          <rect x="21" y="26" width="7" height="12" rx="3.5" fill="#79f2ff" />
          <rect x="36" y="26" width="7" height="12" rx="3.5" fill="#79f2ff" />
        </>
      )}
    </svg>
  );
}
