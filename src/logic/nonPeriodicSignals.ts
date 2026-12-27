/**
 * SignalScope Non-Periodic & Elementary Mathematical Signal Engine
 *
 * Implements four finite-valued continuous-time signals via a discriminated
 * union (`ContinuousNonPeriodicParameters`) and keeps the Dirac delta impulse
 * (`UnitImpulseParameters`) structurally separate because it is a distribution,
 * not an ordinary finite-valued function:
 *
 *   - unit-step:    x(t) = A * u(t - t0) + D           (right-continuous at t0)
 *   - ramp:         x(t) = m * (t - t0) * u(t - t0) + D (continuous corner at t0)
 *   - exponential:  x(t) = A * exp(a * (t - tr)) + D   (two-sided time-shifted)
 *   - sinc:         x(t) = A * sinc(B * (t - tc)) + D  (normalized: sin(πz)/(πz))
 *   - unit-impulse: x(t) = K * δ(t - t0)               (separate plot representation)
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import { MAX_PLOT_POINTS, MIN_PLOT_POINTS, type SignalPoint } from './waveforms.ts';

/** Supported non-periodic and elementary signal types in SignalScope. */
export type NonPeriodicSignalType =
  | 'unit-step'
  | 'ramp'
  | 'exponential'
  | 'sinc'
  | 'unit-impulse';

/** Ordered list of all supported non-periodic signal types. */
export const NON_PERIODIC_SIGNAL_TYPES: readonly NonPeriodicSignalType[] = [
  'unit-step',
  'ramp',
  'exponential',
  'sinc',
  'unit-impulse',
];

/** Near-zero threshold on `|πz|` where the 4th-order Taylor expansion gives full double precision. */
const SINC_TAYLOR_THRESHOLD = 1e-4;

/** Parameters for a right-continuous unit-step signal: x(t) = A * u(t - t0) + D. */
export interface UnitStepParameters {
  signalType: 'unit-step';
  /** Step height added for t >= t0 (may be positive, zero, or negative). */
  amplitude: number;
  /** Transition timestamp t0 in seconds. */
  timeShift: number;
  /** Constant vertical baseline for t < t0. */
  dcOffset: number;
}

/** Parameters for a continuous causal ramp signal: x(t) = m * (t - t0) * u(t - t0) + D. */
export interface RampParameters {
  signalType: 'ramp';
  /** Rate of change in signal units per second (may be positive, negative, or zero). */
  slope: number;
  /** Corner timestamp t0 in seconds where the ramp begins. */
  timeShift: number;
  /** Constant vertical baseline for t <= t0. */
  dcOffset: number;
}

/**
 * Parameters for a two-sided time-shifted exponential signal:
 *   x(t) = A * exp(a * (t - tr)) + D
 *
 * Note: This model is intentionally NOT multiplied by u(t - tr).
 */
export interface ExponentialParameters {
  signalType: 'exponential';
  /** Signal deviation from dcOffset at the reference time (x(tr) = A + D). */
  amplitude: number;
  /** Exponent rate `a` in inverse seconds (s⁻¹). Positive grows, negative decays, zero is constant. */
  ratePerSecond: number;
  /** Reference timestamp `tr` in seconds where exp(a*(t - tr)) = 1. */
  referenceTime: number;
  /** Constant vertical shift added to the exponential. */
  dcOffset: number;
}

/** Parameters for a normalized sinc signal: x(t) = A * sinc(B * (t - tc)) + D. */
export interface SincParameters {
  signalType: 'sinc';
  /** Peak deviation from dcOffset at centerTime (x(tc) = A + D). */
  amplitude: number;
  /** Frequency-like scale factor B in Hertz (s⁻¹). Must be finite and non-negative. */
  scaleHz: number;
  /** Center timestamp `tc` in seconds where sinc reaches 1. */
  centerTime: number;
  /** Constant vertical shift added to the sinc signal. */
  dcOffset: number;
}

/**
 * Parameters for an ideal (or scaled) Dirac delta impulse: x(t) = K * δ(t - t0).
 *
 * Intentionally contains NO `amplitude` field because δ(t) is a distribution
 * defined by its integral (area K), not a finite instantaneous value.
 */
export interface UnitImpulseParameters {
  signalType: 'unit-impulse';
  /** Impulse strength / integral area K (1 for the standard unit impulse; may be signed or zero). */
  area: number;
  /** Location timestamp `t0` in seconds. */
  location: number;
}

/** Discriminated union of ordinary finite-valued non-periodic signals. */
export type ContinuousNonPeriodicParameters =
  | UnitStepParameters
  | RampParameters
  | ExponentialParameters
  | SincParameters;

/** Discriminated union of all non-periodic signals including the Dirac impulse. */
export type NonPeriodicSignalParameters = ContinuousNonPeriodicParameters | UnitImpulseParameters;

