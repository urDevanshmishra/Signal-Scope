import {
  MAX_FOURIER_HARMONIC_ORDER,
  MIN_FOURIER_HARMONIC_ORDER,
  type FourierSeriesData,
} from '../../logic/fourierSeries';
import {
  FOURIER_QUICK_ORDERS,
  describeHarmonicContribution,
  formatComponentAmplitude,
  formatComponentPhaseDegrees,
  formatFourierCoefficient,
  formatHarmonicFrequency,
  formatHarmonicOrder,
  resolveSelectedHarmonicOrder,
} from '../../utils/fourierDisplay';

export interface FourierControlsProps {
  seriesData: FourierSeriesData;
  maxHarmonicOrder: number;
  onMaxHarmonicOrderChange: (nextOrder: number) => void;
}

export function FourierControls({
  seriesData,
  maxHarmonicOrder,
  onMaxHarmonicOrderChange,
}: FourierControlsProps) {
  const componentCount = seriesData.terms.length;

  const handleSliderChange = (rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const clamped = Math.min(
      MAX_FOURIER_HARMONIC_ORDER,
      Math.max(MIN_FOURIER_HARMONIC_ORDER, parsed),
    );
    onMaxHarmonicOrderChange(clamped);
  };

  return (
    <div className="lab-controls-block lab-fourier-controls">
      <div className="lab-controls-header">
        <h3 className="lab-info-heading">Harmonic Order</h3>
        <span className="lab-fourier-order-pill">N = {maxHarmonicOrder}</span>
      </div>

      <div className="lab-slider-group">
        <div className="lab-slider-label-row">
          <label htmlFor="fourier-max-order" className="lab-slider-label">
            <span>Maximum Harmonic Order</span>
            <span className="lab-slider-symbol">N</span>
          </label>
          <output htmlFor="fourier-max-order" className="lab-slider-value">
            {maxHarmonicOrder}
          </output>
        </div>
        <input
          id="fourier-max-order"
          type="range"
          className="lab-range-input"
          aria-label="Maximum harmonic order"
          min={MIN_FOURIER_HARMONIC_ORDER}
          max={MAX_FOURIER_HARMONIC_ORDER}
          step={1}
          value={maxHarmonicOrder}
          onChange={(event) => handleSliderChange(event.target.value)}
        />
        <div className="lab-slider-bounds" aria-hidden="true">
          <span>{MIN_FOURIER_HARMONIC_ORDER}</span>
          <span>{MAX_FOURIER_HARMONIC_ORDER}</span>
        </div>
      </div>

      <div
        className="lab-fourier-quick-group"
        role="group"
        aria-label="Quick harmonic order presets"
      >
        {FOURIER_QUICK_ORDERS.map((order) => {
          const isActive = maxHarmonicOrder === order;
          return (
            <button
              key={order}
              type="button"
              className={`lab-fourier-quick-btn${isActive ? ' is-active' : ''}`}
              aria-pressed={isActive}
              onClick={() => onMaxHarmonicOrderChange(order)}
            >
              {order}
            </button>
          );
        })}
      </div>

      <div className="lab-fourier-readout-grid lab-fourier-readout-three">
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Max Order</span>
          <p className="lab-prop-value lab-prop-value-mono">{maxHarmonicOrder}</p>
        </div>
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Non-Zero</span>
          <p className="lab-prop-value lab-prop-value-mono">{componentCount}</p>
        </div>
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Fundamental</span>
          <p className="lab-prop-value lab-prop-value-mono">
            {formatHarmonicFrequency(seriesData.fundamentalFrequencyHz)}
          </p>
        </div>
      </div>
    </div>
  );
}

export interface FourierHarmonicExplorerProps {
  seriesData: FourierSeriesData;
  selectedHarmonicOrder: number | null;
  onSelectedHarmonicOrderChange: (nextOrder: number | null) => void;
}

