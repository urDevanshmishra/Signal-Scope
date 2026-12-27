/**
 * SignalScope Discrete-Time Signal Engine
 *
 * Implements ideal pointwise sampling of ordinary continuous-time signals:
 *
 *   x[n] = xc(n / Fs),   Ts = 1 / Fs,   tn = n / Fs,   n ∈ ℤ
 *
 * Reuses the validated mathematical engine helpers from `waveforms.ts`
 * (periodic) and `nonPeriodicSignals.ts` (ordinary non-periodic) directly
 * as the single source of mathematical truth.
 *
 * IMPORTANT SEPARATION:
 *   - `MAX_DISCRETE_SAMPLES` (10,000) bounds a single discrete-time sequence.
 *     It is separate from `MAX_PLOT_POINTS` (50,000 continuous rendering points)
 *     and `MAX_TRANSITION_EVENTS` (5,000 chart discontinuity pairs).
 *   - `UnitImpulseParameters` (ideal Dirac delta distribution) is excluded at
 *     both compile time and runtime from ordinary sampling. Discrete unit samples
 *     use the separate model `x[n] = K δ[n - n0]` via `generateDiscreteUnitSampleData()`.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import {
  assertValidContinuousNonPeriodicParameters,
  evaluateValidatedNonPeriodicSignalValue,
  type ContinuousNonPeriodicParameters,
} from './nonPeriodicSignals.ts';
import type { TimeRange } from './plotData.ts';
import {
  evaluateValidatedSignalValue,
  validateSignalParameters,
  type SignalParameters,
} from './waveforms.ts';

/** Maximum number of discrete samples allowed in a single sequence. */
export const MAX_DISCRETE_SAMPLES = 10_000;

/** Default physical sampling frequency (Hz). */
export const DEFAULT_SAMPLING_FREQUENCY_HZ = 10;

/** Minimum allowed physical sampling frequency (Hz). */
export const MIN_SAMPLING_FREQUENCY_HZ = 0.1;

/**
 * Maximum allowed physical sampling frequency (Hz).
 * Bounded so even the maximum 40 s window (-20 to +20 s) stays safely within
 * MAX_DISCRETE_SAMPLES (40 * 200 + 1 = 8,001 <= 10,000).
 */
export const MAX_SAMPLING_FREQUENCY_HZ = 200;

/** Default numeric increment for sampling frequency input controls (Hz). */
export const SAMPLING_FREQUENCY_STEP_HZ = 0.1;

/** Quick-select sampling frequency presets (Hz). */
export const SAMPLING_FREQUENCY_PRESETS: readonly number[] = [2, 4, 10, 20, 50];

/** Discriminated union of ordinary finite-valued continuous-time sources valid for sampling. */
export type ContinuousSignalSource =
  | {
      family: 'periodic';
      parameters: SignalParameters;
    }
  | {
      family: 'non-periodic';
      parameters: ContinuousNonPeriodicParameters;
    };

/** Inclusive integer sample-index range falling inside a time window at Fs. */
export interface DiscreteIndexRange {
  /** Lowest included integer index n, or null when no sample falls in the window. */
  startIndex: number | null;
  /** Highest included integer index n, or null when no sample falls in the window. */
  endIndex: number | null;
  /** Total integer indices inside [startIndex, endIndex], or 0 when empty. */
  sampleCount: number;
}

/** Single sampled point keeping integer index n and continuous sample time t = n / Fs distinct. */
export interface DiscreteTimeSample {
  /** Integer sample index n. */
  index: number;
  /** Physical sample timestamp tn = n / Fs in seconds. */
  time: number;
  /** Signal amplitude x[n] = xc(n / Fs). */
  value: number;
}

/** Complete discrete-time sequence generated from a continuous-time source. */
export interface DiscreteTimeSignalData {
  samples: DiscreteTimeSample[];
  samplingFrequency: number;
  samplingInterval: number;
  timeRange: TimeRange;
  indexRange: DiscreteIndexRange;
}

