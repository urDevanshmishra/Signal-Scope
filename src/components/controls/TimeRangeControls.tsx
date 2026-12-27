import { useEffect, useState, type FormEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import type { TimeRange } from '../../logic/plotData';
import {
  TIME_RANGE_MAX_SECONDS,
  TIME_RANGE_MIN_DURATION_SECONDS,
  TIME_RANGE_MIN_SECONDS,
  TIME_RANGE_PRESETS,
  areTimeRangesEqual,
  formatTimeRangeInputValue,
  parseAndValidateTimeRange,
} from '../../utils/timeRange';

export interface TimeRangeControlsProps {
  timeRange: TimeRange;
  defaultTimeRange: TimeRange;
  onApply: (nextRange: TimeRange) => void;
  onReset?: () => void;
}

export function TimeRangeControls({
  timeRange,
  defaultTimeRange,
  onApply,
  onReset,
}: TimeRangeControlsProps) {
  const [startDraft, setStartDraft] = useState<string>(() =>
    formatTimeRangeInputValue(timeRange.startTime),
  );
  const [endDraft, setEndDraft] = useState<string>(() =>
    formatTimeRangeInputValue(timeRange.endTime),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  // Sync draft text when active range changes externally (family switch, preset, reset).
  useEffect(() => {
    setStartDraft(formatTimeRangeInputValue(timeRange.startTime));
    setEndDraft(formatTimeRangeInputValue(timeRange.endTime));
    setValidationError(null);
  }, [timeRange.startTime, timeRange.endTime]);

  const isDefault = areTimeRangesEqual(timeRange, defaultTimeRange);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = parseAndValidateTimeRange(startDraft, endDraft);
    if (!result.valid) {
      setValidationError(result.error);
      return;
    }

    setValidationError(null);
    onApply(result.timeRange);
  };

  const handlePresetClick = (presetRange: TimeRange) => {
    setStartDraft(formatTimeRangeInputValue(presetRange.startTime));
    setEndDraft(formatTimeRangeInputValue(presetRange.endTime));
    setValidationError(null);
    onApply({ startTime: presetRange.startTime, endTime: presetRange.endTime });
  };

  const handleResetClick = () => {
    setStartDraft(formatTimeRangeInputValue(defaultTimeRange.startTime));
    setEndDraft(formatTimeRangeInputValue(defaultTimeRange.endTime));
    setValidationError(null);
    if (onReset) {
      onReset();
    } else {
      onApply({ startTime: defaultTimeRange.startTime, endTime: defaultTimeRange.endTime });
    }
  };

  return (
    <section className="lab-timerange-card lab-timerange-compact" aria-labelledby="time-range-heading">
      <div className="lab-timerange-compact-row">
        <form className="lab-timerange-form lab-timerange-form-compact" onSubmit={handleSubmit} noValidate>
          <span
            id="time-range-heading"
            className="lab-selector-label lab-timerange-inline-title"
            title={`Allowed: ${TIME_RANGE_MIN_SECONDS} to +${TIME_RANGE_MAX_SECONDS} s · min span ${TIME_RANGE_MIN_DURATION_SECONDS} s`}
          >
            Window (s)
          </span>

          <div className="lab-timerange-field lab-timerange-field-compact">
            <label htmlFor="time-range-start" className="lab-timerange-label-inline">
              Start
            </label>
            <input
              id="time-range-start"
              type="number"
              step="any"
              inputMode="decimal"
              aria-label="Start time in seconds"
              className={`lab-number-input lab-number-input-compact${validationError ? ' is-invalid' : ''}`}
              value={startDraft}
              onChange={(event) => {
                setStartDraft(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              aria-invalid={validationError ? true : undefined}
              aria-describedby={validationError ? 'time-range-error' : undefined}
            />
          </div>

          <div className="lab-timerange-field lab-timerange-field-compact">
            <label htmlFor="time-range-end" className="lab-timerange-label-inline">
              End
            </label>
            <input
              id="time-range-end"
              type="number"
              step="any"
              inputMode="decimal"
              aria-label="End time in seconds"
              className={`lab-number-input lab-number-input-compact${validationError ? ' is-invalid' : ''}`}
              value={endDraft}
              onChange={(event) => {
                setEndDraft(event.target.value);
                if (validationError) {
                  setValidationError(null);
                }
              }}
              aria-invalid={validationError ? true : undefined}
              aria-describedby={validationError ? 'time-range-error' : undefined}
            />
          </div>

          <button type="submit" className="lab-apply-btn lab-apply-btn-compact">
            Apply
          </button>

          <button
            type="button"
            className="lab-reset-btn lab-reset-btn-compact"
            onClick={handleResetClick}
            disabled={isDefault}
            aria-label="Reset time window to default"
            title="Reset time window to default"
          >
            <RotateCcw size={13} strokeWidth={2.2} aria-hidden="true" />
            <span className="lab-reset-label">Reset</span>
          </button>
        </form>

        <div className="lab-timerange-presets lab-timerange-presets-compact" role="group" aria-label="Time window presets">
          {TIME_RANGE_PRESETS.map((preset) => {
            const isActive = areTimeRangesEqual(timeRange, preset.timeRange);
            return (
              <button
                key={preset.id}
                type="button"
                className={`lab-preset-chip lab-preset-chip-compact${isActive ? ' is-active' : ''}`}
                aria-label={preset.ariaLabel}
                aria-pressed={isActive}
                onClick={() => handlePresetClick(preset.timeRange)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {validationError ? (
        <p id="time-range-error" className="lab-validation-error" role="alert">
          {validationError}
        </p>
      ) : null}
    </section>
  );
}
