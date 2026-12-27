function buildWavePath(
  width: number,
  midY: number,
  amplitude: number,
  cycles: number,
  phase = 0,
  startX = 12,
  steps = 80,
): string {
  const usableWidth = width - startX * 2;
  const segments: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const x = startX + ratio * usableWidth;
    const y = midY - amplitude * Math.sin(ratio * cycles * Math.PI * 2 + phase);
    segments.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return segments.join(' ');
}

function buildCompositeHarmonicPath(width: number, midY: number, startX = 12, steps = 96): string {
  const usableWidth = width - startX * 2;
  const segments: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const angle = ratio * 2 * Math.PI * 2;
    const value = Math.sin(angle) + 0.38 * Math.sin(3 * angle);
    const x = startX + ratio * usableWidth;
    const y = midY - value * 24;
    segments.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  return segments.join(' ');
}

const PREVIEW_W = 220;
const PREVIEW_H = 112;
const PREVIEW_MID = 56;

const GENERATOR_PATH = buildWavePath(PREVIEW_W, PREVIEW_MID, 32, 2.2, 0);

const OPERATIONS_PRIMARY = buildWavePath(PREVIEW_W, PREVIEW_MID, 30, 2, 0);
const OPERATIONS_SECONDARY = buildWavePath(PREVIEW_W, PREVIEW_MID, 20, 2, 1.35);

const SAMPLING_ENVELOPE = buildWavePath(PREVIEW_W, PREVIEW_MID, 30, 2, 0);
const SAMPLING_STEMS = Array.from({ length: 15 }, (_, index) => {
  const ratio = index / 14;
  const x = 14 + ratio * (PREVIEW_W - 28);
  const y = PREVIEW_MID - 30 * Math.sin(ratio * 2 * Math.PI * 2);
  return { x, y, index };
});

const FOURIER_FUNDAMENTAL = buildWavePath(PREVIEW_W, PREVIEW_MID + 6, 22, 2, 0);
const FOURIER_COMPOSITE = buildCompositeHarmonicPath(PREVIEW_W, PREVIEW_MID - 4);

interface SignalPreviewSVGProps {
  type: 'generator' | 'operations' | 'sampling' | 'fourier';
}

export function SignalPreviewSVG({ type }: SignalPreviewSVGProps) {
  return (
    <svg
      viewBox={`0 0 ${PREVIEW_W} ${PREVIEW_H}`}
      className="w-full h-full block"
      aria-hidden="true"
    >
      {/* Shared horizontal zero-crossing axis */}
      <line
        x1="10"
        y1={PREVIEW_MID}
        x2={PREVIEW_W - 10}
        y2={PREVIEW_MID}
        stroke="#1E2D40"
        strokeWidth="1"
        strokeDasharray="3 3"
      />

      {type === 'generator' ? (
        <path
          d={GENERATOR_PATH}
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      ) : null}

      {type === 'operations' ? (
        <>
          <path
            d={OPERATIONS_SECONDARY}
            fill="none"
            stroke="#818CF8"
            strokeWidth="1.7"
            strokeDasharray="4 4"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d={OPERATIONS_PRIMARY}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </>
      ) : null}

      {type === 'sampling' ? (
        <>
          <path
            d={SAMPLING_ENVELOPE}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.4"
          />
          {SAMPLING_STEMS.map((stem) => (
            <g key={stem.index}>
              <line
                x1={stem.x}
                y1={PREVIEW_MID}
                x2={stem.x}
                y2={stem.y}
                stroke="#818CF8"
                strokeWidth="1.5"
              />
              <circle cx={stem.x} cy={stem.y} r="2.7" fill="#38BDF8" />
            </g>
          ))}
        </>
      ) : null}

      {type === 'fourier' ? (
        <>
          <path
            d={FOURIER_FUNDAMENTAL}
            fill="none"
            stroke="#818CF8"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d={FOURIER_COMPOSITE}
            fill="none"
            stroke="#38BDF8"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </>
      ) : null}
    </svg>
  );
}