/**
 * Separate mathematical model for the discrete-time unit sample:
 *   x[n] = K * δ[n - n0]
 *
 * This is a native discrete-time sequence — NOT obtained by sampling the
 * continuous-time Dirac delta distribution δ(t - t0).
 */
export interface DiscreteUnitSampleParameters {
  signalType: 'discrete-unit-sample';
  /** Finite sample weight K at n = n0 (may be positive, negative, or zero). */
  weight: number;
  /** Safe integer sample index n0 where the impulse occurs. */
  sampleIndex: number;
}

/** Single index/value pair of a discrete-time unit-sample sequence. */
export interface DiscreteUnitSamplePoint {
  index: number;
  value: number;
}

/** Generated discrete-time unit-sample sequence over an integer index range. */
export interface DiscreteUnitSampleData {
  signalType: 'discrete-unit-sample';
  parameters: DiscreteUnitSampleParameters;
  indexRange: DiscreteIndexRange;
  samples: DiscreteUnitSamplePoint[];
  /** True when n0 lies inside the provided indexRange. */
  impulseInRange: boolean;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-15 ? 0 : value;
}

function assertValidTimeRange(timeRange: TimeRange): void {
  if (!Number.isFinite(timeRange.startTime)) {
    throw new RangeError(`Start time must be finite. Received: ${timeRange.startTime}`);
  }
  if (!Number.isFinite(timeRange.endTime)) {
    throw new RangeError(`End time must be finite. Received: ${timeRange.endTime}`);
  }
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }
}

function assertValidSamplingFrequency(samplingFrequency: number): number {
  if (!Number.isFinite(samplingFrequency) || samplingFrequency <= 0) {
    throw new RangeError(
      `Sampling frequency must be a finite positive number. Received: ${samplingFrequency}`,
    );
  }

  const samplingInterval = 1 / samplingFrequency;
  if (!Number.isFinite(samplingInterval) || samplingInterval <= 0) {
    throw new RangeError(
      `Sampling interval Ts = 1/Fs is not representable as a finite positive number for Fs = ${samplingFrequency}.`,
    );
  }

  return samplingInterval;
}

function assertValidDiscreteIndexRange(indexRange: DiscreteIndexRange): void {
  const { startIndex, endIndex, sampleCount } = indexRange;
  if (startIndex === null && endIndex === null) {
    if (sampleCount !== 0) {
      throw new RangeError(
        `Empty discrete index range must have sampleCount = 0. Received: ${sampleCount}.`,
      );
    }
    return;
  }

  if (
    startIndex === null ||
    endIndex === null ||
    !Number.isSafeInteger(startIndex) ||
    !Number.isSafeInteger(endIndex)
  ) {
    throw new RangeError(
      `Discrete index bounds must both be safe integers or both null. Received: [${String(startIndex)}, ${String(endIndex)}].`,
    );
  }

  if (startIndex > endIndex) {
    throw new RangeError(
      `Discrete startIndex (${startIndex}) must not exceed endIndex (${endIndex}).`,
    );
  }

  const expectedCount = endIndex - startIndex + 1;
  if (!Number.isSafeInteger(expectedCount) || expectedCount !== sampleCount) {
    throw new RangeError(
      `Discrete sampleCount (${sampleCount}) does not match index span [${startIndex}, ${endIndex}].`,
    );
  }

  if (sampleCount > MAX_DISCRETE_SAMPLES) {
    throw new RangeError(
      `Discrete sample count (${sampleCount}) exceeds MAX_DISCRETE_SAMPLES (${MAX_DISCRETE_SAMPLES}). Reduce Fs or narrow the time window.`,
    );
  }
}

