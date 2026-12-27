/**
 * SignalScope Mathematical Periodic Waveform Engine
 *
 * Implements five continuous-time periodic waveforms sharing the common form:
 *   x(t) = A * waveform(t) + D
 *
 * Supported waveform types:
 *   - sine:       A * sin(2πft + φ) + D
 *   - cosine:     A * cos(2πft + φ) + D
 *   - square:     +A + D for 0 ≤ u < 0.5, -A + D for 0.5 ≤ u < 1 (right-continuous)
 *   - triangular: A * (1 - 4 * |u - 0.5|) + D (continuous)
 *   - sawtooth:   A * (2 * u - 1) + D (rising, right-continuous reset at integer cycles)
 *
 * where u = fractionalPart(f * t + φ_deg / 360) is always normalized into [0, 1).
 *
 * Pure TypeScript module with zero React, DOM, or browser API dependencies.
 */

/** Minimum number of points required to draw a waveform segment. */
export const MIN_PLOT_POINTS = 2;

/** Upper bound on generated plotting points to guard against excessive memory use. */
export const MAX_PLOT_POINTS = 50_000;

/** Supported periodic waveform types in SignalScope. */
export type WaveformType = 'sine' | 'cosine' | 'square' | 'triangular' | 'sawtooth';

/** Ordered list of all supported periodic waveform types. */
export const WAVEFORM_TYPES: readonly WaveformType[] = [
  'sine',
  'cosine',
  'square',
  'triangular',
  'sawtooth',
];

const DEGREES_TO_RADIANS = Math.PI / 180;

/** Parameters defining a general sinusoidal waveform. */
export interface SineParameters {
  /** Peak deviation from the DC offset (may be positive, zero, or negative). */
  amplitude: number;
  /** Frequency in Hertz (cycles per second). Must be finite and non-negative. */
  frequency: number;
  /** Initial phase shift in degrees (converted internally to radians or cycles). */
  phaseDegrees: number;
  /** Constant vertical shift added to the waveform. */
  dcOffset: number;
}

/** Parameters defining any supported periodic waveform. */
export interface SignalParameters extends SineParameters {
  /** Waveform shape to evaluate. */
  waveformType: WaveformType;
}

/** A single (time, value) coordinate pair representing a signal value. */
export interface SignalPoint {
  /** Time coordinate in seconds. */
  time: number;
  /** Calculated signal amplitude at the given time. */
  value: number;
}

