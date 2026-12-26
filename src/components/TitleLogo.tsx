interface TitleLogoProps {
  beatEnergy: number;
}

export function TitleLogo({ beatEnergy }: TitleLogoProps) {
  // Subtle, comfortable breathing scale (no harsh flashing)
  const scale = 1 + beatEnergy * 0.012;

  return (
    <div
      className="flex flex-col items-center select-none"
      style={{
        transform: `scale(${scale})`,
        transition: 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <svg
        viewBox="0 0 460 132"
        className="w-[min(352px,84vw)] h-auto overflow-visible"
        role="img"
        aria-label="霓虹极速 NEON PULSE"
      >
        <defs>
          <linearGradient id="pixelCyberFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#e0f7ff" />
            <stop offset="46%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#e879f9" />
          </linearGradient>
          <linearGradient id="pixelRailGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0891b2" stopOpacity="0" />
            <stop offset="22%" stopColor="#22d3ee" stopOpacity="0.95" />
            <stop offset="78%" stopColor="#e879f9" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#c026d3" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Stepped pixel-art top & bottom framing rails */}
        <path
          d="M36 16 H424 V20 H432 V24 H424 V20 H36 V24 H28 V20 H36 Z"
          fill="url(#pixelRailGrad)"
        />
        <rect x="64" y="88" width="332" height="3" fill="url(#pixelRailGrad)" />
        <rect x="92" y="118" width="276" height="2" fill="url(#pixelRailGrad)" opacity="0.7" />

        {/* Crisp stepped drop-shadow behind Chinese title for pixel-art depth */}
        <text
          x="234"
          y="74"
          textAnchor="middle"
          fill="#4a044e"
          style={{
            fontFamily: '"DotGothic16", "Noto Sans SC", sans-serif',
            fontWeight: 900,
            fontSize: '54px',
            letterSpacing: '0.16em',
          }}
        >
          霓虹极速
        </text>

        {/* Primary Chinese Pixel Title */}
        <text
          x="230"
          y="70"
          textAnchor="middle"
          fill="url(#pixelCyberFill)"
          style={{
            fontFamily: '"DotGothic16", "Noto Sans SC", sans-serif',
            fontWeight: 900,
            fontSize: '54px',
            letterSpacing: '0.16em',
          }}
        >
          霓虹极速
        </text>

        {/* Pixel Sub-Title */}
        <text
          x="230"
          y="109"
          textAnchor="middle"
          fill="#c4b5fd"
          style={{
            fontFamily: '"Silkscreen", monospace',
            fontWeight: 700,
            fontSize: '16px',
            letterSpacing: '0.42em',
          }}
        >
          NEON PULSE
        </text>
      </svg>
    </div>
  );
}
