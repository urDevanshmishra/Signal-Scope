import { RotateCcw } from 'lucide-react';
import type { NonPeriodicSignalParameters } from '../../logic/nonPeriodicSignals';
import { NON_PERIODIC_CONTROL_LIMITS } from '../../utils/nonPeriodicDisplay';

export interface NonPeriodicParameterControlsProps {
  parameters: NonPeriodicSignalParameters;
  onChange: (nextParameters: NonPeriodicSignalParameters) => void;
  onReset: () => void;
  isDefault: boolean;
}

interface SliderFieldProps {
  id: string;
  label: string;
  symbol: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  readout: string;
  minLabel: string;
  maxLabel: string;
  hint?: string;
  onValueChange: (nextValue: number) => void;
}

function parseClamped(rawValue: string, min: number, max: number): number | null {
  const parsed = Number.parseFloat(rawValue);
  if (!Number.isFinite(parsed)) {
    return null;
  }
  return Math.min(max, Math.max(min, parsed));
}

function formatSigned(value: number, unit = ''): string {
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  const prefix = clean > 0 ? '+' : '';
  return `${prefix}${clean.toFixed(1)}${unit}`;
}

function SliderField({
  id,
  label,
  symbol,
  ariaLabel,
  value,
  min,
  max,
  step,
  readout,
  minLabel,
  maxLabel,
  hint,
  onValueChange,
}: SliderFieldProps) {
  return (
    <div className="lab-slider-group">
      <div className="lab-slider-label-row">
        <label htmlFor={id} className="lab-slider-label">
          <span>{label}</span>
          <span className="lab-slider-symbol">{symbol}</span>
        </label>
        <output htmlFor={id} className="lab-slider-value">
          {readout}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="lab-range-input"
        aria-label={ariaLabel}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => {
          const next = parseClamped(event.target.value, min, max);
          if (next !== null) {
            onValueChange(next);
          }
        }}
      />
      <div className="lab-slider-bounds" aria-hidden="true">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>
      {hint ? <p className="lab-control-hint">{hint}</p> : null}
    </div>
  );
}

