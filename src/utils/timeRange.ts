/**
 * Time-window validation, preset definitions, defaults, and per-family
 * state helpers for the SignalScope Signal Generator laboratory.
 *
 * Pure TypeScript module with zero React, DOM, or browser API dependencies.
 */

import type { TimeRange } from '../logic/plotData.ts';
import type { SignalFamily } from './nonPeriodicDisplay.ts';

/** Minimum permitted time bound (seconds). */
export const TIME_RANGE_MIN_SECONDS = -20;

/** Maximum permitted time bound (seconds). */
export const TIME_RANGE_MAX_SECONDS = 20;

/** Minimum permitted visible interval duration (seconds). */
export const TIME_RANGE_MIN_DURATION_SECONDS = 0.01;

/** Default time window (seconds) for the periodic signal family. */
export const DEFAULT_PERIODIC_TIME_RANGE: Readonly<TimeRange> = {
  startTime: 0,
  endTime: 2,
};

/** Default time window (seconds) for the non-periodic signal family. */
export const DEFAULT_NON_PERIODIC_TIME_RANGE: Readonly<TimeRange> = {
  startTime: -2,
  endTime: 2,
};

export interface TimeRangePreset {
  id: string;
  label: string;
  ariaLabel: string;
  timeRange: Readonly<TimeRange>;
}

/** Compact time-window presets offered in TimeRangeControls. */
export const TIME_RANGE_PRESETS: readonly TimeRangePreset[] = [
  {
    id: 'zero-to-two',
    label: '0 to 2 s',
    ariaLabel: 'Set time window from 0 to 2 seconds',
    timeRange: { startTime: 0, endTime: 2 },
  },
  {
    id: 'neg-two-to-two',
    label: '−2 to +2 s',
    ariaLabel: 'Set time window from minus 2 to plus 2 seconds',
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'neg-one-to-one',
    label: '−1 to +1 s',
    ariaLabel: 'Set time window from minus 1 to plus 1 seconds',
    timeRange: { startTime: -1, endTime: 1 },
  },
  {
    id: 'zero-to-five',
    label: '0 to 5 s',
    ariaLabel: 'Set time window from 0 to 5 seconds',
    timeRange: { startTime: 0, endTime: 5 },
  },
];

export type TimeRangeValidationResult =
  | { valid: true; timeRange: TimeRange }
  | { valid: false; error: string };

/** Independent time-range state retained for each signal family. */
export interface FamilyTimeRanges {
  periodic: TimeRange;
  'non-periodic': TimeRange;
}

const FLOATING_POINT_EPSILON = 1e-12;

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < FLOATING_POINT_EPSILON ? 0 : value;
}

/** Returns a fresh copy of the default time window for the requested family. */
export function getDefaultTimeRangeForFamily(family: SignalFamily): TimeRange {
  const source =
    family === 'periodic' ? DEFAULT_PERIODIC_TIME_RANGE : DEFAULT_NON_PERIODIC_TIME_RANGE;
  return { startTime: source.startTime, endTime: source.endTime };
}

/** Creates the initial independent time-window map for both signal families. */
export function createInitialFamilyTimeRanges(): FamilyTimeRanges {
  return {
    periodic: getDefaultTimeRangeForFamily('periodic'),
    'non-periodic': getDefaultTimeRangeForFamily('non-periodic'),
  };
}

/** Returns an updated copy of family time windows without altering the other family. */
export function updateFamilyTimeRange(
  current: FamilyTimeRanges,
  family: SignalFamily,
  nextTimeRange: TimeRange,
): FamilyTimeRanges {
  const validation = validateTimeRange(nextTimeRange.startTime, nextTimeRange.endTime);
  if (!validation.valid) {
    return current;
  }

  if (areTimeRangesEqual(current[family], validation.timeRange)) {
    return current;
  }

  return {
    ...current,
    [family]: validation.timeRange,
  };
}

