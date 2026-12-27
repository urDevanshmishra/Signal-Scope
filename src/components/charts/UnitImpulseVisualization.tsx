import type { UnitImpulsePlotData } from '../../logic/nonPeriodicPlotData';

export interface UnitImpulseVisualizationProps {
  impulseData: UnitImpulsePlotData;
  ariaLabel?: string;
}

const VIEW_WIDTH = 680;
const VIEW_HEIGHT = 320;
const MARGIN_LEFT = 54;
const MARGIN_RIGHT = 32;
const AXIS_Y = 170;
const ARROW_LENGTH = 104;

function formatCompact(value: number, maxDecimals = 1): string {
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  return clean.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

function getTickDecimals(span: number): number {
  if (span < 0.2) return 3;
  if (span < 2) return 2;
  return 1;
}

function getLabelAnchorAndX(rawX: number): { x: number; anchor: 'start' | 'middle' | 'end' } {
  const edgeThreshold = 78;
  if (rawX - MARGIN_LEFT < edgeThreshold) {
    return { x: Math.max(MARGIN_LEFT, rawX), anchor: 'start' };
  }
  if (VIEW_WIDTH - MARGIN_RIGHT - rawX < edgeThreshold) {
    return { x: Math.min(VIEW_WIDTH - MARGIN_RIGHT, rawX), anchor: 'end' };
  }
  return { x: rawX, anchor: 'middle' };
}

export function UnitImpulseVisualization({
  impulseData,
  ariaLabel,
}: UnitImpulseVisualizationProps) {
  const { startTime, endTime } = impulseData.timeRange;
  const span = Math.max(1e-9, endTime - startTime);
  const tickDecimals = getTickDecimals(span);
  const plotWidth = VIEW_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

  const mapTimeToX = (t: number): number => MARGIN_LEFT + ((t - startTime) / span) * plotWidth;

  const tickCount = 5;
  const ticks = Array.from({ length: tickCount }, (_, index) => {
    const t = startTime + (index / (tickCount - 1)) * span;
    return { t, x: mapTimeToX(t) };
  });

  const impulse = impulseData.impulse;
  const isPositive = impulse !== null && impulse.area > 0;
  const isNegative = impulse !== null && impulse.area < 0;
  const isZero = impulse !== null && impulse.area === 0;
  const impulseX = impulse ? mapTimeToX(impulse.time) : null;
  const labelPlacement = impulseX !== null ? getLabelAnchorAndX(impulseX) : null;
  const tipY = isPositive ? AXIS_Y - ARROW_LENGTH : isNegative ? AXIS_Y + ARROW_LENGTH : AXIS_Y;

  const startLabel = formatCompact(startTime, tickDecimals);
  const endLabel = formatCompact(endTime, tickDecimals);
  const accessibleSummary =
    ariaLabel ??
    (impulse
      ? `Ideal Dirac impulse with area ${formatCompact(impulse.area, 2)} at t = ${formatCompact(impulse.time, tickDecimals)} seconds`
      : `Ideal Dirac impulse outside visible range ${startLabel} to ${endLabel} seconds`);

  return (
    <div className="lab-impulse-wrap">
      <svg
        className="lab-impulse-svg"
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="img"
        aria-label={accessibleSummary}
        preserveAspectRatio="xMidYMid meet"
      >
        <title>{accessibleSummary}</title>
        <desc>
          Illustrative vertical impulse arrow representing area K at location t0. Arrow height does
          not represent a finite amplitude.
        </desc>

        {/* Subtle scientific grid */}
        {ticks.map((tick) => (
          <line
            key={`grid-v-${tick.t}`}
            x1={tick.x}
            y1={28}
            x2={tick.x}
            y2={VIEW_HEIGHT - 56}
            stroke="rgba(30, 45, 64, 0.75)"
            strokeWidth="1"
          />
        ))}
        <line
          x1={MARGIN_LEFT}
          y1={AXIS_Y - ARROW_LENGTH}
          x2={VIEW_WIDTH - MARGIN_RIGHT}
          y2={AXIS_Y - ARROW_LENGTH}
          stroke="rgba(30, 45, 64, 0.45)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <line
          x1={MARGIN_LEFT}
          y1={AXIS_Y + ARROW_LENGTH}
          x2={VIEW_WIDTH - MARGIN_RIGHT}
          y2={AXIS_Y + ARROW_LENGTH}
          stroke="rgba(30, 45, 64, 0.45)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Horizontal time baseline */}
        <line
          x1={MARGIN_LEFT}
          y1={AXIS_Y}
          x2={VIEW_WIDTH - MARGIN_RIGHT}
          y2={AXIS_Y}
          stroke="#475F7E"
          strokeWidth="1.6"
        />

        {/* X-axis tick labels */}
        {ticks.map((tick) => (
          <g key={`tick-${tick.t}`}>
            <line
              x1={tick.x}
              y1={AXIS_Y}
              x2={tick.x}
              y2={AXIS_Y + 6}
              stroke="#64748B"
              strokeWidth="1"
            />
            <text
              x={tick.x}
              y={VIEW_HEIGHT - 36}
              textAnchor="middle"
              fill="#64748B"
              fontSize="11.5"
              fontFamily="'JetBrains Mono', ui-monospace, monospace"
            >
              {formatCompact(tick.t, tickDecimals)}
            </text>
          </g>
        ))}

        <text
          x={MARGIN_LEFT + plotWidth / 2}
          y={VIEW_HEIGHT - 12}
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="12"
          fontFamily="'Inter', system-ui, sans-serif"
          fontWeight="500"
        >
          Time (s)
        </text>

        <text
          x={18}
          y={AXIS_Y - 6}
          fill="#64748B"
          fontSize="10.5"
          fontFamily="'JetBrains Mono', ui-monospace, monospace"
        >
          0
        </text>

        {/* Illustrative Dirac impulse marker */}
        {impulse !== null && impulseX !== null && labelPlacement !== null ? (
          isZero ? (
            <g>
              <circle
                cx={impulseX}
                cy={AXIS_Y}
                r="6"
                fill="#090F1C"
                stroke="#38BDF8"
                strokeWidth="2.4"
              />
              <text
                x={labelPlacement.x}
                y={AXIS_Y - 22}
                textAnchor={labelPlacement.anchor}
                fill="#E2E8F0"
                fontSize="12.5"
                fontWeight="600"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
              >
                K = 0 (zero strength)
              </text>
              <text
                x={labelPlacement.x}
                y={AXIS_Y + 28}
                textAnchor={labelPlacement.anchor}
                fill="#38BDF8"
                fontSize="11.5"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
              >
                t₀ = {formatCompact(impulse.time, tickDecimals)} s
              </text>
            </g>
          ) : (
            <g>
              {/* Signal line highlight at baseline */}
              <line
                x1={impulseX}
                y1={AXIS_Y}
                x2={impulseX}
                y2={tipY}
                stroke="#38BDF8"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              {/* Arrow head */}
              <path
                d={
                  isPositive
                    ? `M ${impulseX - 7} ${tipY + 11} L ${impulseX} ${tipY} L ${impulseX + 7} ${tipY + 11}`
                    : `M ${impulseX - 7} ${tipY - 11} L ${impulseX} ${tipY} L ${impulseX + 7} ${tipY - 11}`
                }
                fill="none"
                stroke="#22D3EE"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={impulseX} cy={AXIS_Y} r="4.2" fill="#22D3EE" />
              <text
                x={labelPlacement.x}
                y={isPositive ? tipY - 14 : tipY + 24}
                textAnchor={labelPlacement.anchor}
                fill="#F1F5F9"
                fontSize="12.5"
                fontWeight="600"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
              >
                Area K = {formatCompact(impulse.area, 2)}
              </text>
              <text
                x={labelPlacement.x}
                y={isPositive ? AXIS_Y + 26 : AXIS_Y - 16}
                textAnchor={labelPlacement.anchor}
                fill="#38BDF8"
                fontSize="11.5"
                fontFamily="'JetBrains Mono', ui-monospace, monospace"
              >
                t₀ = {formatCompact(impulse.time, tickDecimals)} s
              </text>
            </g>
          )
        ) : (
          <text
            x={MARGIN_LEFT + plotWidth / 2}
            y={AXIS_Y - 24}
            textAnchor="middle"
            fill="#FCD34D"
            fontSize="13"
            fontFamily="'Inter', system-ui, sans-serif"
            fontWeight="500"
          >
            Impulse lies outside the visible [{startLabel}, {endLabel}] s range.
          </text>
        )}
      </svg>

      <p className="lab-impulse-note">
        The ideal Dirac impulse has finite area but is not an ordinary finite-valued function. Arrow
        height is illustrative only.
      </p>
    </div>
  );
}
