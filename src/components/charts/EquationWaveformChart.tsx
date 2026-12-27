import { useMemo } from 'react';
import {
  Chart as ChartJS,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { EquationPlotData } from '../../logic/equationPlotData';
import { formatAmplitudeValue, formatTimeValue } from '../../utils/chartData';
import { ChartErrorBoundary } from '../ui/ChartErrorBoundary';

ChartJS.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

interface NullableChartPoint {
  x: number;
  y: number | null;
}

export interface EquationWaveformChartProps {
  plotData: EquationPlotData;
  expressionLabel: string;
  ariaLabel?: string;
  isCompact?: boolean;
}

function computeYAxisBounds(plotData: EquationPlotData): { yMin: number; yMax: number } {
  const finiteValues: number[] = [];
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < plotData.points.length; i++) {
    const val = plotData.points[i]?.value;
    if (typeof val === 'number' && Number.isFinite(val)) {
      finiteValues.push(val);
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
    }
  }

  if (finiteValues.length === 0 || !Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return { yMin: -1.2, yMax: 1.2 };
  }

  if (plotData.hasSingularities && finiteValues.length >= 20) {
    finiteValues.sort((a, b) => a - b);
    const lowIdx = Math.floor((finiteValues.length - 1) * 0.05);
    const highIdx = Math.ceil((finiteValues.length - 1) * 0.95);
    const pLow = finiteValues[lowIdx]!;
    const pHigh = finiteValues[highIdx]!;
    const robustSpan = pHigh - pLow;

    if (Number.isFinite(pLow) && Number.isFinite(pHigh)) {
      const robustPadding =
        robustSpan === 0
          ? Math.max(Math.abs(pLow) * 0.2, 0.5)
          : Math.max(robustSpan * 0.28, 0.5);
      const yMin = Math.max(minVal - robustPadding, pLow - robustPadding);
      const yMax = Math.min(maxVal + robustPadding, pHigh + robustPadding);
      if (yMin < yMax && Number.isFinite(yMin) && Number.isFinite(yMax)) {
        return { yMin, yMax };
      }
    }
  }

  const span = maxVal - minVal;
  const padding = span === 0 ? Math.max(Math.abs(maxVal) * 0.2, 0.5) : Math.max(span * 0.14, 0.2);
  return {
    yMin: minVal - padding,
    yMax: maxVal + padding,
  };
}

export function EquationWaveformChart({
  plotData,
  expressionLabel,
  ariaLabel = 'Waveform generated from mathematical equation',
  isCompact = false,
}: EquationWaveformChartProps) {
  const hasValidPoints = plotData.validPointCount > 0;
  const yBounds = useMemo(() => computeYAxisBounds(plotData), [plotData]);

  const chartData = useMemo<ChartData<'line', NullableChartPoint[]>>(
    () => ({
      datasets: [
        {
          label: expressionLabel,
          data: plotData.points.map((pt) => ({ x: pt.time, y: pt.value })),
          borderColor: '#38BDF8',
          backgroundColor: '#38BDF8',
          borderWidth: 2.15,
          tension: 0,
          fill: false,
          // Preserve domain gaps (e.g. log(t), sqrt(t), tan asymptotes, division by zero).
          spanGaps: false,
          pointRadius: plotData.validPointCount === 1 ? 4 : 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#22D3EE',
          pointHoverBorderColor: '#090F1C',
          pointHoverBorderWidth: 2,
          pointHitRadius: 12,
        },
      ],
    }),
    [plotData, expressionLabel],
  );

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      // Explicitly false to stay safe with null gap values.
      normalized: false,
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false,
      },
      layout: {
        padding: isCompact
          ? { top: 6, right: 8, bottom: 2, left: 2 }
          : { top: 10, right: 12, bottom: 4, left: 4 },
      },
      scales: {
        x: {
          type: 'linear',
          min: plotData.timeRange.startTime,
          max: plotData.timeRange.endTime,
          title: {
            display: true,
            text: 'Time (s)',
            color: '#94A3B8',
            font: {
              family: "'Inter', system-ui, sans-serif",
              size: isCompact ? 11 : 12,
              weight: 500,
            },
            padding: { top: isCompact ? 4 : 8 },
          },
          ticks: {
            color: '#64748B',
            autoSkip: true,
            maxRotation: 0,
            maxTicksLimit: isCompact ? 5 : 9,
            font: {
              family: "'JetBrains Mono', ui-monospace, monospace",
              size: isCompact ? 10 : 11,
            },
          },
          grid: {
            color: (context) =>
              context.tick?.value === 0 ? 'rgba(71, 95, 126, 0.85)' : 'rgba(30, 45, 64, 0.75)',
          },
          border: {
            color: '#24354B',
          },
        },
        y: {
          type: 'linear',
          min: yBounds.yMin,
          max: yBounds.yMax,
          title: {
            display: true,
            text: 'Amplitude',
            color: '#94A3B8',
            font: {
              family: "'Inter', system-ui, sans-serif",
              size: isCompact ? 11 : 12,
              weight: 500,
            },
            padding: { bottom: isCompact ? 4 : 6 },
          },
          ticks: {
            color: '#64748B',
            autoSkip: true,
            maxTicksLimit: isCompact ? 5 : 7,
            font: {
              family: "'JetBrains Mono', ui-monospace, monospace",
              size: isCompact ? 10 : 11,
            },
          },
          grid: {
            color: (context) =>
              context.tick?.value === 0 ? 'rgba(100, 116, 139, 0.92)' : 'rgba(30, 45, 64, 0.75)',
            lineWidth: (context) => (context.tick?.value === 0 ? 1.3 : 1),
          },
          border: {
            color: '#24354B',
          },
        },
      },
      plugins: {
        tooltip: {
          enabled: true,
          backgroundColor: '#17263A',
          borderColor: '#2C415C',
          borderWidth: 1,
          titleColor: '#94A3B8',
          bodyColor: '#F1F5F9',
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          titleFont: {
            family: "'JetBrains Mono', ui-monospace, monospace",
            size: 11,
            weight: 500,
          },
          bodyFont: {
            family: "'JetBrains Mono', ui-monospace, monospace",
            size: 12,
            weight: 600,
          },
          callbacks: {
            title: (items) => {
              const xVal = items[0]?.parsed?.x;
              if (typeof xVal !== 'number' || !Number.isFinite(xVal)) {
                return '';
              }
              return `Time: ${formatTimeValue(xVal)}`;
            },
            label: (item) => {
              const raw = item.raw as NullableChartPoint | undefined;
              if (!raw || raw.y === null || !Number.isFinite(raw.y)) {
                return 'Amplitude: undefined';
              }
              return `Amplitude: ${formatAmplitudeValue(raw.y)}`;
            },
          },
        },
      },
    };
  }, [plotData.timeRange.startTime, plotData.timeRange.endTime, yBounds.yMin, yBounds.yMax, isCompact]);

  if (!hasValidPoints) {
    return (
      <div className="lab-chart-state" role="status">
        <p>No finite real values exist in this time range.</p>
        <p className="lab-chart-state-detail">
          Adjust the time window or check domain restrictions (such as log(t) or sqrt(t) for t &lt; 0).
        </p>
      </div>
    );
  }

  return (
    <ChartErrorBoundary title="Unable to initialize the equation waveform chart.">
      <div className="lab-chart-canvas-wrap">
        <Line
          data={chartData as unknown as ChartData<'line'>}
          options={chartOptions}
          role="img"
          aria-label={ariaLabel}
        />
      </div>
    </ChartErrorBoundary>
  );
}
