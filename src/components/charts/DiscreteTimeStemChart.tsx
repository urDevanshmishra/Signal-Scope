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
import {
  formatDiscreteTooltipContent,
  type StemChartData,
  type StemChartPoint,
} from '../../utils/discreteChartData';
import { createDiscreteStemPlugin, type StemPluginOptions } from './stemPlugin';
import { ChartErrorBoundary } from '../ui/ChartErrorBoundary';

ChartJS.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

const stemPlugin = createDiscreteStemPlugin('signalscopeDiscreteStems');

export interface DiscreteTimeStemChartProps {
  stemData: StemChartData;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDetail?: string;
  datasetLabel?: string;
  isCompact?: boolean;
}

export function DiscreteTimeStemChart({
  stemData,
  ariaLabel = 'Discrete-time stem plot',
  emptyTitle = 'No sample indices fall within this time window.',
  emptyDetail = 'Increase the sampling frequency Fₛ or widen the visible time window.',
  datasetLabel = 'x[n]',
  isCompact = false,
}: DiscreteTimeStemChartProps) {
  const sampleCount = stemData.points.length;
  const markerRadius = sampleCount > 500 ? 1.8 : sampleCount > 120 ? 2.6 : 4.2;
  const stemWidth = sampleCount > 500 ? 1 : sampleCount > 120 ? 1.35 : 1.9;

  const chartData = useMemo<ChartData<'line', StemChartPoint[]>>(
    () => ({
      datasets: [
        {
          label: datasetLabel,
          data: stemData.points,
          showLine: false,
          borderColor: '#22D3EE',
          backgroundColor: '#22D3EE',
          pointRadius: markerRadius,
          pointHoverRadius: Math.max(markerRadius + 2, 5.5),
          pointHoverBackgroundColor: '#67E8F9',
          pointHoverBorderColor: '#090F1C',
          pointHoverBorderWidth: 2,
          pointHitRadius: 10,
        },
      ],
    }),
    [stemData.points, datasetLabel, markerRadius],
  );

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    const stemOptions: StemPluginOptions = {
      datasetIndex: 0,
      color: 'rgba(34, 211, 238, 0.72)',
      lineWidth: stemWidth,
    };

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      normalized: stemData.isStrictlyIncreasing,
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
          min: stemData.xMin,
          max: stemData.xMax,
          title: {
            display: true,
            text: 'Sample Index (n)',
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
            maxTicksLimit: isCompact ? 6 : 11,
            precision: 0,
            callback: (value) => {
              const num = typeof value === 'number' ? value : Number(value);
              return Number.isInteger(num) ? String(num) : '';
            },
            font: {
              family: "'JetBrains Mono', ui-monospace, monospace",
              size: isCompact ? 10 : 11,
            },
          },
          grid: {
            color: 'rgba(30, 45, 64, 0.65)',
          },
          border: {
            color: '#24354B',
          },
        },
        y: {
          type: 'linear',
          min: stemData.yMin,
          max: stemData.yMax,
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
              context.tick?.value === 0 ? 'rgba(100, 116, 139, 0.95)' : 'rgba(30, 45, 64, 0.72)',
            lineWidth: (context) => (context.tick?.value === 0 ? 1.4 : 1),
          },
          border: {
            color: '#24354B',
          },
        },
      },
      plugins: {
        // Custom Canvas stem plugin options
        signalscopeDiscreteStems: stemOptions,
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
              const raw = items[0]?.raw as StemChartPoint | undefined;
              return raw ? formatDiscreteTooltipContent(raw).title : '';
            },
            label: (item) => {
              const raw = item.raw as StemChartPoint | undefined;
              return raw ? formatDiscreteTooltipContent(raw).lines : [];
            },
          },
        },
      },
    } as ChartOptions<'line'>;
  }, [
    stemData.isStrictlyIncreasing,
    stemData.xMin,
    stemData.xMax,
    stemData.yMin,
    stemData.yMax,
    stemWidth,
    isCompact,
  ]);

  if (stemData.isEmpty) {
    return (
      <div className="lab-chart-state" role="status" aria-live="polite">
        <p>{emptyTitle}</p>
        <p className="lab-chart-state-detail">{emptyDetail}</p>
      </div>
    );
  }

  return (
    <ChartErrorBoundary title="Unable to initialize the discrete-time stem chart.">
      <div className="lab-chart-canvas-wrap">
        <Line
          data={chartData as unknown as ChartData<'line'>}
          options={chartOptions}
          plugins={[stemPlugin]}
          role="img"
          aria-label={ariaLabel}
        />
      </div>
    </ChartErrorBoundary>
  );
}
