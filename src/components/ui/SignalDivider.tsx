export type SignalDividerDelayIndex = 0 | 1 | 2 | 3 | 4;

interface SignalDividerProps {
  /** Staggers the flowing highlight phase across consecutive section dividers. */
  delayIndex?: SignalDividerDelayIndex;
}

const VIEWBOX_WIDTH = 1440;
const VIEWBOX_HEIGHT = 36;
const CENTER_Y = VIEWBOX_HEIGHT / 2;
const AMPLITUDE = 10;
const CYCLES = 6;

// High-accuracy quarter-wave cubic Bezier fit for sin(theta) on [0, pi/2]
// (max normalized error ~0.0002, matching slope pi/2 at zero crossings).
const BEZIER_X1_RATIO = 0.33104;
const BEZIER_Y1_RATIO = 0.52;
const BEZIER_X2_RATIO = 0.64;

function buildSineWavePath(): string {
  const cycleWidth = VIEWBOX_WIDTH / CYCLES;
  const q = cycleWidth / 4;
  const x1 = q * BEZIER_X1_RATIO;
  const y1 = AMPLITUDE * BEZIER_Y1_RATIO;
  const x2 = q * BEZIER_X2_RATIO;

  const fmt = (n: number) => Number(n.toFixed(2));
  const segments: string[] = [`M 0 ${CENTER_Y}`];

  for (let i = 0; i < CYCLES; i += 1) {
    const x0 = i * cycleWidth;

    segments.push(
      `C ${fmt(x0 + x1)} ${fmt(CENTER_Y - y1)} ${fmt(x0 + x2)} ${fmt(CENTER_Y - AMPLITUDE)} ${fmt(x0 + q)} ${fmt(CENTER_Y - AMPLITUDE)}`,
      `C ${fmt(x0 + 2 * q - x2)} ${fmt(CENTER_Y - AMPLITUDE)} ${fmt(x0 + 2 * q - x1)} ${fmt(CENTER_Y - y1)} ${fmt(x0 + 2 * q)} ${CENTER_Y}`,
      `C ${fmt(x0 + 2 * q + x1)} ${fmt(CENTER_Y + y1)} ${fmt(x0 + 2 * q + x2)} ${fmt(CENTER_Y + AMPLITUDE)} ${fmt(x0 + 3 * q)} ${fmt(CENTER_Y + AMPLITUDE)}`,
      `C ${fmt(x0 + 4 * q - x2)} ${fmt(CENTER_Y + AMPLITUDE)} ${fmt(x0 + 4 * q - x1)} ${fmt(CENTER_Y + y1)} ${fmt(x0 + 4 * q)} ${CENTER_Y}`,
    );
  }

  return segments.join(' ');
}

const SINE_WAVE_PATH = buildSineWavePath();

const DELAY_CLASS_MAP: Record<SignalDividerDelayIndex, string> = {
  0: 'signal-divider-pulse--d0',
  1: 'signal-divider-pulse--d1',
  2: 'signal-divider-pulse--d2',
  3: 'signal-divider-pulse--d3',
  4: 'signal-divider-pulse--d4',
};

export function SignalDivider({ delayIndex = 0 }: SignalDividerProps) {
  return (
    <div className="signal-divider" aria-hidden="true">
      <svg
        className="signal-divider-svg"
        viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <line
          className="signal-divider-baseline"
          x1={0}
          y1={CENTER_Y}
          x2={VIEWBOX_WIDTH}
          y2={CENTER_Y}
          vectorEffect="non-scaling-stroke"
        />
        <path
          className="signal-divider-wave"
          d={SINE_WAVE_PATH}
          vectorEffect="non-scaling-stroke"
        />
        <path
          className={`signal-divider-pulse ${DELAY_CLASS_MAP[delayIndex]}`}
          d={SINE_WAVE_PATH}
          pathLength={100}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}
