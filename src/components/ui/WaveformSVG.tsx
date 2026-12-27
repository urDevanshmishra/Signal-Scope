/**
 * Pure helper to build a smooth SVG path for a continuous sinusoidal curve.
 * Called once at module initialization so React does zero math during re-renders.
 */
function buildSinePath(
  width: number,
  centerY: number,
  amplitude: number,
  cycles: number,
  phase = 0,
  startX = 0,
  steps = 120,
): string {
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const x = startX + ratio * width;
    const y = centerY - amplitude * Math.sin(ratio * cycles * Math.PI * 2 + phase);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return parts.join(' ');
}

const HERO_WIDTH = 440;
const HERO_HEIGHT = 240;
const HERO_MID_Y = 122;
const HERO_AMP = 68;
const HERO_CYCLES = 2;

const HERO_SINE_PATH = buildSinePath(HERO_WIDTH, HERO_MID_Y, HERO_AMP, HERO_CYCLES, 0, 0, 140);

// Discrete-time sample stems placed at regular intervals across the two periods
const HERO_SAMPLES = Array.from({ length: 17 }, (_, index) => {
  const ratio = index / 16;
  const x = 16 + ratio * (HERO_WIDTH - 32);
  const y = 204 - 24 * Math.sin(ratio * 4 * Math.PI + 0.35);
  return { x, y, index };
});

export function HeroWaveformSVG() {
  return (
    <svg
      viewBox={`0 0 ${HERO_WIDTH} ${HERO_HEIGHT}`}
      className="w-full h-auto block"
      role="img"
      aria-label="Continuous sine waveform x(t) shown above discrete-time sample stems x[n]"
    >
      <defs>
        <pattern id="heroScopeGrid" width="28" height="28" patternUnits="userSpaceOnUse">
          <path
            d="M 28 0 L 0 0 0 28"
            fill="none"
            stroke="#1B2A3E"
            strokeWidth="0.85"
          />
        </pattern>
        <linearGradient id="heroWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="50%" stopColor="#22D3EE" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>

      {/* Oscilloscope grid backdrop */}
      <rect width={HERO_WIDTH} height={HERO_HEIGHT} fill="url(#heroScopeGrid)" />

      {/* Center horizontal time axis */}
      <line
        x1="0"
        y1={HERO_MID_Y}
        x2={HERO_WIDTH}
        y2={HERO_MID_Y}
        stroke="#2E445F"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      {/* Discrete-time baseline */}
      <line x1="12" y1="204" x2={HERO_WIDTH - 12} y2="204" stroke="#24354B" strokeWidth="1" />

      {/* Period annotation T = 1/f between the two wave peaks */}
      <g stroke="#64748B" strokeWidth="1" opacity="0.85">
        <line x1="55" y1="36" x2="275" y2="36" />
        <line x1="55" y1="31" x2="55" y2="41" />
        <line x1="275" y1="31" x2="275" y2="41" />
      </g>
      <text
        x="165"
        y="28"
        textAnchor="middle"
        fill="#94A3B8"
        fontSize="11"
        fontFamily="JetBrains Mono, monospace"
      >
        T = 1/f
      </text>

      {/* Amplitude annotation bracket on right peak */}
      <g stroke="#64748B" strokeWidth="1" opacity="0.85">
        <line x1="402" y1={HERO_MID_Y - HERO_AMP} x2="402" y2={HERO_MID_Y} />
        <line x1="396" y1={HERO_MID_Y - HERO_AMP} x2="408" y2={HERO_MID_Y - HERO_AMP} />
        <line x1="396" y1={HERO_MID_Y} x2="408" y2={HERO_MID_Y} />
      </g>
      <text
        x="418"
        y={HERO_MID_Y - HERO_AMP / 2 + 4}
        fill="#94A3B8"
        fontSize="11"
        fontFamily="JetBrains Mono, monospace"
      >
        A
      </text>

      {/* Subtle soft halo behind continuous waveform */}
      <path
        d={HERO_SINE_PATH}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.14"
      />

      {/* Main continuous-time sine waveform */}
      <path
        d={HERO_SINE_PATH}
        fill="none"
        stroke="url(#heroWaveStroke)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Discrete-time sample stems x[n] */}
      <g>
        {HERO_SAMPLES.map((sample) => (
          <g key={sample.index}>
            <line
              x1={sample.x}
              y1="204"
              x2={sample.x}
              y2={sample.y}
              stroke="#818CF8"
              strokeWidth="1.4"
              opacity="0.85"
            />
            <circle cx={sample.x} cy={sample.y} r="3" fill="#818CF8" />
          </g>
        ))}
      </g>

      {/* Labels inside plot */}
      <text
        x="292"
        y="74"
        fill="#38BDF8"
        fontSize="11"
        fontFamily="JetBrains Mono, monospace"
      >
        x(t)
      </text>
      <text
        x="16"
        y="194"
        fill="#94A3B8"
        fontSize="10"
        fontFamily="JetBrains Mono, monospace"
      >
        x[n]
      </text>
    </svg>
  );
}

const CTA_WAVE_PATH = buildSinePath(1200, 155, 92, 3, -0.4, 0, 160);
const CTA_WAVE_SECONDARY = buildSinePath(1200, 155, 62, 3, 0.85, 0, 160);

export function CtaWaveBackgroundSVG() {
  return (
    <svg
      viewBox="0 0 1200 310"
      preserveAspectRatio="none"
      className="cta-wave-bg"
      aria-hidden="true"
    >
      <path d={CTA_WAVE_PATH} fill="none" stroke="#38BDF8" strokeWidth="1.6" opacity="0.55" />
      <path d={CTA_WAVE_SECONDARY} fill="none" stroke="#818CF8" strokeWidth="1.2" opacity="0.3" />
    </svg>
  );
}