/** Runtime type guard for validating a `NonPeriodicSignalType`. */
export function isNonPeriodicSignalType(value: unknown): value is NonPeriodicSignalType {
  return (
    typeof value === 'string' &&
    NON_PERIODIC_SIGNAL_TYPES.includes(value as NonPeriodicSignalType)
  );
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number. Received: ${value}`);
  }
}

/** Validates any finite-valued non-periodic signal parameter object at runtime. */
export function assertValidContinuousNonPeriodicParameters(
  parameters: ContinuousNonPeriodicParameters,
): void {
  switch (parameters.signalType) {
    case 'unit-step':
      assertFiniteNumber(parameters.amplitude, 'Amplitude');
      assertFiniteNumber(parameters.timeShift, 'Time shift');
      assertFiniteNumber(parameters.dcOffset, 'DC offset');
      return;
    case 'ramp':
      assertFiniteNumber(parameters.slope, 'Slope');
      assertFiniteNumber(parameters.timeShift, 'Time shift');
      assertFiniteNumber(parameters.dcOffset, 'DC offset');
      return;
    case 'exponential':
      assertFiniteNumber(parameters.amplitude, 'Amplitude');
      assertFiniteNumber(parameters.ratePerSecond, 'Exponent rate (s⁻¹)');
      assertFiniteNumber(parameters.referenceTime, 'Reference time');
      assertFiniteNumber(parameters.dcOffset, 'DC offset');
      return;
    case 'sinc':
      assertFiniteNumber(parameters.amplitude, 'Amplitude');
      assertFiniteNumber(parameters.scaleHz, 'Sinc scale (Hz)');
      if (parameters.scaleHz < 0) {
        throw new RangeError(
          `Sinc scale (Hz) must be non-negative. Received: ${parameters.scaleHz}`,
        );
      }
      assertFiniteNumber(parameters.centerTime, 'Center time');
      assertFiniteNumber(parameters.dcOffset, 'DC offset');
      return;
    default: {
      const invalidType = (parameters as { signalType?: unknown }).signalType;
      throw new RangeError(
        `Unsupported continuous non-periodic signal type: ${String(invalidType)}. Unit impulses cannot be evaluated as finite scalar functions.`,
      );
    }
  }
}

/** Validates unit-impulse parameters (`area` and `location` must be finite). */
export function assertValidUnitImpulseParameters(parameters: UnitImpulseParameters): void {
  if (parameters.signalType !== 'unit-impulse') {
    throw new RangeError(
      `Expected signalType 'unit-impulse'. Received: ${String((parameters as { signalType?: unknown }).signalType)}.`,
    );
  }
  assertFiniteNumber(parameters.area, 'Impulse area');
  assertFiniteNumber(parameters.location, 'Impulse location');
}

function assertFiniteResult(value: number, context: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Calculated signal value overflowed for ${context}.`);
  }
  return value;
}

function evaluateUnitStep(time: number, parameters: UnitStepParameters): number {
  const highValue = assertFiniteResult(
    parameters.amplitude + parameters.dcOffset,
    `unit-step (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset})`,
  );
  // Right-continuous convention: u(0) = 1, so x(t0) = A + D.
  return time >= parameters.timeShift ? highValue : parameters.dcOffset;
}

function evaluateRamp(time: number, parameters: RampParameters): number {
  if (time < parameters.timeShift) {
    return parameters.dcOffset;
  }

  const delta = time - parameters.timeShift;
  if (!Number.isFinite(delta)) {
    throw new RangeError(
      `Time difference overflowed for ramp (time=${time}, timeShift=${parameters.timeShift}).`,
    );
  }

  const scaled = parameters.slope * delta;
  if (!Number.isFinite(scaled)) {
    throw new RangeError(
      `Ramp product overflowed (slope=${parameters.slope}, delta=${delta}).`,
    );
  }

  return assertFiniteResult(
    scaled + parameters.dcOffset,
    `ramp (slope=${parameters.slope}, dcOffset=${parameters.dcOffset})`,
  );
}

function evaluateExponential(time: number, parameters: ExponentialParameters): number {
  const delta = time - parameters.referenceTime;
  if (!Number.isFinite(delta)) {
    throw new RangeError(
      `Time difference overflowed for exponential (time=${time}, referenceTime=${parameters.referenceTime}).`,
    );
  }

  const exponent = parameters.ratePerSecond * delta;
  if (!Number.isFinite(exponent)) {
    throw new RangeError(
      `Exponent overflowed for exponential (ratePerSecond=${parameters.ratePerSecond}, delta=${delta}).`,
    );
  }

  // Normal underflow (e.g., Math.exp(-1000) === 0) is valid; overflow to Infinity throws.
  const expValue = Math.exp(exponent);
  if (!Number.isFinite(expValue)) {
    throw new RangeError(
      `Math.exp() overflowed for exponent=${exponent} (ratePerSecond=${parameters.ratePerSecond}, time=${time}, referenceTime=${parameters.referenceTime}).`,
    );
  }

  const scaled = parameters.amplitude * expValue;
  if (!Number.isFinite(scaled)) {
    throw new RangeError(
      `Exponential amplitude scaling overflowed (amplitude=${parameters.amplitude}, expValue=${expValue}).`,
    );
  }

  return assertFiniteResult(
    scaled + parameters.dcOffset,
    `exponential (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset})`,
  );
}