/** Runtime type guard for validating waveform type values. */
export function isWaveformType(value: unknown): value is WaveformType {
  return typeof value === 'string' && WAVEFORM_TYPES.includes(value as WaveformType);
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number. Received: ${value}`);
  }
}

function assertValidWaveformType(waveformType: unknown): asserts waveformType is WaveformType {
  if (!isWaveformType(waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }
}

function validateSineParameters(parameters: SineParameters): void {
  assertFiniteNumber(parameters.amplitude, 'Amplitude');
  assertFiniteNumber(parameters.frequency, 'Frequency');
  if (parameters.frequency < 0) {
    throw new RangeError(`Frequency must be non-negative. Received: ${parameters.frequency}`);
  }
  assertFiniteNumber(parameters.phaseDegrees, 'Phase (degrees)');
  assertFiniteNumber(parameters.dcOffset, 'DC offset');
}

/** @internal Validates periodic signal parameters once before tight evaluation loops. */
export function validateSignalParameters(parameters: SignalParameters): void {
  assertValidWaveformType(parameters.waveformType);
  validateSineParameters(parameters);
}

function computeCycleCount(time: number, frequency: number): number {
  const cycles = frequency * time;
  if (!Number.isFinite(cycles)) {
    throw new RangeError(`Cycle count overflowed for frequency=${frequency}, time=${time}.`);
  }
  return cycles;
}

function computeAngularArgument(time: number, parameters: SineParameters): number {
  const phaseRadians = parameters.phaseDegrees * DEGREES_TO_RADIANS;
  const cycles = computeCycleCount(time, parameters.frequency);
  const angularArgument = 2 * Math.PI * cycles + phaseRadians;
  if (!Number.isFinite(angularArgument)) {
    throw new RangeError(
      `Angular argument overflowed for frequency=${parameters.frequency}, time=${time}, phaseDegrees=${parameters.phaseDegrees}.`,
    );
  }
  return angularArgument;
}

/**
 * Computes the normalized fractional cycle position `u` strictly inside `[0, 1)`.
 * Handles negative timestamps cleanly and guards against rare IEEE-754 rounding
 * where a tiny negative fraction plus 1 rounds to 1.0.
 */
function computeNormalizedCycle(time: number, parameters: SineParameters): number {
  const cycles = computeCycleCount(time, parameters.frequency);
  const phaseCycles = parameters.phaseDegrees / 360;
  const totalCycles = cycles + phaseCycles;
  if (!Number.isFinite(totalCycles)) {
    throw new RangeError(
      `Normalized cycle count overflowed for frequency=${parameters.frequency}, time=${time}, phaseDegrees=${parameters.phaseDegrees}.`,
    );
  }

  const rawFraction = totalCycles % 1;
  let u = rawFraction < 0 ? rawFraction + 1 : rawFraction;
  if (u >= 1 || Object.is(u, -0)) {
    u = 0;
  }

  return u;
}

function computeUnitWaveformValue(time: number, parameters: SignalParameters): number {
  switch (parameters.waveformType) {
    case 'sine':
      return Math.sin(computeAngularArgument(time, parameters));
    case 'cosine':
      return Math.cos(computeAngularArgument(time, parameters));
    case 'square': {
      const u = computeNormalizedCycle(time, parameters);
      return u < 0.5 ? 1 : -1;
    }
    case 'triangular': {
      const u = computeNormalizedCycle(time, parameters);
      return 1 - 4 * Math.abs(u - 0.5);
    }
    case 'sawtooth': {
      const u = computeNormalizedCycle(time, parameters);
      return 2 * u - 1;
    }
    default: {
      const exhaustiveCheck: never = parameters.waveformType;
      throw new RangeError(`Unsupported waveform type: ${String(exhaustiveCheck)}.`);
    }
  }
}

/**
 * @internal Evaluates a periodic waveform assuming `time` is finite and
 * `parameters` have already passed `validateSignalParameters()`.
 */
export function evaluateValidatedSignalValue(time: number, parameters: SignalParameters): number {
  const unitValue = computeUnitWaveformValue(time, parameters);
  const value = parameters.amplitude * unitValue + parameters.dcOffset;
  if (!Number.isFinite(value)) {
    throw new RangeError(
      `Calculated signal value overflowed for waveformType=${parameters.waveformType}, amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset}.`,
    );
  }

  return value;
}

/**
 * Calculates the instantaneous amplitude of any supported periodic waveform at time `t`:
 *   x(t) = A * waveform(t) + D
 *
 * Phase is supplied in degrees and converted internally to radians (for sine/cosine)
 * or fractional cycles (for square/triangular/sawtooth).
 */
export function calculateSignalValue(time: number, parameters: SignalParameters): number {
  assertFiniteNumber(time, 'Time');
  validateSignalParameters(parameters);
  return evaluateValidatedSignalValue(time, parameters);
}

/**
 * Generates evenly spaced plotting coordinates across `[startTime, endTime]`
 * for any supported periodic waveform.
 *
 * Note: `pointCount` controls visual curve smoothness for rendering only.
 * It is NOT a physical sampling frequency (fs) for discrete-time or aliasing analysis.
 */
export function generateSignalPoints(
  parameters: SignalParameters,
  startTime: number,
  endTime: number,
  pointCount: number,
): SignalPoint[] {
  validateSignalParameters(parameters);
  assertFiniteNumber(startTime, 'Start time');
  assertFiniteNumber(endTime, 'End time');

  if (startTime > endTime) {
    throw new RangeError(
      `Start time (${startTime}) must not exceed end time (${endTime}).`,
    );
  }

  assertFiniteNumber(pointCount, 'Point count');
  if (!Number.isInteger(pointCount)) {
    throw new RangeError(`Point count must be an integer. Received: ${pointCount}`);
  }
  if (pointCount < MIN_PLOT_POINTS) {
    throw new RangeError(
      `Point count must be at least ${MIN_PLOT_POINTS}. Received: ${pointCount}`,
    );
  }
  if (pointCount > MAX_PLOT_POINTS) {
    throw new RangeError(
      `Point count must not exceed ${MAX_PLOT_POINTS}. Received: ${pointCount}`,
    );
  }

  const duration = endTime - startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Time interval duration overflowed for startTime=${startTime}, endTime=${endTime}.`,
    );
  }

  const intervals = pointCount - 1;
  const points: SignalPoint[] = new Array<SignalPoint>(pointCount);

  for (let index = 0; index < pointCount; index++) {
    // Use a normalized ratio in [0, 1] so large durations do not overflow
    // via `duration * index`, and pin both endpoints directly to avoid drift.
    let time: number;
    if (startTime === endTime || index === 0) {
      time = startTime;
    } else if (index === intervals) {
      time = endTime;
    } else {
      const ratio = index / intervals;
      time = startTime + ratio * duration;
    }

    const value = evaluateValidatedSignalValue(time, parameters);
    points[index] = { time, value };
  }

  return points;
}

/**
 * Backwards-compatible wrapper that calculates a sine wave value at time `t`:
 *   x(t) = A * sin(2 * pi * f * t + phi) + D
 */
export function calculateSineValue(time: number, parameters: SineParameters): number {
  return calculateSignalValue(time, {
    ...parameters,
    waveformType: 'sine',
  });
}

/**
 * Backwards-compatible wrapper that generates evenly spaced sine-wave points
 * across `[startTime, endTime]`.
 */
export function generateSinePoints(
  parameters: SineParameters,
  startTime: number,
  endTime: number,
  pointCount: number,
): SignalPoint[] {
  return generateSignalPoints(
    {
      ...parameters,
      waveformType: 'sine',
    },
    startTime,
    endTime,
    pointCount,
  );
}
