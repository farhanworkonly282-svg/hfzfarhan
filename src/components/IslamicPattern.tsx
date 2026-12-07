interface IslamicPatternProps {
  className?: string;
  opacity?: number;
}

export function IslamicPattern({className = '', opacity = 0.06}: IslamicPatternProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
      style={{opacity}}
    >
      <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="mihrab-lattice"
            width="96"
            height="96"
            patternUnits="userSpaceOnUse"
          >
            {/* Subtle Islamic architectural arch & circular lattice */}
            <path
              d="M16 96 V52 C16 32 32 18 48 10 C64 18 80 32 80 52 V96"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="0.75"
            />
            <path
              d="M30 96 V56 C30 42 39 32 48 26 C57 32 66 42 66 56 V96"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="0.65"
            />
            <circle
              cx="48"
              cy="56"
              r="7"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="0.65"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#mihrab-lattice)" />
      </svg>
    </div>
  );
}

export function KhatamMedallion({className = 'w-6 h-6'}: {className?: string}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="24" cy="24" r="18.5" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M15 33V22.5C15 17.2 19.2 13.5 24 10.5C28.8 13.5 33 17.2 33 22.5V33"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 33H35.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M26.5 19.2A5 5 0 1 0 28.6 28.2A3.9 3.9 0 1 1 26.5 19.2Z"
        fill="currentColor"
      />
    </svg>
  );
}
