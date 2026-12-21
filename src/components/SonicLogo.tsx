interface SonicLogoProps {
  size?: 'sm' | 'md';
  showWordmark?: boolean;
}

export function SonicLogo({ size = 'md', showWordmark = true }: SonicLogoProps) {
  const iconSize = size === 'sm' ? 24 : 28;
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="sonicMarkGrad" x1="2" y1="4" x2="30" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--accent-primary)" />
            <stop offset="100%" stopColor="var(--accent-secondary)" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="28" height="28" rx="8" fill="url(#sonicMarkGrad)" fillOpacity="0.16" />
        <rect x="2.5" y="2.5" width="27" height="27" rx="7.5" stroke="url(#sonicMarkGrad)" strokeOpacity="0.55" />
        <rect x="7" y="13" width="2.4" height="6" rx="1.2" fill="url(#sonicMarkGrad)" />
        <rect x="11.2" y="9" width="2.4" height="14" rx="1.2" fill="url(#sonicMarkGrad)" />
        <rect x="15.4" y="6.5" width="2.4" height="19" rx="1.2" fill="url(#sonicMarkGrad)" />
        <rect x="19.6" y="10.5" width="2.4" height="11" rx="1.2" fill="url(#sonicMarkGrad)" />
        <rect x="23.8" y="13.5" width="2.4" height="5" rx="1.2" fill="url(#sonicMarkGrad)" />
      </svg>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight text-[var(--text-primary)] ${
            size === 'sm' ? 'text-base' : 'text-[17px]'
          }`}
        >
          SONIC <span className="sonic-gradient-text">AI</span>
        </span>
      )}
    </span>
  );
}
