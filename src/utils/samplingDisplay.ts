/**
 * Display, validation, adapter, and pure state helpers for Phase 3
 * Continuous-Time & Discrete-Time visualization modes.
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js dependencies.
 */

import {
  DEFAULT_SAMPLING_FREQUENCY_HZ,
  MAX_SAMPLING_FREQUENCY_HZ,
  MIN_SAMPLING_FREQUENCY_HZ,
  SAMPLING_FREQUENCY_STEP_HZ,
  type ContinuousSignalSource,
  type DiscreteIndexRange,
  type DiscreteUnitSampleParameters,
} from '../logic/discreteTime.ts';
import type { NonPeriodicSignalParameters } from '../logic/nonPeriodicSignals.ts';
import type { SignalParameters } from '../logic/waveforms.ts';
import type { SignalFamily } from './nonPeriodicDisplay.ts';

/** Supported laboratory visualization modes. */
export type RepresentationMode = 'continuous' | 'discrete' | 'compare';

/** Ordered list of representation modes. */
export const REPRESENTATION_MODES: readonly RepresentationMode[] = [
  'continuous',
  'discrete',
  'compare',
];

export const SAMPLING_FREQUENCY_LIMITS = {
  min: MIN_SAMPLING_FREQUENCY_HZ,
  max: MAX_SAMPLING_FREQUENCY_HZ,
  step: SAMPLING_FREQUENCY_STEP_HZ,
} as const;

/** Independent controls bounds for the discrete-time unit sample x[n] = K δ[n - n0]. */
export const DISCRETE_UNIT_SAMPLE_LIMITS = {
  weight: { min: -5, max: 5, step: 0.1 },
  sampleIndex: { min: -50, max: 50, step: 1 },
} as const;

/** Default discrete-time unit sample sequence: x[n] = 1 δ[n]. */
export const DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS: Readonly<DiscreteUnitSampleParameters> = {
  signalType: 'discrete-unit-sample',
  weight: 1,
  sampleIndex: 0,
};

export type SamplingFrequencyValidationResult =
  | { valid: true; samplingFrequency: number }
  | { valid: false; error: string };

/** Minimal representation/sampling state slice for unit-testable transitions. */
export interface RepresentationState {
  representationMode: RepresentationMode;
  samplingFrequency: number;
  discreteUnitSampleParameters: DiscreteUnitSampleParameters;
}

const NUMERIC_PATTERN = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

/** Creates default Phase 3 visualization state. */
export function createInitialRepresentationState(): RepresentationState {
  return {
    representationMode: 'continuous',
    samplingFrequency: DEFAULT_SAMPLING_FREQUENCY_HZ,
    discreteUnitSampleParameters: { ...DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS },
  };
}

/** Updates representation mode without altering sampling frequency or unit-sample settings. */
export function updateRepresentationMode(
  current: RepresentationState,
  nextMode: RepresentationMode,
): RepresentationState {
  if (current.representationMode === nextMode) {
    return current;
  }
  return {
    ...current,
    representationMode: nextMode,
  };
}

/** Updates sampling frequency only when valid, preserving mode and signal state. */
export function updateSamplingFrequency(
  current: RepresentationState,
  nextFrequency: number,
): RepresentationState {
  const result = validateSamplingFrequency(nextFrequency);
  if (!result.valid || current.samplingFrequency === result.samplingFrequency) {
    return current;
  }
  return {
    ...current,
    samplingFrequency: result.samplingFrequency,
  };
}

/** Validates a numeric sampling frequency against SignalScope's allowed range. */
export function validateSamplingFrequency(
  samplingFrequency: number,
): SamplingFrequencyValidationResult {
  if (!Number.isFinite(samplingFrequency)) {
    return { valid: false, error: 'Sampling frequency must be a finite number.' };
  }
  if (samplingFrequency <= 0) {
    return { valid: false, error: 'Sampling frequency must be greater than 0 Hz.' };
  }
  if (samplingFrequency < MIN_SAMPLING_FREQUENCY_HZ) {
    return {
      valid: false,
      error: `Sampling frequency must be at least ${MIN_SAMPLING_FREQUENCY_HZ} Hz.`,
    };
  }
  if (samplingFrequency > MAX_SAMPLING_FREQUENCY_HZ) {
    return {
      valid: false,
      error: `Sampling frequency must not exceed ${MAX_SAMPLING_FREQUENCY_HZ} Hz.`,
    };
  }

  return {
    valid: true,
    samplingFrequency: normalizeZero(samplingFrequency),
  };
}

/** Strictly parses and validates a draft sampling frequency string from user input. */
export function parseAndValidateSamplingFrequency(
  rawInput: string,
): SamplingFrequencyValidationResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return { valid: false, error: 'Enter a sampling frequency value in Hz.' };
  }
  if (!NUMERIC_PATTERN.test(trimmed)) {
    return { valid: false, error: 'Sampling frequency must be a valid finite number.' };
  }
  return validateSamplingFrequency(Number(trimmed));
}

/**
 * Adapter converting the active laboratory signal into a `ContinuousSignalSource`
 * safe for pointwise discrete-time sampling.
 *
 * Returns `null` when the active signal is `'unit-impulse'`, ensuring the ideal
 * Dirac delta distribution is never passed into `generateDiscreteTimeSamples()`.
 */
export function buildContinuousSignalSource(
  family: SignalFamily,
  periodicParameters: SignalParameters,
  nonPeriodicParameters: NonPeriodicSignalParameters,
): ContinuousSignalSource | null {
  if (family === 'periodic') {
    return {
      family: 'periodic',
      parameters: periodicParameters,
    };
  }

  if (nonPeriodicParameters.signalType === 'unit-impulse') {
    return null;
  }

  return {
    family: 'non-periodic',
    parameters: nonPeriodicParameters,
  };
}

/** Formats sampling frequency cleanly for inputs and readouts (no trailing zeros). */
export function formatSamplingFrequencyValue(samplingFrequency: number): string {
  const clean = normalizeZero(samplingFrequency);
  return Number(clean.toFixed(4)).toString();
}

/** Formats sampling interval Ts = 1 / Fs cleanly in seconds. */
export function formatSamplingInterval(samplingInterval: number): string {
  const clean = normalizeZero(samplingInterval);
  if (clean < 0.01) {
    return `${clean.toFixed(5).replace(/\.?0+$/, '')} s`;
  }
  return `${clean.toFixed(4).replace(/\.?0+$/, '')} s`;
}

/** Formats sample index counts clearly for readouts and empty ranges. */
export function formatSampleCountLabel(indexRange: DiscreteIndexRange): string {
  if (indexRange.sampleCount === 0) {
    return '0 samples';
  }
  return indexRange.sampleCount === 1
    ? '1 sample'
    : `${indexRange.sampleCount.toLocaleString()} samples`;
}

/** Formats the discrete unit sample equation cleanly (e.g., `x[n] = 2 δ[n - 3]`). */
export function formatDiscreteUnitSampleEquation(parameters: DiscreteUnitSampleParameters): string {
  const weight = Number(normalizeZero(parameters.weight).toFixed(1)).toString();
  const n0 = normalizeZero(parameters.sampleIndex);
  const shifted = n0 === 0 ? 'n' : n0 > 0 ? `n - ${n0}` : `n + ${Math.abs(n0)}`;
  return `x[n] = ${weight} δ[${shifted}]`;
}