/** Resets only the specified family's time window back to its default. */
export function resetFamilyTimeRange(
  current: FamilyTimeRanges,
  family: SignalFamily,
): FamilyTimeRanges {
  return updateFamilyTimeRange(current, family, getDefaultTimeRangeForFamily(family));
}

/** Checks whether two time ranges match within floating-point tolerance. */
export function areTimeRangesEqual(a: TimeRange, b: TimeRange): boolean {
  return (
    Math.abs(a.startTime - b.startTime) <= FLOATING_POINT_EPSILON &&
    Math.abs(a.endTime - b.endTime) <= FLOATING_POINT_EPSILON
  );
}

/** Validates numeric start/end times against SignalScope's bounds and duration rules. */
export function validateTimeRange(startTime: number, endTime: number): TimeRangeValidationResult {
  if (!Number.isFinite(startTime)) {
    return { valid: false, error: 'Start time must be a finite number.' };
  }
  if (!Number.isFinite(endTime)) {
    return { valid: false, error: 'End time must be a finite number.' };
  }

  const normalizedStart = normalizeZero(startTime);
  const normalizedEnd = normalizeZero(endTime);

  if (normalizedStart < TIME_RANGE_MIN_SECONDS || normalizedStart > TIME_RANGE_MAX_SECONDS) {
    return {
      valid: false,
      error: `Start time must be between ${TIME_RANGE_MIN_SECONDS} and ${TIME_RANGE_MAX_SECONDS} seconds.`,
    };
  }
  if (normalizedEnd < TIME_RANGE_MIN_SECONDS || normalizedEnd > TIME_RANGE_MAX_SECONDS) {
    return {
      valid: false,
      error: `End time must be between ${TIME_RANGE_MIN_SECONDS} and ${TIME_RANGE_MAX_SECONDS} seconds.`,
    };
  }

  if (normalizedStart > normalizedEnd) {
    return { valid: false, error: 'Start time must be less than end time.' };
  }
  if (normalizedStart === normalizedEnd) {
    return { valid: false, error: 'Start time and end time cannot be equal.' };
  }

  const duration = normalizedEnd - normalizedStart;
  if (!Number.isFinite(duration)) {
    return { valid: false, error: 'Time interval duration must be finite.' };
  }
  if (duration + FLOATING_POINT_EPSILON < TIME_RANGE_MIN_DURATION_SECONDS) {
    return {
      valid: false,
      error: `Time interval must be at least ${TIME_RANGE_MIN_DURATION_SECONDS} seconds long.`,
    };
  }

  return {
    valid: true,
    timeRange: {
      startTime: normalizedStart,
      endTime: normalizedEnd,
    },
  };
}

/** Parses raw numeric input strings strictly (rejects empty strings and trailing garbage). */
export function parseAndValidateTimeRange(
  startInput: string,
  endInput: string,
): TimeRangeValidationResult {
  const trimmedStart = startInput.trim();
  const trimmedEnd = endInput.trim();

  if (trimmedStart.length === 0) {
    return { valid: false, error: 'Enter a start time value.' };
  }
  if (trimmedEnd.length === 0) {
    return { valid: false, error: 'Enter an end time value.' };
  }

  const numericPattern = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
  if (!numericPattern.test(trimmedStart)) {
    return { valid: false, error: 'Start time must be a valid finite number.' };
  }
  if (!numericPattern.test(trimmedEnd)) {
    return { valid: false, error: 'End time must be a valid finite number.' };
  }

  return validateTimeRange(Number(trimmedStart), Number(trimmedEnd));
}

/** Formats a numeric time bound cleanly for `<input type="number">` fields. */
export function formatTimeRangeInputValue(value: number): string {
  const clean = normalizeZero(value);
  return Number(clean.toFixed(6)).toString();
}

/** Formats a time range concisely for display (e.g., `0 to 2 s`). */
export function formatTimeRangeLabel(timeRange: TimeRange): string {
  const start = formatTimeRangeInputValue(timeRange.startTime);
  const end = formatTimeRangeInputValue(timeRange.endTime);
  return `${start} to ${end} s`;
}
