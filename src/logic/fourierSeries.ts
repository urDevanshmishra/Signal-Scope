/**
 * SignalScope Analytical Fourier Series Synthesis Engine (Phase 5A)
 *
 * Implements the trigonometric Fourier Series representation for all five
 * existing continuous-time periodic waveforms in `waveforms.ts`:
 *
 *   x_N(t) = a0 + Σ_{n=1}^{N} [a_n cos(2π n f0 t) + b_n sin(2π n f0 t)]
 *
 * Phase-coordinate coefficients (α_n, β_n) match `waveforms.ts` exactly:
 *   - sine:       α_n = 0,               β_1 = A (otherwise 0)
 *   - cosine:     α_1 = A (otherwise 0), β_n = 0
 *   - square:     α_n = 0,               β_n = 4A / (nπ) for odd n
 *   - triangular: α_n = -8A / (n²π²) for odd n, β_n = 0
 *   - sawtooth:   α_n = 0,               β_n = -2A / (nπ) for all n ≥ 1
 *
 * Transformed to time-domain coefficients via phase φ (radians):
 *   a_n =  α_n cos(nφ) + β_n sin(nφ)
 *   b_n = -α_n sin(nφ) + β_n cos(nφ)
 *
 * Polar (cosine-phase) representation:
 *   A_n = sqrt(a_n² + b_n²)
 *   θ_n = atan2(-b_n, a_n) in degrees, so A_n cos(2π n f0 t + θ_n) = a_n cos(...) + b_n sin(...)
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import type { TimeRange } from './plotData.ts';
import {
  MAX_PLOT_POINTS,
  MIN_PLOT_POINTS,
  WAVEFORM_TYPES,
  calculateSignalValue,
  isWaveformType,
  type SignalParameters,
  type SignalPoint,
  type WaveformType,
} from './waveforms.ts';

/** Minimum allowed maximum harmonic order N. */
export const MIN_FOURIER_HARMONIC_ORDER = 1;

/** Maximum allowed harmonic order N. */
export const MAX_FOURIER_HARMONIC_ORDER = 50;

/** Default maximum harmonic order N for the Fourier Series Laboratory. */
export const DEFAULT_FOURIER_HARMONIC_ORDER = 5;

const DEGREES_TO_RADIANS = Math.PI / 180;
const RADIANS_TO_DEGREES = 180 / Math.PI;
const TRIG_NOISE_RELATIVE_TOLERANCE = 1e-12;

/** Single non-zero oscillating harmonic component of a Fourier Series expansion. */
export interface FourierSeriesTerm {
  /** Positive integer harmonic order n (1 = fundamental). */
  order: number;
  /** Harmonic frequency fn = n * f0 in Hz. */
  frequencyHz: number;
  /** Time-domain cosine coefficient a_n multiplying cos(2π n f0 t). */
  cosineCoefficient: number;
  /** Time-domain sine coefficient b_n multiplying sin(2π n f0 t). */
  sineCoefficient: number;
  /** Component amplitude A_n = sqrt(a_n² + b_n²). */
  amplitude: number;
  /** Component phase θ_n in degrees in (-180, 180], using atan2(-b_n, a_n). */
  phaseDegrees: number;
}

