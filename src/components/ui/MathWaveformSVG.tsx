function buildMathSinePath(width: number, midY: number, amplitude: number, cycles: number): string {
  const steps = 120;
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const x = ratio * width;
    const y = midY - amplitude * Math.sin(ratio * cycles * Math.PI * 2);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return parts.join(' ');
}

const MATH_WIDTH = 480;
const MATH_HEIGHT = 176;
const MATH_MID_Y = 88;
const MATH_AMP = 56;
const MATH_PATH = buildMathSinePath(MATH_WIDTH, MATH_MID_Y, MATH_AMP, 2.5);

export function MathWaveformSVG() {
  return (
    <svg
      viewBox={`0 0 ${MATH_WIDTH} ${MATH_HEIGHT}`}
      className="w-full h-auto block"
      role="img"
      aria-label="Sinusoidal waveform illustrating amplitude A, frequency f, and phase phi"
    >
      <defs>
        <pattern id="mathGridPattern" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1B2A3E" strokeWidth="0.8" />
        </pattern>
      </defs>

      <rect width={MATH_WIDTH} height={MATH_HEIGHT} fill="url(#mathGridPattern)" />

      <line
        x1="0"
        y1={MATH_MID_Y}
        x2={MATH_WIDTH}
        y2={MATH_MID_Y}
        stroke="#2E445F"
        strokeWidth="1"
        strokeDasharray="4 4"
      />

      <text
        x="12"
        y="24"
        fill="#38BDF8"
        fontSize="12"
        fontWeight="600"
        fontFamily="JetBrains Mono, monospace"
      >
        A
      </text>

      <path
        d={MATH_PATH}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="5"
        opacity="0.14"
        strokeLinecap="round"
      />
      <path
        d={MATH_PATH}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
