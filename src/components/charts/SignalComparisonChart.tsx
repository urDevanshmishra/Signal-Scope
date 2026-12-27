import { useMemo } from 'react';
import {
  Chart as ChartJS,
  Legend,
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
  formatAmplitudeValue,
  formatTimeValue,
  type ChartXYPoint,
} from '../../utils/chartData';
import {
  formatComparisonDiscreteTooltipContent,
  type ComparisonChartData,
  type StemChartPoint,
} from '../../utils/discreteChartData';
import { createDiscreteStemPlugin, type StemPluginOptions } from './stemPlugin';
import { ChartErrorBoundary } from '../ui/ChartErrorBoundary';

ChartJS.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Legend);

const comparisonStemPlugin = createDiscreteStemPlugin('signalscopeComparisonStems');

export interface SignalComparisonChartProps {
  comparisonData: ComparisonChartData;
  aliasLabel?: string;
  reconstructedLabel?: string;
  ariaLabel?: string;
  isCompact?: boolean;
}

export function SignalComparisonChart({
  comparisonData,
  aliasLabel = 'Alias reference',
  reconstructedLabel = 'Reconstructed xr(t) (approx.)',
  ariaLabel = 'Comparison of continuous-time waveform and discrete-time samples',
  isCompact = false,
}: SignalComparisonChartProps) {
  const sampleCount = comparisonData.discretePoints.length;
  const markerRadius = sampleCount > 500 ? 1.8 : sampleCount > 120 ? 2.6 : 4;
  const stemWidth = sampleCount > 500 ? 1 : sampleCount > 120 ? 1.3 : 1.75;

  const chartData = useMemo<ChartData<'line', Array<ChartXYPoint | StemChartPoint>>>(() => {
    const datasets: ChartData<'line', Array<ChartXYPoint | StemChartPoint>>['datasets'] = [
      {
        label: 'Continuous xc(t)',
        data: comparisonData.continuousPoints,
        borderColor: 'rgba(56, 189, 248, 0.9)',
        backgroundColor: 'rgba(56, 189, 248, 0.9)',
        borderWidth: 2,
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        pointHoverBackgroundColor: '#38BDF8',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 8,
        order: 3,
      },
      {
        label: 'Discrete x[n] = xc(n/Fₛ)',
        data: comparisonData.discretePoints,
        showLine: false,
        borderColor: '#A78BFA',
        backgroundColor: '#A78BFA',
        pointRadius: markerRadius,
        pointHoverRadius: Math.max(markerRadius + 2, 5.5),
        pointHoverBackgroundColor: '#C4B5FD',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 2,
        pointHitRadius: 10,
        order: 1,
      },
    ];

    if (comparisonData.aliasPoints && comparisonData.aliasPoints.length >= 2) {
      datasets.push({
        label: aliasLabel,
        data: comparisonData.aliasPoints,
        borderColor: '#F59E0B',
        backgroundColor: '#F59E0B',
        borderWidth: 2,
        borderDash: [7, 5],
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        pointHoverBackgroundColor: '#F59E0B',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 8,
        order: 2,
      });
    }

    if (comparisonData.reconstructedPoints && comparisonData.reconstructedPoints.length >= 2) {
      datasets.push({
        label: reconstructedLabel,
        data: comparisonData.reconstructedPoints,
        borderColor: '#34D399',
        backgroundColor: '#34D399',
        borderWidth: 2,
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        pointHoverBackgroundColor: '#34D399',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 8,
        order: 4,
      });
    }

    return { datasets };
  }, [
    comparisonData.continuousPoints,
    comparisonData.discretePoints,
    comparisonData.aliasPoints,
    comparisonData.reconstructedPoints,
    markerRadius,
    aliasLabel,
    reconstructedLabel,
  ]);

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    const stemOptions: StemPluginOptions = {
      datasetIndex: 1,
      color: 'rgba(167, 139, 250, 0.78)',
      lineWidth: stemWidth,
    };

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      // Explicitly disabled in comparison mode because datasets have distinct coordinate sets.
      normalized: comparisonData.isNormalizedSafe,
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false,
      },
      layout: {
        padding: isCompact
          ? { top: 6, right: 8, bottom: 2, left: 2 }
          : { top: 8, right: 12, bottom: 4, left: 4 },
      },
      scales: {
        x: {
          type: 'linear',
          min: comparisonData.xMin,
          max: comparisonData.xMax,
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
            color: 'rgba(30, 45, 64, 0.75)',
          },
          border: {
            color: '#24354B',
          },
        },
        y: {
          type: 'linear',
          min: comparisonData.yMin,
          max: comparisonData.yMax,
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
              context.tick?.value === 0 ? 'rgba(100, 116, 139, 0.95)' : 'rgba(30, 45, 64, 0.75)',
            lineWidth: (context) => (context.tick?.value === 0 ? 1.4 : 1),
          },
          border: {
            color: '#24354B',
          },
        },
      },
      plugins: {
        signalscopeComparisonStems: stemOptions,
        legend: {
          display: true,
          position: 'top',
          align: isCompact ? 'start' : 'end',
          labels: {
            color: '#CBD5E1',
            boxWidth: isCompact ? 10 : 12,
            boxHeight: isCompact ? 9 : 12,
            usePointStyle: true,
            font: {
              family: "'Inter', system-ui, sans-serif",
              size: isCompact ? 10.5 : 11.5,
              weight: 500,
            },
            padding: isCompact ? 8 : 12,
          },
        },
        tooltip: {
          enabled: true,
          backgroundColor: '#17263A',
          borderColor: '#2C415C',
          borderWidth: 1,
          titleColor: '#94A3B8',
          bodyColor: '#F1F5F9',
          padding: 10,
          cornerRadius: 8,
          displayColors: true,
          titleFont: {
            family: "'JetBrains Mono', ui-monospace, monospace",
            size: 11,
            weight: 500,
          },
          bodyFont: {
            family: "'JetBrains Mono', ui-monospace, monospace",
            size: 11.5,
            weight: 600,
          },
          callbacks: {
            title: (items) => {
              const first = items[0];
              if (!first) return '';
              const raw = first.raw as StemChartPoint | ChartXYPoint;
              if (first.datasetIndex === 1 && 'sampleIndex' in raw) {
                return formatComparisonDiscreteTooltipContent(raw).title;
              }
              return `Time: ${formatTimeValue(raw.x)}`;
            },
            label: (item) => {
              const raw = item.raw as StemChartPoint | ChartXYPoint;
              if (item.datasetIndex === 1 && 'sampleIndex' in raw) {
                return formatComparisonDiscreteTooltipContent(raw).lines;
              }
              const prefix =
                item.datasetIndex === 0
                  ? 'xc(t)'
                  : item.dataset.label?.startsWith('Reconstructed')
                    ? 'xr(t)'
                    : 'x_alias(t)';
              return `${prefix} = ${formatAmplitudeValue(raw.y)}`;
            },
          },
        },
      },
    } as ChartOptions<'line'>;
  }, [
    comparisonData.isNormalizedSafe,
    comparisonData.xMin,
    comparisonData.xMax,
    comparisonData.yMin,
    comparisonData.yMax,
    stemWidth,
    isCompact,
  ]);

  return (
    <ChartErrorBoundary title="Unable to initialize the signal comparison chart.">
      <div className="lab-chart-canvas-wrap">
        <Line
          data={chartData as unknown as ChartData<'line'>}
          options={chartOptions}
          plugins={[comparisonStemPlugin]}
          role="img"
          aria-label={ariaLabel}
        />
      </div>
    </ChartErrorBoundary>
  );
}
