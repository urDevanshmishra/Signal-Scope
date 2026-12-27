import { RotateCcw } from 'lucide-react';
import type { SineParameters } from '../../logic/waveforms';
import { SINE_CONTROL_LIMITS } from '../../utils/sineDisplay';

export interface SignalParameterControlsProps {
  parameters: SineParameters;
  onChange: (key: keyof SineParameters, value: number) => void;
  onReset: () => void;
  isDefault: boolean;
}

function parseFiniteSliderValue(rawValue: string): number | null {
  const parsed = Number.parseFloat(rawValue);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDcOffsetReadout(value: number): string {
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  const prefix = clean > 0 ? '+' : '';
  return `${prefix}${clean.toFixed(1)}`;
}

export function SignalParameterControls({
  parameters,
  onChange,
  onReset,
  isDefault,
}: SignalParameterControlsProps) {
  const handleSliderInput = (key: keyof SineParameters, rawValue: string) => {
    const parsed = parseFiniteSliderValue(rawValue);
    if (parsed === null) {
      return;
    }
    const { min, max } = SINE_CONTROL_LIMITS[key];
    const clamped = Math.min(max, Math.max(min, parsed));
    onChange(key, clamped);
  };

  return (
    <div className="lab-controls-block">
      <div className="lab-controls-header">
        <h3 className="lab-info-heading">Signal Controls</h3>
        <button
          type="button"
          className="lab-reset-btn"
          onClick={onReset}
          disabled={isDefault}
          aria-label="Reset parameters to default values"
        >
          <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Reset Parameters</span>
        </button>
      </div>

      <div className="lab-slider-list">
        {/* Amplitude */}
        <div className="lab-slider-group">
          <div className="lab-slider-label-row">
            <label htmlFor="param-amplitude" className="lab-slider-label">
              <span>Amplitude</span>
              <span className="lab-slider-symbol">A</span>
            </label>
            <output htmlFor="param-amplitude" className="lab-slider-value">
              {parameters.amplitude.toFixed(1)}
            </output>
          </div>
          <input
            id="param-amplitude"
            type="range"
            className="lab-range-input"
            aria-label="Amplitude"
            min={SINE_CONTROL_LIMITS.amplitude.min}
            max={SINE_CONTROL_LIMITS.amplitude.max}
            step={SINE_CONTROL_LIMITS.amplitude.step}
            value={parameters.amplitude}
            onChange={(event) => handleSliderInput('amplitude', event.target.value)}
          />
          <div className="lab-slider-bounds" aria-hidden="true">
            <span>{SINE_CONTROL_LIMITS.amplitude.min}</span>
            <span>{SINE_CONTROL_LIMITS.amplitude.max}</span>
          </div>
        </div>

        {/* Frequency */}
        <div className="lab-slider-group">
          <div className="lab-slider-label-row">
            <label htmlFor="param-frequency" className="lab-slider-label">
              <span>Frequency</span>
              <span className="lab-slider-symbol">f</span>
            </label>
            <output htmlFor="param-frequency" className="lab-slider-value">
              {parameters.frequency.toFixed(1)} Hz
            </output>
          </div>
          <input
            id="param-frequency"
            type="range"
            className="lab-range-input"
            aria-label="Frequency in Hertz"
            min={SINE_CONTROL_LIMITS.frequency.min}
            max={SINE_CONTROL_LIMITS.frequency.max}
            step={SINE_CONTROL_LIMITS.frequency.step}
            value={parameters.frequency}
            onChange={(event) => handleSliderInput('frequency', event.target.value)}
          />
          <div className="lab-slider-bounds" aria-hidden="true">
            <span>{SINE_CONTROL_LIMITS.frequency.min} Hz</span>
            <span>{SINE_CONTROL_LIMITS.frequency.max} Hz</span>
          </div>
        </div>

        {/* Phase */}
        <div className="lab-slider-group">
          <div className="lab-slider-label-row">
            <label htmlFor="param-phase" className="lab-slider-label">
              <span>Phase</span>
              <span className="lab-slider-symbol">φ</span>
            </label>
            <output htmlFor="param-phase" className="lab-slider-value">
              {Math.round(parameters.phaseDegrees)}°
            </output>
          </div>
          <input
            id="param-phase"
            type="range"
            className="lab-range-input"
            aria-label="Phase in Degrees"
            min={SINE_CONTROL_LIMITS.phaseDegrees.min}
            max={SINE_CONTROL_LIMITS.phaseDegrees.max}
            step={SINE_CONTROL_LIMITS.phaseDegrees.step}
            value={parameters.phaseDegrees}
            onChange={(event) => handleSliderInput('phaseDegrees', event.target.value)}
          />
          <div className="lab-slider-bounds" aria-hidden="true">
            <span>{SINE_CONTROL_LIMITS.phaseDegrees.min}°</span>
            <span>{SINE_CONTROL_LIMITS.phaseDegrees.max}°</span>
          </div>
        </div>

        {/* DC Offset */}
        <div className="lab-slider-group">
          <div className="lab-slider-label-row">
            <label htmlFor="param-dc-offset" className="lab-slider-label">
              <span>DC Offset</span>
              <span className="lab-slider-symbol">D</span>
            </label>
            <output htmlFor="param-dc-offset" className="lab-slider-value">
              {formatDcOffsetReadout(parameters.dcOffset)}
            </output>
          </div>
          <input
            id="param-dc-offset"
            type="range"
            className="lab-range-input"
            aria-label="DC Offset"
            min={SINE_CONTROL_LIMITS.dcOffset.min}
            max={SINE_CONTROL_LIMITS.dcOffset.max}
            step={SINE_CONTROL_LIMITS.dcOffset.step}
            value={parameters.dcOffset}
            onChange={(event) => handleSliderInput('dcOffset', event.target.value)}
          />
          <div className="lab-slider-bounds" aria-hidden="true">
            <span>{SINE_CONTROL_LIMITS.dcOffset.min}</span>
            <span>+{SINE_CONTROL_LIMITS.dcOffset.max}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
