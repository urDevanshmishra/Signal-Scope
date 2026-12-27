import { useMemo } from 'react';
import {
  Chart as ChartJS,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type Chart,
  type ChartData,
  type ChartOptions,
  type Plugin,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import type { FourierSeriesData } from '../../logic/fourierSeries';
import { calculateNyquistFrequency } from '../../logic/samplingTheory';
import {
  buildFourierSpectrumEntries,
  formatComponentAmplitude,
  formatComponentPhaseDegrees,
  formatFourierCoefficient,
  formatHarmonicFrequency,
  formatHarmonicOrder,
  getHarmonicNyquistLabel,
  type HarmonicSpectrumNyquistStatus,
} from '../../utils/fourierDisplay';
import { formatFrequencyHz } from '../../utils/samplingAnalysis';
import { ChartErrorBoundary } from '../ui/ChartErrorBoundary';

ChartJS.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

interface SpectrumPoint {
  x: number;
  y: number;
  order: number;
  nyquistStatus: HarmonicSpectrumNyquistStatus;
}

interface SpectrumPluginOptions {
  nyquistFrequencyHz: number;
  selectedOrder: number | null;
}

const STATUS_COLORS: Readonly<Record<HarmonicSpectrumNyquistStatus, string>> = {
  below: '#38BDF8',
  at: '#F59E0B',
  above: '#FB923C',
};

const spectrumPlugin: Plugin<'line'> = {
  id: 'signalscopeFourierSpectrum',
  beforeDatasetsDraw(chart: Chart<'line'>, _args, rawOptions: unknown) {
    const options = rawOptions as SpectrumPluginOptions | undefined;
    const xScale = chart.scales['x'];
    const yScale = chart.scales['y'];
    const chartArea = chart.chartArea;
    if (!xScale || !yScale || !chartArea) {
      return;
    }

    const { ctx } = chart;
    const baselineY = Math.max(chartArea.top, Math.min(chartArea.bottom, yScale.getPixelForValue(0)));
    const dataset = chart.data.datasets[0];
    const dataPoints = (dataset?.data ?? []) as unknown as readonly SpectrumPoint[];

    ctx.save();
    ctx.beginPath();
    ctx.rect(
      chartArea.left,
      chartArea.top,
      chartArea.right - chartArea.left,
      chartArea.bottom - chartArea.top,
    );
    ctx.clip();

    // Draw batched stems per Nyquist status color.
    for (const status of ['below', 'at', 'above'] as const) {
      ctx.beginPath();
      ctx.strokeStyle = STATUS_COLORS[status];
      ctx.lineWidth = 2;
      let hasLine = false;
      for (let i = 0; i < dataPoints.length; i++) {
        const pt = dataPoints[i]!;
        if (pt.nyquistStatus !== status) {
          continue;
        }
        const xPx = xScale.getPixelForValue(pt.x);
        const yPx = yScale.getPixelForValue(pt.y);
        ctx.moveTo(xPx, baselineY);
        ctx.lineTo(xPx, yPx);
        hasLine = true;
      }
      if (hasLine) {
        ctx.stroke();
      }
    }

    // Highlight selected harmonic stem subtly if present.
    if (options?.selectedOrder !== null && options?.selectedOrder !== undefined) {
      const selected = dataPoints.find((pt) => pt.order === options.selectedOrder);
      if (selected) {
        const xPx = xScale.getPixelForValue(selected.x);
        const yPx = yScale.getPixelForValue(selected.y);
        ctx.beginPath();
        ctx.strokeStyle = '#FCD34D';
        ctx.lineWidth = 3.2;
        ctx.moveTo(xPx, baselineY);
        ctx.lineTo(xPx, yPx);
        ctx.stroke();
      }
    }

    // Draw vertical dashed Nyquist reference line fN = Fs / 2.
    if (options && Number.isFinite(options.nyquistFrequencyHz) && options.nyquistFrequencyHz >= 0) {
      const fN = options.nyquistFrequencyHz;
      if (fN >= xScale.min && fN <= xScale.max) {
        const xPx = xScale.getPixelForValue(fN);
        ctx.beginPath();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.moveTo(xPx, chartArea.top);
        ctx.lineTo(xPx, chartArea.bottom);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#F1F5F9';
        ctx.font = "600 10.5px 'JetBrains Mono', ui-monospace, monospace";
        const label = `fN = ${formatFrequencyHz(fN)}`;
        const textWidth = ctx.measureText(label).width;
        const textX =
          xPx + 6 + textWidth > chartArea.right ? Math.max(chartArea.left + 4, xPx - textWidth - 6) : xPx + 6;
        ctx.fillText(label, textX, chartArea.top + 13);
      }
    }

    ctx.restore();
  },
};

export interface FourierCoefficientTableProps {
  seriesData: FourierSeriesData;
  samplingFrequencyHz: number;
  selectedOrder: number | null;
}

export function FourierCoefficientTable({
  seriesData,
  samplingFrequencyHz,
  selectedOrder,
}: FourierCoefficientTableProps) {
  const entries = useMemo(
    () => buildFourierSpectrumEntries(seriesData, samplingFrequencyHz),
    [seriesData, samplingFrequencyHz],
  );

  if (entries.length === 0) {
    return (
      <p className="lab-control-hint">
        No oscillating harmonic components to tabulate (DC component C₀ ={' '}
        {formatFourierCoefficient(seriesData.dcComponent)}).
      </p>
    );
  }

  return (
    <div className="lab-fourier-table-block">
      <h4 className="lab-info-heading">
        Harmonic Coefficient Table ({entries.length} non-zero{' '}
        {entries.length === 1 ? 'component' : 'components'})
      </h4>
      <div className="lab-fourier-table-scroll">
        <table className="lab-fourier-table">
          <thead>
            <tr>
              <th scope="col">Order</th>
              <th scope="col">Frequency</th>
              <th scope="col">aₙ (Cosine)</th>
              <th scope="col">bₙ (Sine)</th>
              <th scope="col">Amplitude (Aₙ)</th>
              <th scope="col">Phase (θₙ)</th>
              <th scope="col">Nyquist Status</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => {
              const isSelected = selectedOrder === entry.term.order;
              return (
                <tr key={entry.term.order} className={isSelected ? 'is-selected' : undefined}>
                  <td className="lab-prop-value-mono">{formatHarmonicOrder(entry.term.order)}</td>
                  <td className="lab-prop-value-mono">
                    {formatHarmonicFrequency(entry.term.frequencyHz)}
                  </td>
                  <td className="lab-prop-value-mono">
                    {formatFourierCoefficient(entry.term.cosineCoefficient)}
                  </td>
                  <td className="lab-prop-value-mono">
                    {formatFourierCoefficient(entry.term.sineCoefficient)}
                  </td>
                  <td className="lab-prop-value-mono">
                    {formatComponentAmplitude(entry.term.amplitude)}
                  </td>
                  <td className="lab-prop-value-mono">
                    {formatComponentPhaseDegrees(entry.term.phaseDegrees)}
                  </td>
                  <td>
                    <span className={`lab-fourier-nyquist-badge is-${entry.nyquistStatus}`}>
                      {getHarmonicNyquistLabel(entry.nyquistStatus)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export interface FourierSpectrumChartProps {
  seriesData: FourierSeriesData;
  samplingFrequencyHz: number;
  selectedOrder: number | null;
  showTable?: boolean;
  isCompact?: boolean;
}

export function FourierSpectrumChart({
  seriesData,
  samplingFrequencyHz,
  selectedOrder,
  showTable = true,
  isCompact = false,
}: FourierSpectrumChartProps) {
  const nyquistFrequencyHz = useMemo(
    () => calculateNyquistFrequency(samplingFrequencyHz),
    [samplingFrequencyHz],
  );

  const entries = useMemo(
    () => buildFourierSpectrumEntries(seriesData, samplingFrequencyHz),
    [seriesData, samplingFrequencyHz],
  );

  const aboveCount = useMemo(
    () => entries.filter((entry) => entry.nyquistStatus === 'above').length,
    [entries],
  );

  const spectrumPoints = useMemo<SpectrumPoint[]>(
    () =>
      entries.map((entry) => ({
        x: entry.term.frequencyHz,
        y: entry.term.amplitude,
        order: entry.term.order,
        nyquistStatus: entry.nyquistStatus,
      })),
    [entries],
  );

  const xMax = useMemo(() => {
    const maxTermFreq =
      entries.length > 0 ? entries[entries.length - 1]!.term.frequencyHz : 1;
    const baseMax = Math.max(maxTermFreq, nyquistFrequencyHz, 1);
    return baseMax * 1.1;
  }, [entries, nyquistFrequencyHz]);

  const yMax = useMemo(() => {
    const peak = entries.reduce((acc, entry) => Math.max(acc, entry.term.amplitude), 0);
    return peak > 0 ? peak * 1.2 : 1;
  }, [entries]);

  const chartData = useMemo<ChartData<'line', SpectrumPoint[]>>(
    () => ({
      datasets: [
        {
          label: 'Amplitude Aₙ',
          data: spectrumPoints,
          showLine: false,
          pointRadius: spectrumPoints.map((pt) => (pt.order === selectedOrder ? 6 : 4.2)),
          pointHoverRadius: 6.5,
          pointBackgroundColor: spectrumPoints.map((pt) =>
            pt.order === selectedOrder ? '#FCD34D' : STATUS_COLORS[pt.nyquistStatus],
          ),
          pointBorderColor: '#090F1C',
          pointBorderWidth: 1.5,
          pointHitRadius: 10,
        },
      ],
    }),
    [spectrumPoints, selectedOrder],
  );

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    const pluginOptions: SpectrumPluginOptions = {
      nyquistFrequencyHz,
      selectedOrder,
    };

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      parsing: false,
      normalized: true,
      interaction: {
        mode: 'nearest',
        axis: 'x',
        intersect: false,
      },
      layout: {
        padding: isCompact
          ? { top: 8, right: 8, bottom: 2, left: 2 }
          : { top: 10, right: 14, bottom: 4, left: 4 },
      },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: xMax,
          title: {
            display: true,
            text: 'Harmonic Frequency (Hz)',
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
            color: 'rgba(30, 45, 64, 0.72)',
          },
          border: {
            color: '#24354B',
          },
        },
        y: {
          type: 'linear',
          min: 0,
          max: yMax,
          title: {
            display: true,
            text: 'Component Amplitude (Aₙ)',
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
            maxTicksLimit: isCompact ? 5 : 6,
            font: {
              family: "'JetBrains Mono', ui-monospace, monospace",
              size: isCompact ? 10 : 11,
            },
          },
          grid: {
            color: (context) =>
              context.tick?.value === 0 ? 'rgba(100, 116, 139, 0.95)' : 'rgba(30, 45, 64, 0.72)',
          },
          border: {
            color: '#24354B',
          },
        },
      },
      plugins: {
        signalscopeFourierSpectrum: pluginOptions,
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
            size: 11.5,
            weight: 600,
          },
          callbacks: {
            title: (items) => {
              const raw = items[0]?.raw as SpectrumPoint | undefined;
              if (!raw) return '';
              return `${formatHarmonicOrder(raw.order)} · ${formatHarmonicFrequency(raw.x)}`;
            },
            label: (item) => {
              const raw = item.raw as SpectrumPoint | undefined;
              if (!raw) return '';
              return [
                `Aₙ = ${formatComponentAmplitude(raw.y)}`,
                `Status: ${getHarmonicNyquistLabel(raw.nyquistStatus)}`,
              ];
            },
          },
        },
      },
    } as ChartOptions<'line'>;
  }, [nyquistFrequencyHz, selectedOrder, xMax, yMax, isCompact]);

  const isNonBandLimited =
    seriesData.waveformType === 'square' ||
    seriesData.waveformType === 'triangular' ||
    seriesData.waveformType === 'sawtooth';

  return (
    <section className="lab-wave-card lab-fourier-spectrum-card" aria-labelledby="fourier-spectrum-heading">
      <div className="lab-wave-header">
        <div className="lab-wave-heading-group">
          <p className="lab-wave-kicker">
            AMPLITUDE SPECTRUM · Fₛ = {formatFrequencyHz(samplingFrequencyHz)} · fN ={' '}
            {formatFrequencyHz(nyquistFrequencyHz)}
          </p>
          <h3 id="fourier-spectrum-heading" className="lab-info-heading">
            Harmonic Amplitude Spectrum
          </h3>
        </div>
        <div className="lab-fourier-legend" aria-label="Nyquist classification legend">
          <span className="lab-fourier-legend-item is-below">Below fN</span>
          <span className="lab-fourier-legend-item is-at">At fN</span>
          <span className="lab-fourier-legend-item is-above">Above fN</span>
          <span className="lab-fourier-legend-item is-nyquist-ref">Dashed: fN</span>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="lab-chart-state lab-fourier-empty-spectrum" role="status">
          <p>No oscillating harmonic components to display.</p>
          <p className="lab-chart-state-detail">
            {seriesData.fundamentalFrequencyHz === 0
              ? `Signal is constant at C₀ = ${formatFourierCoefficient(seriesData.dcComponent)} (f₀ = 0 Hz).`
              : `Amplitude is 0, so only the DC component C₀ = ${formatFourierCoefficient(seriesData.dcComponent)} is present.`}
          </p>
        </div>
      ) : (
        <div className="lab-chart-viewport lab-fourier-spectrum-viewport">
          <ChartErrorBoundary title="Unable to initialize the Fourier spectrum chart.">
            <div className="lab-chart-canvas-wrap">
              <Line
                data={chartData as unknown as ChartData<'line'>}
                options={chartOptions}
                plugins={[spectrumPlugin]}
                role="img"
                aria-label={`Harmonic amplitude spectrum with ${entries.length} non-zero components and Nyquist frequency ${formatFrequencyHz(nyquistFrequencyHz)}`}
              />
            </div>
          </ChartErrorBoundary>
        </div>
      )}

      <p className="lab-control-hint lab-fourier-spectrum-note">
        <strong>fN = {formatFrequencyHz(nyquistFrequencyHz)}</strong> ·{' '}
        {aboveCount > 0
          ? `${aboveCount} of ${entries.length} displayed harmonic${entries.length === 1 ? '' : 's'} exceed fN (aliasing risk).`
          : entries.length > 0
            ? `All ${entries.length} displayed component${entries.length === 1 ? '' : 's'} are at or below fN.`
            : 'No oscillating harmonics above DC.'}
        {isNonBandLimited
          ? ' Non-band-limited waveform: ideal signal has infinitely many harmonics.'
          : ''}
      </p>

      {showTable && entries.length > 0 ? (
        <details className="lab-fourier-table-details" open={entries.length <= 12}>
          <summary className="lab-fourier-table-summary">
            Harmonic Component Table ({entries.length} non-zero{' '}
            {entries.length === 1 ? 'component' : 'components'})
          </summary>
          <FourierCoefficientTable
            seriesData={seriesData}
            samplingFrequencyHz={samplingFrequencyHz}
            selectedOrder={selectedOrder}
          />
        </details>
      ) : null}
    </section>
  );
}
