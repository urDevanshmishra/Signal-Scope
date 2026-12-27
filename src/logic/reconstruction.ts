/**
 * SignalScope Windowed-Sinc Signal Reconstruction Engine
 *
 * Reconstructs a continuous-time estimate strictly from an existing discrete-time
 * sample sequence x[n] — never from the original continuous-time parameters:
 *
 *   Ideal Whittaker–Shannon formula:
 *     xr(t) = Σ_{n=-∞}^{∞} x[n] · sinc((t − n·Ts) / Ts)
 *
 *   Practical finite-window Lanczos-sinc approximation used here:
 *     L(u) = sinc(u) · sinc(u / a)   for |u| < a,   else 0
 *     xr(t) = Σ_{|n - (t-t0)/Ts| < a} x[n] · L((t − tn) / Ts)
 *
 * where sinc(u) = sin(πu) / (πu) (with sinc(0) = 1) and `a` is the half-window
 * radius in sample intervals (default 28).
 *
 * Performance:
 *   Evaluates only the bounded local neighborhood around each requested `t`
 *   (O(radius) per output point), never scanning the full sample array per point.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import type { DiscreteTimeSample } from './discreteTime.ts';
import type { TimeRange } from './plotData.ts';
import type { SignalPoint } from './waveforms.ts';

/** Default Lanczos half-window radius in sample intervals. */
export const DEFAULT_RECONSTRUCTION_RADIUS = 28;

/** Minimum allowed Lanczos half-window radius in sample intervals. */
export const MIN_RECONSTRUCTION_RADIUS = 4;

/** Maximum allowed Lanczos half-window radius in sample intervals. */
export const MAX_RECONSTRUCTION_RADIUS = 64;

/** Minimum number of output points required to form a reconstructed curve. */
export const MIN_RECONSTRUCTION_POINTS = 2;

/** Hard cap on output points to keep UI responsive on low-end hardware. */
export const MAX_RECONSTRUCTION_POINTS = 2_000;

/** Near-zero threshold on |πu| where the 4th-order Taylor polynomial achieves full double precision. */
const SINC_TAYLOR_THRESHOLD = 1e-4;

export interface GenerateReconstructionInput {
  /** Uniformly spaced, strictly time-ordered discrete samples produced by Phase 3. */
  samples: readonly DiscreteTimeSample[];
  /** Physical sampling interval Ts = 1 / Fs in seconds. */
  samplingInterval: number;
  /** Time range over which to evaluate the reconstructed curve. */
  timeRange: TimeRange;
  /** Number of output points to generate (integer in [2, MAX_RECONSTRUCTION_POINTS]). */
  pointCount: number;
  /** Optional Lanczos half-window radius in sample intervals (default 28). */
  radius?: number;
}

export interface ReconstructedSignalData {
  points: SignalPoint[];
  samplingInterval: number;
  radius: number;
  timeRange: TimeRange;
  /** Always true because only a finite sample window is available. */
  isApproximation: true;
  /** True when the requested range sits closer than `radius` samples to either edge of `samples`. */
  hasEdgeTruncation: boolean;
  sourceSampleCount: number;
}

function normalizedSinc(u: number): number {
  if (u === 0) {
    return 1;
  }
  const piU = Math.PI * u;
  if (Math.abs(piU) < SINC_TAYLOR_THRESHOLD) {
    const piU2 = piU * piU;
    return 1 - piU2 / 6 + (piU2 * piU2) / 120;
  }
  return Math.sin(piU) / piU;
}

/** Evaluates the Lanczos-windowed normalized sinc kernel L(u) for half-window radius `a`. */
export function lanczosKernel(u: number, radius: number): number {
  if (Math.abs(u) >= radius) {
    return 0;
  }
  if (u === 0) {
    return 1;
  }
  return normalizedSinc(u) * normalizedSinc(u / radius);
}

function assertValidRadius(radius: number): void {
  if (
    !Number.isFinite(radius) ||
    !Number.isInteger(radius) ||
    radius < MIN_RECONSTRUCTION_RADIUS ||
    radius > MAX_RECONSTRUCTION_RADIUS
  ) {
    throw new RangeError(
      `Reconstruction radius must be an integer between ${MIN_RECONSTRUCTION_RADIUS} and ${MAX_RECONSTRUCTION_RADIUS}. Received: ${radius}`,
    );
  }
}

function assertValidSamplingInterval(samplingInterval: number): void {
  if (!Number.isFinite(samplingInterval) || samplingInterval <= 0) {
    throw new RangeError(
      `Sampling interval Ts must be a finite positive number. Received: ${samplingInterval}`,
    );
  }
}

/**
 * Validates that a non-empty sample sequence is finite, strictly ordered in time,
 * and uniformly spaced according to `samplingInterval`.
 */
function validateUniformSamples(
  samples: readonly DiscreteTimeSample[],
  samplingInterval: number,
): void {
  if (samples.length === 0) {
    throw new RangeError('Cannot reconstruct from an empty discrete sample sequence.');
  }

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i]!;
    if (!Number.isSafeInteger(sample.index)) {
      throw new RangeError(
        `Sample at position ${i} has a non-safe-integer index: ${String(sample.index)}.`,
      );
    }
    if (!Number.isFinite(sample.time) || !Number.isFinite(sample.value)) {
      throw new RangeError(
        `Sample at position ${i} (n = ${sample.index}) contains non-finite time or value.`,
      );
    }

    if (i > 0) {
      const prev = samples[i - 1]!;
      const dt = sample.time - prev.time;
      if (dt <= 0) {
        throw new RangeError(
          `Discrete sample times must be strictly increasing (duplicate or unordered at position ${i}: ${prev.time} -> ${sample.time}).`,
        );
      }

      const indexStep = sample.index - prev.index;
      if (indexStep !== 1) {
        throw new RangeError(
          `Discrete samples must have consecutive unit index spacing (found ${prev.index} -> ${sample.index} at position ${i}).`,
        );
      }

      const spacingTolerance = Math.max(1e-9, samplingInterval * 1e-4);
      if (Math.abs(dt - samplingInterval) > spacingTolerance) {
        throw new RangeError(
          `Discrete samples are not uniformly spaced at Ts = ${samplingInterval} s (found Δt = ${dt} s at position ${i}).`,
        );
      }
    }
  }
}

