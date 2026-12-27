import { useEffect, useState, type FormEvent } from 'react';
import {
  SAMPLING_FREQUENCY_PRESETS,
  type DiscreteIndexRange,
} from '../../logic/discreteTime';
import {
  SAMPLING_FREQUENCY_LIMITS,
  formatSampleCountLabel,
  formatSamplingFrequencyValue,
  formatSamplingInterval,
  parseAndValidateSamplingFrequency,
} from '../../utils/samplingDisplay';

export interface SamplingControlsProps {
  samplingFrequency: number;
  indexRange: DiscreteIndexRange | null;
  onApply: (nextSamplingFrequency: number) => void;
  errorMessage?: string | null;
  compact?: boolean;
  heading?: string;
}

export function SamplingControls({
  samplingFrequency,
  indexRange,
  onApply,
  errorMessage = null,
  compact = false,
  heading = 'Sampling Controls',
}: SamplingControlsProps) {
  const [draft, setDraft] = useState<string>(() =>
    formatSamplingFrequencyValue(samplingFrequency),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(formatSamplingFrequencyValue(samplingFrequency));
    setValidationError(null);
  }, [samplingFrequency]);

  const samplingInterval = 1 / samplingFrequency;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseAndValidateSamplingFrequency(draft);
    if (!result.valid) {
      setValidationError(result.error);
      return;
    }

    setValidationError(null);
    onApply(result.samplingFrequency);
  };

  const handlePresetClick = (presetHz: number) => {
    setDraft(formatSamplingFrequencyValue(presetHz));
    setValidationError(null);
    onApply(presetHz);
  };

  const activeError = validationError ?? errorMessage;
  const isEmptyRange = indexRange !== null && indexRange.sampleCount === 0;

  return (
    <section
      className={`lab-sampling-card${compact ? ' is-compact' : ''}`}
      aria-labelledby="sampling-controls-heading"
    >
      <div className="lab-sampling-top">
        <div className="lab-sampling-heading-row">
          <p
            id="sampling-controls-heading"
            className="lab-selector-label"
            title={`Allowed: ${SAMPLING_FREQUENCY_LIMITS.min} to ${SAMPLING_FREQUENCY_LIMITS.max} Hz · step ${SAMPLING_FREQUENCY_LIMITS.step} Hz`}
          >
            {heading}
          </p>
        </div>

        <div className="lab-sampling-summary-pills" aria-live="polite">
          <span className="lab-sampling-stat">
            <strong>Fₛ</strong> = {formatSamplingFrequencyValue(samplingFrequency)} Hz
          </span>
          <span className="lab-sampling-stat">
            <strong>Tₛ</strong> = {formatSamplingInterval(samplingInterval)}
          </span>
          {indexRange && !compact ? (
            <span className="lab-sampling-stat">
              {formatSampleCountLabel(indexRange)}
              {isEmptyRange ? '' : ` (n: ${indexRange.startIndex}..${indexRange.endIndex})`}
            </span>
          ) : null}
        </div>
      </div>

      <div className="lab-sampling-body">
        <form
          className={`lab-sampling-form${compact ? ' is-compact' : ''}`}
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="lab-timerange-field lab-timerange-field-compact">
            <label
              htmlFor="sampling-frequency-input"
              className="lab-timerange-label-inline"
            >
              Fₛ (Hz)
            </label>
            <input
              id="sampling-frequency-input"
              type="number"
              step="any"
              inputMode="decimal"
              aria-label="Sampling frequency in Hertz"
              className={`lab-number-input lab-number-input-compact${activeError ? ' is-invalid' : ''}`}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              aria-invalid={activeError ? true : undefined}
              aria-describedby={activeError ? 'sampling-frequency-error' : undefined}
            />
          </div>

          <button type="submit" className="lab-apply-btn lab-apply-btn-compact">
            Apply Fₛ
          </button>
        </form>

        <div className="lab-timerange-presets lab-timerange-presets-compact" role="group" aria-label="Sampling frequency presets">
          {SAMPLING_FREQUENCY_PRESETS.map((presetHz) => {
            const isActive = Math.abs(samplingFrequency - presetHz) < 1e-12;
            return (
              <button
                key={presetHz}
                type="button"
                className={`lab-preset-chip lab-preset-chip-compact${isActive ? ' is-active' : ''}`}
                aria-label={`Set sampling frequency to ${presetHz} Hertz`}
                aria-pressed={isActive}
                onClick={() => handlePresetClick(presetHz)}
              >
                {presetHz} Hz
              </button>
            );
          })}
        </div>
      </div>

      {activeError ? (
        <p id="sampling-frequency-error" className="lab-validation-error" role="alert">
          {activeError}
        </p>
      ) : null}

      {isEmptyRange ? (
        <p className="lab-sampling-empty-note" role="status">
          No sample indices fall within this time window.
        </p>
      ) : null}
    </section>
  );
}