function evaluateNormalizedSinc(time: number, parameters: SincParameters): number {
  if (parameters.scaleHz === 0) {
    return assertFiniteResult(
      parameters.amplitude + parameters.dcOffset,
      `sinc with scaleHz=0 (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset})`,
    );
  }

  const delta = time - parameters.centerTime;
  if (!Number.isFinite(delta)) {
    throw new RangeError(
      `Time difference overflowed for sinc (time=${time}, centerTime=${parameters.centerTime}).`,
    );
  }

  const z = parameters.scaleHz * delta;
  if (!Number.isFinite(z)) {
    throw new RangeError(
      `Normalized sinc argument overflowed (scaleHz=${parameters.scaleHz}, delta=${delta}).`,
    );
  }

  let sincValue: number;
  if (z === 0) {
    sincValue = 1;
  } else {
    const piZ = Math.PI * z;
    if (!Number.isFinite(piZ)) {
      throw new RangeError(
        `Angular sinc argument πz overflowed (scaleHz=${parameters.scaleHz}, delta=${delta}).`,
      );
    }

    if (Math.abs(piZ) < SINC_TAYLOR_THRESHOLD) {
      // Avoid division by near-zero using sinc(z) ≈ 1 - (πz)²/6 + (πz)⁴/120.
      const piZ2 = piZ * piZ;
      sincValue = 1 - piZ2 / 6 + (piZ2 * piZ2) / 120;
    } else {
      sincValue = Math.sin(piZ) / piZ;
    }
  }

  const scaled = parameters.amplitude * sincValue;
  if (!Number.isFinite(scaled)) {
    throw new RangeError(
      `Sinc amplitude scaling overflowed (amplitude=${parameters.amplitude}, sincValue=${sincValue}).`,
    );
  }

  return assertFiniteResult(
    scaled + parameters.dcOffset,
    `sinc (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset})`,
  );
}

/**
 * @internal Evaluates a finite-valued non-periodic signal assuming `time` is finite
 * and `parameters` have already passed `assertValidContinuousNonPeriodicParameters()`.
 */
export function evaluateValidatedNonPeriodicSignalValue(
  time: number,
  parameters: ContinuousNonPeriodicParameters,
): number {
  switch (parameters.signalType) {
    case 'unit-step':
      return evaluateUnitStep(time, parameters);
    case 'ramp':
      return evaluateRamp(time, parameters);
    case 'exponential':
      return evaluateExponential(time, parameters);
    case 'sinc':
      return evaluateNormalizedSinc(time, parameters);
    default: {
      const exhaustiveCheck: never = parameters;
      throw new RangeError(
        `Unsupported non-periodic signal: ${String((exhaustiveCheck as { signalType?: unknown }).signalType)}.`,
      );
    }
  }
}

/**
 * Evaluates an ordinary finite-valued non-periodic signal at time `t`.
 *
 * Unit impulses (`UnitImpulseParameters`) are excluded at compile time and
 * rejected at runtime because δ(t) is a distribution, not a finite function.
 */
export function calculateNonPeriodicSignalValue(
  time: number,
  parameters: ContinuousNonPeriodicParameters,
): number {
  assertFiniteNumber(time, 'Time');
  assertValidContinuousNonPeriodicParameters(parameters);
  return evaluateValidatedNonPeriodicSignalValue(time, parameters);
}

/**
 * Generates uniformly spaced finite plotting coordinates across `[startTime, endTime]`
 * for any continuous-valued non-periodic signal (`unit-step`, `ramp`, `exponential`, `sinc`).
 *
 * Note: `pointCount` controls visual plotting resolution only and is NOT a physical
 * sampling frequency (fs). Unit impulses are excluded and must use `generateUnitImpulsePlotData()`.
 */
export function generateNonPeriodicSignalPoints(
  parameters: ContinuousNonPeriodicParameters,
  startTime: number,
  endTime: number,
  pointCount: number,
): SignalPoint[] {
  assertValidContinuousNonPeriodicParameters(parameters);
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
    let time: number;
    if (startTime === endTime || index === 0) {
      time = startTime;
    } else if (index === intervals) {
      time = endTime;
    } else {
      const ratio = index / intervals;
      time = startTime + ratio * duration;
    }

    const value = evaluateValidatedNonPeriodicSignalValue(time, parameters);
    points[index] = { time, value };
  }

  return points;
}