/**
 * Computes the inclusive integer sample-index range `[nStart, nEnd]` falling
 * inside `[timeRange.startTime, timeRange.endTime]` at sampling frequency `Fs`:
 *
 *   nStart = ceil(startTime * Fs)
 *   nEnd   = floor(endTime * Fs)
 *
 * Applies a small scale-aware tolerance so exact theoretical integer instants
 * such as `0.29 * 100 = 28.999999999999996` are not lost to binary64 rounding,
 * while genuinely out-of-range instants stay excluded.
 */
export function getDiscreteIndexRange(
  timeRange: TimeRange,
  samplingFrequency: number,
): DiscreteIndexRange {
  assertValidTimeRange(timeRange);
  assertValidSamplingFrequency(samplingFrequency);

  const startProduct = timeRange.startTime * samplingFrequency;
  const endProduct = timeRange.endTime * samplingFrequency;
  if (!Number.isFinite(startProduct) || !Number.isFinite(endProduct)) {
    throw new RangeError(
      `Time × samplingFrequency overflowed for [${timeRange.startTime}, ${timeRange.endTime}] s at Fs = ${samplingFrequency} Hz.`,
    );
  }

  const startTolerance = Math.max(1, Math.abs(startProduct)) * 1e-12;
  const endTolerance = Math.max(1, Math.abs(endProduct)) * 1e-12;

  const rawStart = Math.ceil(startProduct - startTolerance);
  const rawEnd = Math.floor(endProduct + endTolerance);

  if (!Number.isSafeInteger(rawStart) || !Number.isSafeInteger(rawEnd)) {
    throw new RangeError(
      `Calculated sample index range [${rawStart}, ${rawEnd}] exceeds JavaScript safe integer bounds.`,
    );
  }

  const startIndex = normalizeZero(rawStart);
  const endIndex = normalizeZero(rawEnd);

  if (startIndex > endIndex) {
    return {
      startIndex: null,
      endIndex: null,
      sampleCount: 0,
    };
  }

  const sampleCount = endIndex - startIndex + 1;
  if (!Number.isSafeInteger(sampleCount)) {
    throw new RangeError(
      `Discrete sample count overflowed safe integer bounds for [${startIndex}, ${endIndex}].`,
    );
  }
  if (sampleCount > MAX_DISCRETE_SAMPLES) {
    throw new RangeError(
      `Required discrete sample count (${sampleCount}) exceeds MAX_DISCRETE_SAMPLES (${MAX_DISCRETE_SAMPLES}). Reduce Fs or narrow the time window.`,
    );
  }

  return {
    startIndex,
    endIndex,
    sampleCount,
  };
}

/**
 * Generates an integer-indexed discrete-time sequence `x[n] = xc(n / Fs)` over
 * `[timeRange.startTime, timeRange.endTime]` by evaluating the existing
 * continuous-time mathematical engine at every included sample timestamp.
 *
 * Never accepts `UnitImpulseParameters` (ideal Dirac delta).
 */