export function NonPeriodicParameterControls({
  parameters,
  onChange,
  onReset,
  isDefault,
}: NonPeriodicParameterControlsProps) {
  const renderFields = () => {
    switch (parameters.signalType) {
      case 'unit-step': {
        const limits = NON_PERIODIC_CONTROL_LIMITS['unit-step'];
        return (
          <>
            <SliderField
              id="np-step-amplitude"
              label="Amplitude"
              symbol="A"
              ariaLabel="Unit step amplitude"
              value={parameters.amplitude}
              min={limits.amplitude.min}
              max={limits.amplitude.max}
              step={limits.amplitude.step}
              readout={formatSigned(parameters.amplitude)}
              minLabel={`${limits.amplitude.min}`}
              maxLabel={`+${limits.amplitude.max}`}
              onValueChange={(amplitude) => onChange({ ...parameters, amplitude })}
            />
            <SliderField
              id="np-step-shift"
              label="Time Shift"
              symbol="t₀"
              ariaLabel="Unit step time shift in seconds"
              value={parameters.timeShift}
              min={limits.timeShift.min}
              max={limits.timeShift.max}
              step={limits.timeShift.step}
              readout={`${formatSigned(parameters.timeShift)} s`}
              minLabel={`${limits.timeShift.min} s`}
              maxLabel={`+${limits.timeShift.max} s`}
              onValueChange={(timeShift) => onChange({ ...parameters, timeShift })}
            />
            <SliderField
              id="np-step-dc"
              label="DC Offset"
              symbol="D"
              ariaLabel="Unit step DC offset"
              value={parameters.dcOffset}
              min={limits.dcOffset.min}
              max={limits.dcOffset.max}
              step={limits.dcOffset.step}
              readout={formatSigned(parameters.dcOffset)}
              minLabel={`${limits.dcOffset.min}`}
              maxLabel={`+${limits.dcOffset.max}`}
              onValueChange={(dcOffset) => onChange({ ...parameters, dcOffset })}
            />
          </>
        );
      }
      case 'ramp': {
        const limits = NON_PERIODIC_CONTROL_LIMITS.ramp;
        return (
          <>
            <SliderField
              id="np-ramp-slope"
              label="Slope"
              symbol="m"
              ariaLabel="Ramp slope in signal units per second"
              value={parameters.slope}
              min={limits.slope.min}
              max={limits.slope.max}
              step={limits.slope.step}
              readout={`${formatSigned(parameters.slope)} units/s`}
              minLabel={`${limits.slope.min} u/s`}
              maxLabel={`+${limits.slope.max} u/s`}
              onValueChange={(slope) => onChange({ ...parameters, slope })}
            />
            <SliderField
              id="np-ramp-shift"
              label="Time Shift"
              symbol="t₀"
              ariaLabel="Ramp time shift in seconds"
              value={parameters.timeShift}
              min={limits.timeShift.min}
              max={limits.timeShift.max}
              step={limits.timeShift.step}
              readout={`${formatSigned(parameters.timeShift)} s`}
              minLabel={`${limits.timeShift.min} s`}
              maxLabel={`+${limits.timeShift.max} s`}
              onValueChange={(timeShift) => onChange({ ...parameters, timeShift })}
            />
            <SliderField
              id="np-ramp-dc"
              label="DC Offset"
              symbol="D"
              ariaLabel="Ramp DC offset"
              value={parameters.dcOffset}
              min={limits.dcOffset.min}
              max={limits.dcOffset.max}
              step={limits.dcOffset.step}
              readout={formatSigned(parameters.dcOffset)}
              minLabel={`${limits.dcOffset.min}`}
              maxLabel={`+${limits.dcOffset.max}`}
              onValueChange={(dcOffset) => onChange({ ...parameters, dcOffset })}
            />
          </>
        );
      }
      case 'exponential': {
        const limits = NON_PERIODIC_CONTROL_LIMITS.exponential;
        const rateHint =
          parameters.ratePerSecond > 0
            ? 'Positive rate: exponential growth as time increases.'
            : parameters.ratePerSecond < 0
              ? 'Negative rate: exponential decay as time increases.'
              : 'Zero rate: constant signal at A + D.';
        return (
          <>
            <SliderField
              id="np-exp-amplitude"
              label="Amplitude"
              symbol="A"
              ariaLabel="Exponential amplitude at reference time"
              value={parameters.amplitude}
              min={limits.amplitude.min}
              max={limits.amplitude.max}
              step={limits.amplitude.step}
              readout={formatSigned(parameters.amplitude)}
              minLabel={`${limits.amplitude.min}`}
              maxLabel={`+${limits.amplitude.max}`}
              onValueChange={(amplitude) => onChange({ ...parameters, amplitude })}
            />
            <SliderField
              id="np-exp-rate"
              label="Exponent Rate"
              symbol="a"
              ariaLabel="Exponent rate in inverse seconds"
              value={parameters.ratePerSecond}
              min={limits.ratePerSecond.min}
              max={limits.ratePerSecond.max}
              step={limits.ratePerSecond.step}
              readout={`${formatSigned(parameters.ratePerSecond)} s⁻¹`}
              minLabel={`${limits.ratePerSecond.min} s⁻¹`}
              maxLabel={`+${limits.ratePerSecond.max} s⁻¹`}
              hint={rateHint}
              onValueChange={(ratePerSecond) => onChange({ ...parameters, ratePerSecond })}
            />
            <SliderField
              id="np-exp-ref-time"
              label="Reference Time"
              symbol="tᵣ"
              ariaLabel="Exponential reference time in seconds"
              value={parameters.referenceTime}
              min={limits.referenceTime.min}
              max={limits.referenceTime.max}
              step={limits.referenceTime.step}
              readout={`${formatSigned(parameters.referenceTime)} s`}
              minLabel={`${limits.referenceTime.min} s`}
              maxLabel={`+${limits.referenceTime.max} s`}
              onValueChange={(referenceTime) => onChange({ ...parameters, referenceTime })}
            />
            <SliderField
              id="np-exp-dc"
              label="DC Offset"
              symbol="D"
              ariaLabel="Exponential DC offset"
              value={parameters.dcOffset}
              min={limits.dcOffset.min}
              max={limits.dcOffset.max}
              step={limits.dcOffset.step}
              readout={formatSigned(parameters.dcOffset)}
              minLabel={`${limits.dcOffset.min}`}
              maxLabel={`+${limits.dcOffset.max}`}
              onValueChange={(dcOffset) => onChange({ ...parameters, dcOffset })}
            />
          </>
        );
      }
      case 'sinc': {
        const limits = NON_PERIODIC_CONTROL_LIMITS.sinc;
        return (
          <>
            <SliderField
              id="np-sinc-amplitude"
              label="Amplitude"
              symbol="A"
              ariaLabel="Sinc peak amplitude"
              value={parameters.amplitude}
              min={limits.amplitude.min}
              max={limits.amplitude.max}
              step={limits.amplitude.step}
              readout={formatSigned(parameters.amplitude)}
              minLabel={`${limits.amplitude.min}`}
              maxLabel={`+${limits.amplitude.max}`}
              onValueChange={(amplitude) => onChange({ ...parameters, amplitude })}
            />
            <SliderField
              id="np-sinc-scale"
              label="Scale"
              symbol="B"
              ariaLabel="Sinc scale factor in Hertz"
              value={parameters.scaleHz}
              min={limits.scaleHz.min}
              max={limits.scaleHz.max}
              step={limits.scaleHz.step}
              readout={`${parameters.scaleHz.toFixed(1)} Hz`}
              minLabel={`${limits.scaleHz.min} Hz`}
              maxLabel={`${limits.scaleHz.max} Hz`}
              hint="B = 0 Hz yields constant signal x(t) = A + D."
              onValueChange={(scaleHz) => onChange({ ...parameters, scaleHz })}
            />
            <SliderField
              id="np-sinc-center"
              label="Centre Time"
              symbol="t꜀"
              ariaLabel="Sinc centre time in seconds"
              value={parameters.centerTime}
              min={limits.centerTime.min}
              max={limits.centerTime.max}
              step={limits.centerTime.step}
              readout={`${formatSigned(parameters.centerTime)} s`}
              minLabel={`${limits.centerTime.min} s`}
              maxLabel={`+${limits.centerTime.max} s`}
              onValueChange={(centerTime) => onChange({ ...parameters, centerTime })}
            />
            <SliderField
              id="np-sinc-dc"
              label="DC Offset"
              symbol="D"
              ariaLabel="Sinc DC offset"
              value={parameters.dcOffset}
              min={limits.dcOffset.min}
              max={limits.dcOffset.max}
              step={limits.dcOffset.step}
              readout={formatSigned(parameters.dcOffset)}
              minLabel={`${limits.dcOffset.min}`}
              maxLabel={`+${limits.dcOffset.max}`}
              onValueChange={(dcOffset) => onChange({ ...parameters, dcOffset })}
            />
          </>
        );
      }
      case 'unit-impulse': {
        const limits = NON_PERIODIC_CONTROL_LIMITS['unit-impulse'];
        return (
          <>
            <SliderField
              id="np-impulse-area"
              label="Impulse Area"
              symbol="K"
              ariaLabel="Impulse integral area"
              value={parameters.area}
              min={limits.area.min}
              max={limits.area.max}
              step={limits.area.step}
              readout={formatSigned(parameters.area)}
              minLabel={`${limits.area.min}`}
              maxLabel={`+${limits.area.max}`}
              hint="Area K is the integral strength of δ(t − t₀), not a finite amplitude."
              onValueChange={(area) => onChange({ ...parameters, area })}
            />
            <SliderField
              id="np-impulse-location"
              label="Impulse Location"
              symbol="t₀"
              ariaLabel="Impulse location in seconds"
              value={parameters.location}
              min={limits.location.min}
              max={limits.location.max}
              step={limits.location.step}
              readout={`${formatSigned(parameters.location)} s`}
              minLabel={`${limits.location.min} s`}
              maxLabel={`+${limits.location.max} s`}
              onValueChange={(location) => onChange({ ...parameters, location })}
            />
          </>
        );
      }
    }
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

      <div className="lab-slider-list">{renderFields()}</div>
    </div>
  );
}