export function FourierHarmonicExplorer({
  seriesData,
  selectedHarmonicOrder,
  onSelectedHarmonicOrderChange,
}: FourierHarmonicExplorerProps) {
  const effectiveSelectedOrder = resolveSelectedHarmonicOrder(
    selectedHarmonicOrder,
    seriesData.terms,
  );
  const selectedTerm =
    effectiveSelectedOrder !== null
      ? (seriesData.terms.find((term) => term.order === effectiveSelectedOrder) ?? null)
      : null;

  const highestIncludedTerm =
    seriesData.terms.length > 0 ? seriesData.terms[seriesData.terms.length - 1]! : null;

  return (
    <div className="lab-fourier-explorer-card">
      <div className="lab-fourier-explorer-header">
        <h4 className="lab-info-heading">Individual Harmonic Explorer</h4>
        <div className="lab-fourier-explorer-meta">
          <span className="lab-fourier-meta-chip">
            DC (C₀) = {formatFourierCoefficient(seriesData.dcComponent)}
          </span>
          <span className="lab-fourier-meta-chip">
            Highest:{' '}
            {highestIncludedTerm
              ? `${formatHarmonicOrder(highestIncludedTerm.order)} · ${formatHarmonicFrequency(highestIncludedTerm.frequencyHz)}`
              : 'DC only'}
          </span>
        </div>
      </div>

      <div className="lab-fourier-inspector">
        <label htmlFor="fourier-individual-harmonic" className="lab-selector-label">
          Overlay an individual harmonic on the comparison chart
        </label>
        <select
          id="fourier-individual-harmonic"
          className="lab-fourier-select"
          value={effectiveSelectedOrder === null ? '' : String(effectiveSelectedOrder)}
          disabled={seriesData.terms.length === 0}
          onChange={(event) => {
            const raw = event.target.value;
            if (raw === '') {
              onSelectedHarmonicOrderChange(null);
              return;
            }
            const parsed = Number.parseInt(raw, 10);
            onSelectedHarmonicOrderChange(Number.isFinite(parsed) ? parsed : null);
          }}
        >
          <option value="">
            {seriesData.terms.length === 0
              ? 'No oscillating harmonics available'
              : 'None (hide individual overlay)'}
          </option>
          {seriesData.terms.map((term) => (
            <option key={term.order} value={String(term.order)}>
              {formatHarmonicOrder(term.order)} ({formatHarmonicFrequency(term.frequencyHz)}) — Aₙ ={' '}
              {formatComponentAmplitude(term.amplitude)}
            </option>
          ))}
        </select>

        {selectedTerm ? (
          <div
            className="lab-fourier-selected-card"
            role="region"
            aria-label="Selected harmonic details"
          >
            <div className="lab-fourier-selected-grid">
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Order</span>
                <span className="lab-prop-value-mono">
                  {formatHarmonicOrder(selectedTerm.order)}
                </span>
              </div>
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Frequency</span>
                <span className="lab-prop-value-mono">
                  {formatHarmonicFrequency(selectedTerm.frequencyHz)}
                </span>
              </div>
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Cosine (aₙ)</span>
                <span className="lab-prop-value-mono">
                  {formatFourierCoefficient(selectedTerm.cosineCoefficient)}
                </span>
              </div>
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Sine (bₙ)</span>
                <span className="lab-prop-value-mono">
                  {formatFourierCoefficient(selectedTerm.sineCoefficient)}
                </span>
              </div>
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Amplitude (Aₙ)</span>
                <span className="lab-prop-value-mono">
                  {formatComponentAmplitude(selectedTerm.amplitude)}
                </span>
              </div>
              <div className="lab-fourier-selected-item">
                <span className="lab-prop-label">Phase (θₙ)</span>
                <span className="lab-prop-value-mono">
                  {formatComponentPhaseDegrees(selectedTerm.phaseDegrees)}
                </span>
              </div>
            </div>
            <p className="lab-control-hint lab-fourier-selected-note">
              {describeHarmonicContribution(seriesData.waveformType, selectedTerm)} Overlaid as a
              dashed amber curve without altering the main Fourier sum.
            </p>
          </div>
        ) : seriesData.terms.length > 0 ? (
          <p className="lab-control-hint">
            Select any non-zero term to inspect its coefficients and overlay xₙ(t) on the chart.
          </p>
        ) : null}
      </div>
    </div>
  );
}
