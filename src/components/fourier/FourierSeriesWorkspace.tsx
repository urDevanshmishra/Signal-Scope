import { useMemo } from 'react';
import { ArrowRight, Info } from 'lucide-react';
import { useResizeObserver } from '../../hooks/useResizeObserver';
import { getFourierSeriesTerms } from '../../logic/fourierSeries';
import type { TimeRange } from '../../logic/plotData';
import type {
  SignalParameters,
  SineParameters,
  WaveformType,
} from '../../logic/waveforms';
import {
  assembleFourierComparisonData,
  buildFourierApproximationChartPoints,
  buildFourierOriginalChartPoints,
  generateSingleHarmonicPoints,
} from '../../utils/fourierChartData';
import {
  formatHarmonicFrequency,
  formatHarmonicOrder,
  resolveSelectedHarmonicOrder,
} from '../../utils/fourierDisplay';
import type { SignalFamily } from '../../utils/nonPeriodicDisplay';
import {
  formatSubstitutedSignalEquation,
  getWaveformDisplayName,
} from '../../utils/signalDisplay';
import { formatTimeRangeLabel, getDefaultTimeRangeForFamily } from '../../utils/timeRange';
import { getFourierWaveformGuide } from '../../data/fourierSeriesContent';
import { FourierComparisonChart } from '../charts/FourierComparisonChart';
import {
  FourierCoefficientTable,
  FourierSpectrumChart,
} from '../charts/FourierSpectrumChart';
import {
  FourierControls,
  FourierHarmonicExplorer,
} from '../controls/FourierControls';
import { SamplingControls } from '../controls/SamplingControls';
import { SignalParameterControls } from '../controls/SignalParameterControls';
import { TimeRangeControls } from '../controls/TimeRangeControls';
import { WaveformSelector } from '../controls/WaveformSelector';
import { FourierLearningPanel } from '../learning/FourierLearningPanel';
import { GibbsPhenomenonPanel } from '../learning/GibbsPhenomenonPanel';
import { CollapsibleSection } from '../ui/CollapsibleSection';

export interface FourierSeriesWorkspaceProps {
  activeFamily: SignalFamily;
  periodicParameters: SignalParameters;
  periodicTimeRange: TimeRange;
  samplingFrequency: number;
  maxHarmonicOrder: number;
  selectedHarmonicOrder: number | null;
  isPeriodicDefault: boolean;
  onWaveformChange: (waveformType: WaveformType) => void;
  onPeriodicParameterChange: (key: keyof SineParameters, value: number) => void;
  onPeriodicReset: () => void;
  onTimeRangeApply: (nextRange: TimeRange) => void;
  onTimeRangeReset: () => void;
  onSamplingFrequencyApply: (nextFs: number) => void;
  onMaxHarmonicOrderChange: (nextOrder: number) => void;
  onSelectedHarmonicOrderChange: (nextOrder: number | null) => void;
  onSwitchToPeriodic: () => void;
}

interface PeriodicFourierViewProps {
  periodicParameters: SignalParameters;
  periodicTimeRange: TimeRange;
  samplingFrequency: number;
  maxHarmonicOrder: number;
  selectedHarmonicOrder: number | null;
  isPeriodicDefault: boolean;
  onWaveformChange: (waveformType: WaveformType) => void;
  onPeriodicParameterChange: (key: keyof SineParameters, value: number) => void;
  onPeriodicReset: () => void;
  onTimeRangeApply: (nextRange: TimeRange) => void;
  onTimeRangeReset: () => void;
  onSamplingFrequencyApply: (nextFs: number) => void;
  onMaxHarmonicOrderChange: (nextOrder: number) => void;
  onSelectedHarmonicOrderChange: (nextOrder: number | null) => void;
}