/** Fast O(radius) local windowed-sinc evaluation assuming pre-validated uniform samples. */
function evaluateLocalLanczos(
  time: number,
  samples: readonly DiscreteTimeSample[],
  samplingInterval: number,
  radius: number,
): number {
  const firstTime = samples[0]!.time;
  const approxPosition = (time - firstTime) / samplingInterval;
  const startPos = Math.max(0, Math.floor(approxPosition) - radius);
  const endPos = Math.min(samples.length - 1, Math.ceil(approxPosition) + radius);

  if (startPos > endPos) {
    return 0;
  }

  let sum = 0;
  for (let pos = startPos; pos <= endPos; pos++) {
    const sample = samples[pos]!;
    const u = (time - sample.time) / samplingInterval;
    if (Math.abs(u) < radius) {
      sum += sample.value * lanczosKernel(u, radius);
    }
  }

  if (!Number.isFinite(sum)) {
    throw new RangeError(`Reconstructed amplitude overflowed at t = ${time} s.`);
  }
  return Object.is(sum, -0) ? 0 : sum;
}

/**
 * Reconstructs a single continuous-time estimate `xr(t)` from a uniform
 * discrete-time sample array using Lanczos-windowed sinc interpolation.
 *
 * Uses only the local sample neighborhood within `±radius * Ts` of `t`.
 */
export function reconstructValueAtTime(
  time: number,
  samples: readonly DiscreteTimeSample[],
  samplingInterval: number,
  radius: number = DEFAULT_RECONSTRUCTION_RADIUS,
): number {
  if (!Number.isFinite(time)) {
    throw new RangeError(`Time must be a finite number. Received: ${time}`);
  }
  assertValidSamplingInterval(samplingInterval);
  assertValidRadius(radius);
  validateUniformSamples(samples, samplingInterval);

  return evaluateLocalLanczos(time, samples, samplingInterval, radius);
}

/**
 * Generates uniformly spaced plotting points of the windowed-sinc reconstruction
 * approximation across `input.timeRange`.
 *
 * Returns an empty `points` array cleanly when `input.samples` is empty.
 */
export function generateReconstructedSignalPoints(
  input: GenerateReconstructionInput,
): ReconstructedSignalData {
  const { samples, samplingInterval, timeRange, pointCount } = input;
  const radius = input.radius ?? DEFAULT_RECONSTRUCTION_RADIUS;

  assertValidSamplingInterval(samplingInterval);
  assertValidRadius(radius);

  if (!Number.isFinite(timeRange.startTime) || !Number.isFinite(timeRange.endTime)) {
    throw new RangeError(
      `Reconstruction time range must be finite. Received: [${timeRange.startTime}, ${timeRange.endTime}].`,
    );
  }
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }

  if (!Number.isFinite(pointCount) || !Number.isInteger(pointCount)) {
    throw new RangeError(
      `Reconstruction point count must be an integer. Received: ${pointCount}`,
    );
  }
  if (pointCount < MIN_RECONSTRUCTION_POINTS) {
    throw new RangeError(
      `Reconstruction point count must be at least ${MIN_RECONSTRUCTION_POINTS}. Received: ${pointCount}`,
    );
  }
  if (pointCount > MAX_RECONSTRUCTION_POINTS) {
    throw new RangeError(
      `Reconstruction point count must not exceed ${MAX_RECONSTRUCTION_POINTS}. Received: ${pointCount}`,
    );
  }

  if (samples.length === 0) {
    return {
      points: [],
      samplingInterval,
      radius,
      timeRange: {
        startTime: timeRange.startTime,
        endTime: timeRange.endTime,
      },
      isApproximation: true,
      hasEdgeTruncation: true,
      sourceSampleCount: 0,
    };
  }

  validateUniformSamples(samples, samplingInterval);

  const duration = timeRange.endTime - timeRange.startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Reconstruction duration overflowed for [${timeRange.startTime}, ${timeRange.endTime}].`,
    );
  }

  const intervals = pointCount - 1;
  const points: SignalPoint[] = new Array<SignalPoint>(pointCount);

  for (let i = 0; i < pointCount; i++) {
    let time: number;
    if (timeRange.startTime === timeRange.endTime || i === 0) {
      time = timeRange.startTime;
    } else if (i === intervals) {
      time = timeRange.endTime;
    } else {
      time = timeRange.startTime + (i / intervals) * duration;
    }

    points[i] = {
      time,
      value: evaluateLocalLanczos(time, samples, samplingInterval, radius),
    };
  }

  const firstSampleTime = samples[0]!.time;
  const lastSampleTime = samples[samples.length - 1]!.time;
  const margin = radius * samplingInterval;
  const hasEdgeTruncation =
    timeRange.startTime - firstSampleTime < margin ||
    lastSampleTime - timeRange.endTime < margin;

  return {
    points,
    samplingInterval,
    radius,
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    isApproximation: true,
    hasEdgeTruncation,
    sourceSampleCount: samples.length,
  };
}