/** Complete analytical Fourier Series data payload for a periodic signal. */
export interface FourierSeriesData {
  /** Source periodic waveform shape. */
  waveformType: WaveformType;
  /** Source peak amplitude parameter A. */
  amplitude: number;
  /** Source fundamental frequency f0 in Hz (0 for DC-only constant signal). */
  fundamentalFrequencyHz: number;
  /** Source phase shift φ in degrees. */
  phaseDegrees: number;
  /** Source DC offset parameter D. */
  dcOffset: number;
  /** Constant DC term a0 used during synthesis (equals D when f0 > 0, or x(0) when f0 = 0). */
  dcComponent: number;
  /** Requested upper bound N on harmonic order (integer in [1, 50]). */
  maxHarmonicOrder: number;
  /** False when there is no oscillating fundamental component (f0 === 0 or A === 0). */
  hasOscillatingFundamental: boolean;
  /** Non-zero harmonic terms in strictly ascending harmonic order. */
  terms: FourierSeriesTerm[];
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number. Received: ${value}`);
  }
}

function assertValidHarmonicOrder(maxHarmonicOrder: number): void {
  assertFiniteNumber(maxHarmonicOrder, 'Maximum harmonic order');
  if (!Number.isInteger(maxHarmonicOrder)) {
    throw new RangeError(
      `Maximum harmonic order must be an integer. Received: ${maxHarmonicOrder}`,
    );
  }
  if (
    maxHarmonicOrder < MIN_FOURIER_HARMONIC_ORDER ||
    maxHarmonicOrder > MAX_FOURIER_HARMONIC_ORDER
  ) {
    throw new RangeError(
      `Maximum harmonic order must be between ${MIN_FOURIER_HARMONIC_ORDER} and ${MAX_FOURIER_HARMONIC_ORDER}. Received: ${maxHarmonicOrder}`,
    );
  }
}

function validateSignalParameters(parameters: SignalParameters): void {
  if (!isWaveformType(parameters.waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(parameters.waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }
  assertFiniteNumber(parameters.amplitude, 'Amplitude');
  assertFiniteNumber(parameters.frequency, 'Frequency');
  if (parameters.frequency < 0) {
    throw new RangeError(`Frequency must be non-negative. Received: ${parameters.frequency}`);
  }
  assertFiniteNumber(parameters.phaseDegrees, 'Phase (degrees)');
  assertFiniteNumber(parameters.dcOffset, 'DC offset');
}

function validateFourierSeriesData(data: FourierSeriesData): void {
  if (!isWaveformType(data.waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(data.waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }
  assertFiniteNumber(data.amplitude, 'Amplitude');
  assertFiniteNumber(data.fundamentalFrequencyHz, 'Fundamental frequency');
  if (data.fundamentalFrequencyHz < 0) {
    throw new RangeError(
      `Fundamental frequency must be non-negative. Received: ${data.fundamentalFrequencyHz}`,
    );
  }
  assertFiniteNumber(data.phaseDegrees, 'Phase (degrees)');
  assertFiniteNumber(data.dcOffset, 'DC offset');
  assertFiniteNumber(data.dcComponent, 'DC component');
  assertValidHarmonicOrder(data.maxHarmonicOrder);

  if (!Array.isArray(data.terms)) {
    throw new RangeError('Fourier series terms must be an array.');
  }

  let previousOrder = 0;
  for (let index = 0; index < data.terms.length; index++) {
    const term = data.terms[index];
    if (!term) {
      throw new RangeError(`Invalid Fourier series term at index ${index}.`);
    }
    if (
      !Number.isInteger(term.order) ||
      term.order < MIN_FOURIER_HARMONIC_ORDER ||
      term.order > data.maxHarmonicOrder
    ) {
      throw new RangeError(
        `Harmonic term order must be an integer in [${MIN_FOURIER_HARMONIC_ORDER}, ${data.maxHarmonicOrder}]. Received: ${term.order}`,
      );
    }
    if (term.order <= previousOrder) {
      throw new RangeError(
        `Harmonic terms must be in strictly ascending order (index ${index}: ${term.order}).`,
      );
    }
    previousOrder = term.order;

    assertFiniteNumber(term.frequencyHz, `Harmonic ${term.order} frequency`);
    assertFiniteNumber(term.cosineCoefficient, `Harmonic ${term.order} cosine coefficient`);
    assertFiniteNumber(term.sineCoefficient, `Harmonic ${term.order} sine coefficient`);
    assertFiniteNumber(term.amplitude, `Harmonic ${term.order} amplitude`);
    assertFiniteNumber(term.phaseDegrees, `Harmonic ${term.order} phase`);
  }
}

function normalizeNegativeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function snapRelativeNoise(value: number, scale: number): number {
  if (scale > 0 && Math.abs(value) <= scale * TRIG_NOISE_RELATIVE_TOLERANCE) {
    return 0;
  }
  return normalizeNegativeZero(value);
}

/**
 * Returns the unshifted phase-coordinate Fourier coefficients (α_n, β_n)
 * for harmonic order `n` matching SignalScope's `waveforms.ts` definitions.
 */
function getPhaseCoordinateCoefficients(
  waveformType: WaveformType,
  amplitude: number,
  order: number,
): { alpha: number; beta: number } {
  switch (waveformType) {
    case 'sine':
      return order === 1 ? { alpha: 0, beta: amplitude } : { alpha: 0, beta: 0 };
    case 'cosine':
      return order === 1 ? { alpha: amplitude, beta: 0 } : { alpha: 0, beta: 0 };
    case 'square':
      return order % 2 === 1
        ? { alpha: 0, beta: (4 * amplitude) / (order * Math.PI) }
        : { alpha: 0, beta: 0 };
    case 'triangular':
      return order % 2 === 1
        ? { alpha: (-8 * amplitude) / (order * order * Math.PI * Math.PI), beta: 0 }
        : { alpha: 0, beta: 0 };
    case 'sawtooth':
      return { alpha: 0, beta: (-2 * amplitude) / (order * Math.PI) };
    default: {
      const exhaustiveCheck: never = waveformType;
      throw new RangeError(`Unsupported waveform type: ${String(exhaustiveCheck)}.`);
    }
  }
}

/**
 * Computes the harmonic component amplitude `A_n = sqrt(a_n² + b_n²)`.
 * Uses `Math.hypot` to avoid spurious intermediate overflow/underflow.
 */
export function getFourierSeriesComponentAmplitude(a: number, b: number): number {
  assertFiniteNumber(a, 'Cosine coefficient a');
  assertFiniteNumber(b, 'Sine coefficient b');

  const amplitude = Math.hypot(a, b);
  if (!Number.isFinite(amplitude)) {
    throw new RangeError(`Component amplitude overflowed for a=${a}, b=${b}.`);
  }
  return amplitude;
}

/**
 * Computes the cosine-reference component phase `θ_n = atan2(-b_n, a_n)` in degrees,
 * satisfying:
 *   a_n cos(2π n f0 t) + b_n sin(2π n f0 t) = A_n cos(2π n f0 t + θ_n)
 *
 * Returns `0` when both coefficients are zero. Pure cosine `(1, 0)` returns `0°`,
 * pure sine `(0, 1)` returns `-90°`, and negative cosine `(-1, 0)` returns `180°`.
 */
export function getFourierSeriesComponentPhase(a: number, b: number): number {
  assertFiniteNumber(a, 'Cosine coefficient a');
  assertFiniteNumber(b, 'Sine coefficient b');

  const cleanA = normalizeNegativeZero(a);
  const cleanB = normalizeNegativeZero(b);
  if (cleanA === 0 && cleanB === 0) {
    return 0;
  }

  // Guard against `-0` in `-cleanB` so `(-1, 0)` consistently yields `+180°`.
  const negB = cleanB === 0 ? 0 : -cleanB;
  const degrees = Math.atan2(negB, cleanA) * RADIANS_TO_DEGREES;
  if (!Number.isFinite(degrees)) {
    throw new RangeError(`Component phase overflowed for a=${a}, b=${b}.`);
  }

  return normalizeNegativeZero(degrees);
}

/**
 * Computes the analytical Fourier Series expansion up to `maxHarmonicOrder`
 * (integer in `[1, 50]`, defaulting to `5`) for any SignalScope periodic waveform.
 *
 * Only non-zero harmonic terms are returned, retaining each term's true harmonic
 * order `n`. When `frequency === 0`, no division occurs, no oscillating terms are
 * returned, and `dcComponent` matches `waveforms.ts` evaluated at `t = 0`.
 */
export function getFourierSeriesTerms(
  parameters: SignalParameters,
  maxHarmonicOrder: number = DEFAULT_FOURIER_HARMONIC_ORDER,
): FourierSeriesData {
  validateSignalParameters(parameters);
  assertValidHarmonicOrder(maxHarmonicOrder);

  const { waveformType, amplitude, frequency, phaseDegrees, dcOffset } = parameters;

  if (frequency === 0) {
    // Match `waveforms.ts` constant behavior at f = 0 (evaluated at t = 0).
    const constantValue = normalizeNegativeZero(calculateSignalValue(0, parameters));
    return {
      waveformType,
      amplitude,
      fundamentalFrequencyHz: 0,
      phaseDegrees,
      dcOffset,
      dcComponent: constantValue,
      maxHarmonicOrder,
      hasOscillatingFundamental: false,
      terms: [],
    };
  }

  if (amplitude === 0) {
    return {
      waveformType,
      amplitude: 0,
      fundamentalFrequencyHz: frequency,
      phaseDegrees,
      dcOffset,
      dcComponent: normalizeNegativeZero(dcOffset),
      maxHarmonicOrder,
      hasOscillatingFundamental: false,
      terms: [],
    };
  }

  const phaseRadians = phaseDegrees * DEGREES_TO_RADIANS;
  assertFiniteNumber(phaseRadians, 'Phase (radians)');

  const terms: FourierSeriesTerm[] = [];

  for (let order = 1; order <= maxHarmonicOrder; order++) {
    const { alpha, beta } = getPhaseCoordinateCoefficients(waveformType, amplitude, order);
    if (alpha === 0 && beta === 0) {
      continue;
    }

    assertFiniteNumber(alpha, `Harmonic ${order} alpha coefficient`);
    assertFiniteNumber(beta, `Harmonic ${order} beta coefficient`);

    const frequencyHz = order * frequency;
    if (!Number.isFinite(frequencyHz)) {
      throw new RangeError(
        `Harmonic frequency overflowed for order=${order}, frequency=${frequency}.`,
      );
    }

    const harmonicPhase = order * phaseRadians;
    if (!Number.isFinite(harmonicPhase)) {
      throw new RangeError(
        `Harmonic phase overflowed for order=${order}, phaseDegrees=${phaseDegrees}.`,
      );
    }

    const cosPhi = Math.cos(harmonicPhase);
    const sinPhi = Math.sin(harmonicPhase);

    const rawA = alpha * cosPhi + beta * sinPhi;
    const rawB = -alpha * sinPhi + beta * cosPhi;
    if (!Number.isFinite(rawA) || !Number.isFinite(rawB)) {
      throw new RangeError(`Fourier coefficient overflowed at harmonic order ${order}.`);
    }

    const scale = Math.hypot(alpha, beta);
    const cosineCoefficient = snapRelativeNoise(rawA, scale);
    const sineCoefficient = snapRelativeNoise(rawB, scale);
    const componentAmplitude = getFourierSeriesComponentAmplitude(
      cosineCoefficient,
      sineCoefficient,
    );
    const componentPhase = getFourierSeriesComponentPhase(cosineCoefficient, sineCoefficient);

    terms.push({
      order,
      frequencyHz,
      cosineCoefficient,
      sineCoefficient,
      amplitude: componentAmplitude,
      phaseDegrees: componentPhase,
    });
  }

  return {
    waveformType,
    amplitude,
    fundamentalFrequencyHz: frequency,
    phaseDegrees,
    dcOffset,
    dcComponent: normalizeNegativeZero(dcOffset),
    maxHarmonicOrder,
    hasOscillatingFundamental: terms.length > 0,
    terms,
  };
}

/**
 * Private internal evaluator assuming `time` and `fourierSeriesData` have
 * already been validated by the caller.
 */
function evaluateValidatedFourierSeriesValue(
  time: number,
  fourierSeriesData: FourierSeriesData,
): number {
  let sum = fourierSeriesData.dcComponent;
  if (!fourierSeriesData.hasOscillatingFundamental || fourierSeriesData.terms.length === 0) {
    return normalizeNegativeZero(sum);
  }

  for (let index = 0; index < fourierSeriesData.terms.length; index++) {
    const term = fourierSeriesData.terms[index]!;
    const cycles = term.frequencyHz * time;
    if (!Number.isFinite(cycles)) {
      throw new RangeError(
        `Fourier harmonic cycle count overflowed for order=${term.order}, frequency=${term.frequencyHz}, time=${time}.`,
      );
    }

    const angle = 2 * Math.PI * cycles;
    if (!Number.isFinite(angle)) {
      throw new RangeError(
        `Fourier harmonic angular argument overflowed for order=${term.order}, frequency=${term.frequencyHz}, time=${time}.`,
      );
    }

    const contribution =
      term.cosineCoefficient * Math.cos(angle) + term.sineCoefficient * Math.sin(angle);
    if (!Number.isFinite(contribution)) {
      throw new RangeError(`Fourier harmonic evaluation overflowed at order=${term.order}.`);
    }

    sum += contribution;
    if (!Number.isFinite(sum)) {
      throw new RangeError(`Fourier partial sum overflowed at time=${time}.`);
    }
  }

  return normalizeNegativeZero(sum);
}

/**
 * Evaluates the truncated Fourier Series strictly from its analytical DC term
 * and harmonic coefficients:
 *
 *   x_N(t) = a0 + Σ [a_n cos(2π n f0 t) + b_n sin(2π n f0 t)]
 *
 * Never calls `calculateSignalValue()`. At discontinuities of ideal waveforms,
 * the series naturally converges to the midpoint of the left and right limits.
 */
export function calculateFourierSeriesValue(
  time: number,
  fourierSeriesData: FourierSeriesData,
): number {
  assertFiniteNumber(time, 'Time');
  validateFourierSeriesData(fourierSeriesData);

  return evaluateValidatedFourierSeriesValue(time, fourierSeriesData);
}

/**
 * Generates evenly spaced plotting points `(time, value)` for the truncated
 * Fourier Series across `[timeRange.startTime, timeRange.endTime]`.
 *
 * Validates `fourierSeriesData` once upfront before iterating and uses normalized
 * ratio interpolation to pin both endpoints cleanly. Bounds `pointCount` to
 * `[MIN_PLOT_POINTS, MAX_PLOT_POINTS]` (`[2, 50_000]`).
 */
export function generateFourierSeriesPoints(
  fourierSeriesData: FourierSeriesData,
  timeRange: TimeRange,
  pointCount: number,
): SignalPoint[] {
  validateFourierSeriesData(fourierSeriesData);
  assertFiniteNumber(timeRange.startTime, 'Start time');
  assertFiniteNumber(timeRange.endTime, 'End time');

  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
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

  const duration = timeRange.endTime - timeRange.startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Time interval duration overflowed for startTime=${timeRange.startTime}, endTime=${timeRange.endTime}.`,
    );
  }

  const intervals = pointCount - 1;
  const points: SignalPoint[] = new Array<SignalPoint>(pointCount);

  for (let index = 0; index < pointCount; index++) {
    let time: number;
    if (timeRange.startTime === timeRange.endTime || index === 0) {
      time = timeRange.startTime;
    } else if (index === intervals) {
      time = timeRange.endTime;
    } else {
      const ratio = index / intervals;
      time = timeRange.startTime + ratio * duration;
    }

    const value = evaluateValidatedFourierSeriesValue(time, fourierSeriesData);
    points[index] = { time, value };
  }

  return points;
}
