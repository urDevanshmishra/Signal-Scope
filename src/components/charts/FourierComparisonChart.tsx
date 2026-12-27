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
import type { FourierComparisonChartData } from '../../utils/fourierChartData';
import { ChartErrorBoundary } from '../ui/ChartErrorBoundary';

ChartJS.register(LineController, LineElement, PointElement, LinearScale, Tooltip, Legend);

export interface FourierComparisonChartProps {
  comparisonData: FourierComparisonChartData;
  originalLabel: string;
  approximationLabel: string;
  selectedHarmonicLabel?: string;
  ariaLabel?: string;
  isCompact?: boolean;
}

export function FourierComparisonChart({
  comparisonData,
  originalLabel,
  approximationLabel,
  selectedHarmonicLabel,
  ariaLabel = 'Comparison of original periodic waveform and Fourier Series approximation',
  isCompact = false,
}: FourierComparisonChartProps) {
  const chartData = useMemo<ChartData<'line', ChartXYPoint[]>>(() => {
    const datasets: ChartData<'line', ChartXYPoint[]>['datasets'] = [
      {
        label: originalLabel,
        data: comparisonData.originalPoints,
        borderColor: 'rgba(56, 189, 248, 0.92)',
        backgroundColor: 'rgba(56, 189, 248, 0.92)',
        borderWidth: 2,
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        pointHoverBackgroundColor: '#38BDF8',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 8,
        order: 2,
      },
      {
        label: approximationLabel,
        data: comparisonData.approximationPoints,
        borderColor: '#A78BFA',
        backgroundColor: '#A78BFA',
        borderWidth: 2.15,
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 4,
        pointHoverBackgroundColor: '#C4B5FD',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 10,
        order: 1,
      },
    ];

    if (
      comparisonData.selectedHarmonicPoints &&
      comparisonData.selectedHarmonicPoints.length >= 2 &&
      selectedHarmonicLabel
    ) {
      datasets.push({
        label: selectedHarmonicLabel,
        data: comparisonData.selectedHarmonicPoints,
        borderColor: '#F59E0B',
        backgroundColor: '#F59E0B',
        borderWidth: 1.75,
        borderDash: [6, 4],
        tension: 0,
        fill: false,
        pointRadius: 0,
        pointHoverRadius: 3.5,
        pointHoverBackgroundColor: '#FCD34D',
        pointHoverBorderColor: '#090F1C',
        pointHoverBorderWidth: 1.5,
        pointHitRadius: 8,
        order: 3,
      });
    }

    return { datasets };
  }, [
    comparisonData.originalPoints,
    comparisonData.approximationPoints,
    comparisonData.selectedHarmonicPoints,
    originalLabel,
    approximationLabel,
    selectedHarmonicLabel,
  ]);

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      // Explicitly false because original (with discontinuity pairs) and smooth Fourier points differ.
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
        legend: {
          display: true,
          position: 'top',
          align: isCompact ? 'start' : 'end',
          labels: {
            color: '#CBD5E1',
            boxWidth: isCompact ? 10 : 14,
            boxHeight: isCompact ? 8 : 10,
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
              const xVal = items[0]?.parsed?.x;
              if (typeof xVal !== 'number' || !Number.isFinite(xVal)) {
                return '';
              }
              return `Time: ${formatTimeValue(xVal)}`;
            },
            label: (item) => {
              const yVal = item.parsed?.y;
              if (typeof yVal !== 'number' || !Number.isFinite(yVal)) {
                return '';
              }
              const prefix = item.dataset.label ?? 'x(t)';
              return `${prefix}: ${formatAmplitudeValue(yVal)}`;
            },
          },
        },
      },
    };
  }, [
    comparisonData.isNormalizedSafe,
    comparisonData.xMin,
    comparisonData.xMax,
    comparisonData.yMin,
    comparisonData.yMax,
    isCompact,
  ]);

  return (
    <ChartErrorBoundary title="Unable to initialize the Fourier comparison chart.">
      <div className="lab-chart-canvas-wrap">
        <Line data={chartData} options={chartOptions} role="img" aria-label={ariaLabel} />
      </div>
    </ChartErrorBoundary>
  );
}