function FourierSeriesPeriodicView({
  periodicParameters,
  periodicTimeRange,
  samplingFrequency,
  maxHarmonicOrder,
  selectedHarmonicOrder,
  isPeriodicDefault,
  onWaveformChange,
  onPeriodicParameterChange,
  onPeriodicReset,
  onTimeRangeApply,
  onTimeRangeReset,
  onSamplingFrequencyApply,
  onMaxHarmonicOrderChange,
  onSelectedHarmonicOrderChange,
}: PeriodicFourierViewProps) {
  const { ref: plotContainerRef, width: plotWidthPx } = useResizeObserver<HTMLDivElement>();
  const isCompactChart = plotWidthPx > 0 && plotWidthPx < 460;
  const defaultPeriodicTimeRange = getDefaultTimeRangeForFamily('periodic');
  const waveformName = getWaveformDisplayName(periodicParameters.waveformType);
  const activeTimeRangeLabel = formatTimeRangeLabel(periodicTimeRange);

  const substitutedEquation = useMemo(() => {
    try {
      return formatSubstitutedSignalEquation(periodicParameters);
    } catch {
      return waveformName;
    }
  }, [periodicParameters, waveformName]);

  // Independent memo 1: Analytical Fourier coefficients (never depends on Fs or timeRange).
  const fourierSeriesResult = useMemo(() => {
    try {
      return {
        data: getFourierSeriesTerms(periodicParameters, maxHarmonicOrder),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Unable to compute Fourier coefficients.',
      };
    }
  }, [periodicParameters, maxHarmonicOrder]);

  // Independent memo 2: Original ideal waveform (never depends on maxHarmonicOrder or Fs).
  const originalPlotResult = useMemo(() => {
    if (plotWidthPx <= 0) {
      return { payload: null, error: null };
    }
    try {
      return {
        payload: buildFourierOriginalChartPoints(periodicParameters, periodicTimeRange, plotWidthPx),
        error: null,
      };
    } catch (error) {
      return {
        payload: null,
        error: error instanceof Error ? error.message : 'Unable to generate original waveform.',
      };
    }
  }, [periodicParameters, periodicTimeRange, plotWidthPx]);

  // Independent memo 3: Smooth Fourier partial sum (never depends on Fs; never uses discontinuity injection).
  const approximationPlotResult = useMemo(() => {
    if (!fourierSeriesResult.data || plotWidthPx <= 0) {
      return { payload: null, error: null };
    }
    try {
      return {
        payload: buildFourierApproximationChartPoints(
          fourierSeriesResult.data,
          periodicTimeRange,
          plotWidthPx,
        ),
        error: null,
      };
    } catch (error) {
      return {
        payload: null,
        error: error instanceof Error ? error.message : 'Unable to generate Fourier approximation.',
      };
    }
  }, [fourierSeriesResult.data, periodicTimeRange, plotWidthPx]);

  // Resolve selected individual harmonic safely so stale selections never render.
  const effectiveSelectedOrder = useMemo(
    () =>
      fourierSeriesResult.data
        ? resolveSelectedHarmonicOrder(selectedHarmonicOrder, fourierSeriesResult.data.terms)
        : null,
    [fourierSeriesResult.data, selectedHarmonicOrder],
  );

  const selectedTerm = useMemo(() => {
    if (!fourierSeriesResult.data || effectiveSelectedOrder === null) {
      return null;
    }
    return (
      fourierSeriesResult.data.terms.find((term) => term.order === effectiveSelectedOrder) ?? null
    );
  }, [fourierSeriesResult.data, effectiveSelectedOrder]);

  // Independent memo 4: Optional individual harmonic curve x_n(t).
  const approximationPointCount = approximationPlotResult.payload?.resolution.pointCount;
  const selectedHarmonicPoints = useMemo(() => {
    if (!selectedTerm || approximationPointCount === undefined) {
      return undefined;
    }
    try {
      return generateSingleHarmonicPoints(selectedTerm, periodicTimeRange, approximationPointCount);
    } catch {
      return undefined;
    }
  }, [selectedTerm, periodicTimeRange, approximationPointCount]);

  const comparisonResult = useMemo(() => {
    if (!originalPlotResult.payload || !approximationPlotResult.payload) {
      return { data: null, error: null };
    }
    try {
      return {
        data: assembleFourierComparisonData(
          originalPlotResult.payload.points,
          approximationPlotResult.payload.points,
          periodicTimeRange,
          selectedHarmonicPoints,
        ),
        error: null,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Unable to assemble comparison chart.',
      };
    }
  }, [
    originalPlotResult.payload,
    approximationPlotResult.payload,
    periodicTimeRange,
    selectedHarmonicPoints,
  ]);

  const chartError =
    fourierSeriesResult.error ??
    originalPlotResult.error ??
    approximationPlotResult.error ??
    comparisonResult.error;

  const isResolutionLimited = Boolean(
    approximationPlotResult.payload?.resolution.resolutionLimited ||
      originalPlotResult.payload?.resolutionLimited,
  );

  const approximationLabel = fourierSeriesResult.data
    ? `Fourier approx. (N = ${fourierSeriesResult.data.maxHarmonicOrder}, ${fourierSeriesResult.data.terms.length} comp.)`
    : 'Fourier approx.';

  const selectedHarmonicLabel = selectedTerm
    ? `Harmonic ${formatHarmonicOrder(selectedTerm.order)} (${formatHarmonicFrequency(selectedTerm.frequencyHz)})`
    : undefined;

  const waveformGuide = getFourierWaveformGuide(periodicParameters.waveformType);

  return (
    <div className="lab-fourier-workspace">
      <div className="lab-selectors-bar">
        <WaveformSelector
          value={periodicParameters.waveformType}
          onChange={onWaveformChange}
        />
      </div>

      <div className="lab-grid">
        <div className="lab-main-col">
          <section className="lab-wave-card" aria-labelledby="fourier-comparison-heading">
            <div className="lab-wave-header">
              <div className="lab-wave-heading-group">
                <p className="lab-wave-kicker">
                  {periodicParameters.frequency === 0
                    ? 'CONSTANT SIGNAL (ZERO FREQUENCY)'
                    : `FOURIER SYNTHESIS · N = ${maxHarmonicOrder}`}
                </p>
                <h2 id="fourier-comparison-heading" className="lab-wave-title">
                  {waveformName} — Original vs. Fourier Series
                </h2>
                <p className="lab-wave-description">
                  Cyan: exact reference waveform. Violet: finite Fourier partial sum.
                </p>
              </div>
            </div>

            <div ref={plotContainerRef} className="lab-chart-viewport">
              {plotWidthPx <= 0 ? (
                <div className="lab-chart-state" role="status" aria-live="polite">
                  <p>Preparing Fourier comparison display…</p>
                </div>
              ) : chartError || !comparisonResult.data ? (
                <div className="lab-chart-state lab-chart-state-error" role="alert">
                  <p>Could not prepare Fourier comparison chart.</p>
                  <p className="lab-chart-state-detail">{chartError}</p>
                </div>
              ) : (
                <FourierComparisonChart
                  comparisonData={comparisonResult.data}
                  originalLabel={`Original ${waveformName}`}
                  approximationLabel={approximationLabel}
                  selectedHarmonicLabel={selectedHarmonicLabel}
                  ariaLabel={`Comparison of original ${waveformName} and Fourier series approximation with maximum order ${maxHarmonicOrder} over ${activeTimeRangeLabel}`}
                  isCompact={isCompactChart}
                />
              )}
            </div>

            {approximationPlotResult.payload ? (
              <div className="lab-wave-meta">
                <span>Window: {activeTimeRangeLabel}</span>
                <span>
                  Target: <code className="lab-fourier-inline-code">{substitutedEquation}</code>
                </span>
                {isResolutionLimited ? (
                  <span className="lab-wave-meta-note">
                    Resolution capped at {approximationPlotResult.payload.resolution.pointCount.toLocaleString()} pts.
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          <TimeRangeControls
            timeRange={periodicTimeRange}
            defaultTimeRange={defaultPeriodicTimeRange}
            onApply={onTimeRangeApply}
            onReset={onTimeRangeReset}
          />

          {fourierSeriesResult.data ? (
            <FourierSpectrumChart
              seriesData={fourierSeriesResult.data}
              samplingFrequencyHz={samplingFrequency}
              selectedOrder={effectiveSelectedOrder}
              showTable={false}
              isCompact={isCompactChart}
            />
          ) : null}

          <section
            className="lab-understand-card"
            aria-labelledby="fourier-observation-heading"
          >
            <div className="lab-understand-header">
              <h3 id="fourier-observation-heading" className="lab-info-heading">
                {waveformName} Observation
              </h3>
              <span className="lab-understand-tag">{waveformGuide.harmonicPattern}</span>
            </div>
            <p className="lab-understand-text">
              {periodicParameters.frequency === 0
                ? 'At f₀ = 0 Hz, the signal is constant with no oscillating harmonics—only the DC value remains.'
                : `${waveformGuide.amplitudeDecay}. ${waveformGuide.summary}`}
            </p>
          </section>
        </div>

        <aside
          className="lab-side-col"
          aria-label="Fourier harmonic controls and signal parameters"
        >
          {fourierSeriesResult.data ? (
            <div className="lab-controls-card">
              <FourierControls
                seriesData={fourierSeriesResult.data}
                maxHarmonicOrder={maxHarmonicOrder}
                onMaxHarmonicOrderChange={onMaxHarmonicOrderChange}
              />
            </div>
          ) : null}

          <div className="lab-controls-card">
            <SignalParameterControls
              parameters={periodicParameters}
              onChange={onPeriodicParameterChange}
              onReset={onPeriodicReset}
              isDefault={isPeriodicDefault}
            />
          </div>

          <SamplingControls
            samplingFrequency={samplingFrequency}
            indexRange={null}
            onApply={onSamplingFrequencyApply}
            compact
            heading="Nyquist Reference (Fₛ)"
          />
        </aside>
      </div>

      {fourierSeriesResult.data ? (
        <CollapsibleSection
          title="Explore Fourier Details"
          subtitle="Coefficient table, individual harmonic overlay, Gibbs phenomenon, and theory guide"
          className="lab-fourier-details-section"
        >
          <div className="lab-collapsible-stack">
            <FourierHarmonicExplorer
              seriesData={fourierSeriesResult.data}
              selectedHarmonicOrder={effectiveSelectedOrder}
              onSelectedHarmonicOrderChange={onSelectedHarmonicOrderChange}
            />

            <div className="lab-fourier-table-panel">
              <FourierCoefficientTable
                seriesData={fourierSeriesResult.data}
                samplingFrequencyHz={samplingFrequency}
                selectedOrder={effectiveSelectedOrder}
              />
            </div>

            <div className="lab-collapsible-two-col">
              <GibbsPhenomenonPanel waveformType={periodicParameters.waveformType} />
              <FourierLearningPanel seriesData={fourierSeriesResult.data} />
            </div>
          </div>
        </CollapsibleSection>
      ) : null}
    </div>
  );
}

/**
 * Top-level Fourier Series Laboratory workspace inside `/lab`.
 * Guards strictly against running the Fourier engine while `activeFamily === 'non-periodic'`.
 */
export function FourierSeriesWorkspace(props: FourierSeriesWorkspaceProps) {
  if (props.activeFamily !== 'periodic') {
    return (
      <section className="lab-wave-card lab-fourier-nonperiodic-card" aria-labelledby="fourier-periodic-only-heading">
        <div className="lab-fourier-nonperiodic-header">
          <Info size={20} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <div>
            <h2 id="fourier-periodic-only-heading" className="lab-wave-title">
              Periodic Signals Required
            </h2>
            <p className="lab-wave-description">
              The Fourier Series Explorer currently analyzes the five periodic waveforms (sine,
              cosine, square, triangular, and sawtooth). Non-periodic elementary signals and ideal
              Dirac delta impulses are not represented by a periodic Fourier Series.
            </p>
          </div>
        </div>
        <p className="lab-control-hint">
          Your non-periodic signal selection and parameters remain safely preserved when you switch
          to periodic signals.
        </p>
        <div>
          <button
            type="button"
            className="lab-fourier-switch-btn"
            onClick={props.onSwitchToPeriodic}
          >
            <span>Switch to Periodic Signals</span>
            <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  return (
    <FourierSeriesPeriodicView
      periodicParameters={props.periodicParameters}
      periodicTimeRange={props.periodicTimeRange}
      samplingFrequency={props.samplingFrequency}
      maxHarmonicOrder={props.maxHarmonicOrder}
      selectedHarmonicOrder={props.selectedHarmonicOrder}
      isPeriodicDefault={props.isPeriodicDefault}
      onWaveformChange={props.onWaveformChange}
      onPeriodicParameterChange={props.onPeriodicParameterChange}
      onPeriodicReset={props.onPeriodicReset}
      onTimeRangeApply={props.onTimeRangeApply}
      onTimeRangeReset={props.onTimeRangeReset}
      onSamplingFrequencyApply={props.onSamplingFrequencyApply}
      onMaxHarmonicOrderChange={props.onMaxHarmonicOrderChange}
      onSelectedHarmonicOrderChange={props.onSelectedHarmonicOrderChange}
    />
  );
}