export function generateDiscreteTimeSamples(
  source: ContinuousSignalSource,
  samplingFrequency: number,
  timeRange: TimeRange,
): DiscreteTimeSignalData {
  assertValidTimeRange(timeRange);
  const samplingInterval = assertValidSamplingFrequency(samplingFrequency);
  const indexRange = getDiscreteIndexRange(timeRange, samplingFrequency);

  if (
    indexRange.startIndex === null ||
    indexRange.endIndex === null ||
    indexRange.sampleCount === 0
  ) {
    return {
      samples: [],
      samplingFrequency,
      samplingInterval,
      timeRange: {
        startTime: timeRange.startTime,
        endTime: timeRange.endTime,
      },
      indexRange,
    };
  }

  if (source.family === 'periodic') {
    validateSignalParameters(source.parameters);
  } else if (source.family === 'non-periodic') {
    assertValidContinuousNonPeriodicParameters(source.parameters);
  } else {
    const invalidFamily = (source as { family?: unknown }).family;
    throw new RangeError(`Unsupported continuous signal source family: ${String(invalidFamily)}.`);
  }

  const samples: DiscreteTimeSample[] = new Array<DiscreteTimeSample>(indexRange.sampleCount);
  let previousTime = Number.NEGATIVE_INFINITY;

  for (let offset = 0; offset < indexRange.sampleCount; offset++) {
    const index = normalizeZero(indexRange.startIndex + offset);
    const time = normalizeZero(index / samplingFrequency);

    if (!Number.isFinite(time)) {
      throw new RangeError(
        `Sample timestamp overflowed at index n = ${index}, Fs = ${samplingFrequency} Hz.`,
      );
    }

    if (offset > 0 && time <= previousTime) {
      throw new RangeError(
        `Distinct sample indices (${index - 1}, ${index}) collapsed to indistinguishable timestamps at Fs = ${samplingFrequency} Hz.`,
      );
    }
    previousTime = time;

    const value =
      source.family === 'periodic'
        ? evaluateValidatedSignalValue(time, source.parameters)
        : evaluateValidatedNonPeriodicSignalValue(time, source.parameters);
    if (!Number.isFinite(value)) {
      throw new RangeError(`Sample value is non-finite at index n = ${index}, t = ${time} s.`);
    }

    samples[offset] = {
      index,
      time,
      value,
    };
  }

  return {
    samples,
    samplingFrequency,
    samplingInterval,
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    indexRange,
  };
}

/**
 * Generates the discrete-time unit-sample sequence:
 *
 *   x[n] = K δ[n - n0]  (K at n = n0, 0 at all other included integer indices)
 *
 * Structurally separate from the continuous-time Dirac delta impulse.
 */
export function generateDiscreteUnitSampleData(
  parameters: DiscreteUnitSampleParameters,
  indexRange: DiscreteIndexRange,
): DiscreteUnitSampleData {
  if (parameters.signalType !== 'discrete-unit-sample') {
    throw new RangeError(
      `Expected signalType 'discrete-unit-sample'. Received: ${String((parameters as { signalType?: unknown }).signalType)}.`,
    );
  }
  if (!Number.isFinite(parameters.weight)) {
    throw new RangeError(
      `Discrete unit sample weight K must be finite. Received: ${parameters.weight}`,
    );
  }
  if (!Number.isSafeInteger(parameters.sampleIndex)) {
    throw new RangeError(
      `Discrete unit sample index n0 must be a safe integer. Received: ${parameters.sampleIndex}`,
    );
  }

  assertValidDiscreteIndexRange(indexRange);

  const normalizedParams: DiscreteUnitSampleParameters = {
    signalType: 'discrete-unit-sample',
    weight: normalizeZero(parameters.weight),
    sampleIndex: normalizeZero(parameters.sampleIndex),
  };

  if (
    indexRange.startIndex === null ||
    indexRange.endIndex === null ||
    indexRange.sampleCount === 0
  ) {
    return {
      signalType: 'discrete-unit-sample',
      parameters: normalizedParams,
      indexRange: {
        startIndex: null,
        endIndex: null,
        sampleCount: 0,
      },
      samples: [],
      impulseInRange: false,
    };
  }

  const samples: DiscreteUnitSamplePoint[] = new Array<DiscreteUnitSamplePoint>(
    indexRange.sampleCount,
  );
  let impulseInRange = false;

  for (let offset = 0; offset < indexRange.sampleCount; offset++) {
    const index = normalizeZero(indexRange.startIndex + offset);
    const isImpulse = index === normalizedParams.sampleIndex;
    if (isImpulse) {
      impulseInRange = true;
    }
    samples[offset] = {
      index,
      value: isImpulse ? normalizedParams.weight : 0,
    };
  }

  return {
    signalType: 'discrete-unit-sample',
    parameters: normalizedParams,
    indexRange: {
      startIndex: indexRange.startIndex,
      endIndex: indexRange.endIndex,
      sampleCount: indexRange.sampleCount,
    },
    samples,
    impulseInRange,
  };
}
