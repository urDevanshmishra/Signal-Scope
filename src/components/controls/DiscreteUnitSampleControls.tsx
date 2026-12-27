import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import type { DiscreteUnitSampleParameters } from '../../logic/discreteTime';
import {
  DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS,
  DISCRETE_UNIT_SAMPLE_LIMITS,
} from '../../utils/samplingDisplay';

export interface DiscreteUnitSampleControlsProps {
  parameters: DiscreteUnitSampleParameters;
  onChange: (next: DiscreteUnitSampleParameters) => void;
  onReset: () => void;
}

export function DiscreteUnitSampleControls({
  parameters,
  onChange,
  onReset,
}: DiscreteUnitSampleControlsProps) {
  const [indexDraft, setIndexDraft] = useState<string>(() => String(parameters.sampleIndex));
  const [indexError, setIndexError] = useState<string | null>(null);

  useEffect(() => {
    setIndexDraft(String(parameters.sampleIndex));
    setIndexError(null);
  }, [parameters.sampleIndex]);

  const isDefault =
    parameters.weight === DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS.weight &&
    parameters.sampleIndex === DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS.sampleIndex;

  const handleWeightChange = (rawValue: string) => {
    const parsed = Number.parseFloat(rawValue);
    if (!Number.isFinite(parsed)) {
      return;
    }
    const { min, max } = DISCRETE_UNIT_SAMPLE_LIMITS.weight;
    const clamped = Math.min(max, Math.max(min, parsed));
    onChange({ ...parameters, weight: clamped });
  };

  const handleIndexSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = indexDraft.trim();
    if (!/^[+-]?\d+$/.test(trimmed)) {
      setIndexError('Enter a valid integer sample index n₀.');
      return;
    }
    const parsed = Number(trimmed);
    const { min, max } = DISCRETE_UNIT_SAMPLE_LIMITS.sampleIndex;
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      setIndexError(`Sample index n₀ must be an integer between ${min} and ${max}.`);
      return;
    }
    setIndexError(null);
    onChange({ ...parameters, sampleIndex: parsed });
  };

  return (
    <div className="lab-controls-block">
      <div className="lab-controls-header">
        <h3 className="lab-info-heading">Discrete Unit Sample</h3>
        <button
          type="button"
          className="lab-reset-btn"
          onClick={onReset}
          disabled={isDefault}
          aria-label="Reset discrete unit sample parameters"
        >
          <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Reset δ[n]</span>
        </button>
      </div>

      <p className="lab-control-hint">
        Separate discrete sequence <strong>x[n] = K δ[n − n₀]</strong>. Its integer index n₀ is
        independent of the continuous-time Dirac location t₀.
      </p>

      <div className="lab-slider-list">
        <div className="lab-slider-group">
          <div className="lab-slider-label-row">
            <label htmlFor="discrete-unit-weight" className="lab-slider-label">
              <span>Sample Weight</span>
              <span className="lab-slider-symbol">K</span>
            </label>
            <output htmlFor="discrete-unit-weight" className="lab-slider-value">
              {parameters.weight > 0 ? '+' : ''}
              {parameters.weight.toFixed(1)}
            </output>
          </div>
          <input
            id="discrete-unit-weight"
            type="range"
            className="lab-range-input"
            aria-label="Discrete unit sample weight K"
            min={DISCRETE_UNIT_SAMPLE_LIMITS.weight.min}
            max={DISCRETE_UNIT_SAMPLE_LIMITS.weight.max}
            step={DISCRETE_UNIT_SAMPLE_LIMITS.weight.step}
            value={parameters.weight}
            onChange={(event) => handleWeightChange(event.target.value)}
          />
          <div className="lab-slider-bounds" aria-hidden="true">
            <span>{DISCRETE_UNIT_SAMPLE_LIMITS.weight.min}</span>
            <span>+{DISCRETE_UNIT_SAMPLE_LIMITS.weight.max}</span>
          </div>
        </div>

        <form className="lab-discrete-index-form" onSubmit={handleIndexSubmit} noValidate>
          <div className="lab-timerange-field">
            <label htmlFor="discrete-unit-index" className="lab-timerange-label">
              Integer Index <span className="lab-slider-symbol">n₀</span>
            </label>
            <input
              id="discrete-unit-index"
              type="number"
              step={1}
              inputMode="numeric"
              className={`lab-number-input${indexError ? ' is-invalid' : ''}`}
              value={indexDraft}
              onChange={(event) => {
                setIndexDraft(event.target.value);
                if (indexError) {
                  setIndexError(null);
                }
              }}
              aria-invalid={indexError ? true : undefined}
              aria-describedby={indexError ? 'discrete-unit-index-error' : undefined}
            />
          </div>
          <button type="submit" className="lab-apply-btn">
            Set n₀
          </button>
        </form>

        {indexError ? (
          <p id="discrete-unit-index-error" className="lab-validation-error" role="alert">
            {indexError}
          </p>
        ) : null}
      </div>
    </div>
  );
}
