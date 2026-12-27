/**
 * Presentation helpers for displaying interactive sine-wave parameters,
 * live equations, signal properties, and dynamic vertical axis bounds.
 *
 * Kept separate from `src/logic/` so the mathematical engine stays focused
 * purely on signal calculation and adaptive plotting resolution.
 */

import type { SineParameters } from '../logic/waveforms.ts';

/** Symbolic general form of the sinusoidal waveform. */
export const GENERAL_SINE_EQUATION = 'x(t) = A sin(2πft + φ) + D';

/** Default starting values for the interactive Signal Generator. */
export const DEFAULT_SINE_PARAMETERS: Readonly<SineParameters> = {
  amplitude: 1,
  frequency: 1,
  phaseDegrees: 0,
  dcOffset: 0,
};

/** Bounds and step increments for the four interactive parameter sliders. */
export const SINE_CONTROL_LIMITS = {
  amplitude: { min: 0, max: 5, step: 0.1 },
  frequency: { min: 0, max: 10, step: 0.1 },
  phaseDegrees: { min: 0, max: 360, step: 1 },
  dcOffset: { min: -5, max: 5, step: 0.1 },
} as const;

export interface YAxisBounds {
  yMin: number;
  yMax: number;
}

export interface SignalPropertiesInfo {
  isConstant: boolean;
  signalType: string;
  fundamentalPeriodSeconds: number | null;
  fundamentalPeriodLabel: string;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

function formatCompactNumber(value: number, maxDecimals = 1): string {
  const clean = normalizeZero(value);
  return clean.toFixed(maxDecimals).replace(/\.0+$/, '');
}

/** Returns a fresh copy of the default sine parameters. */
export function resetSineParameters(): SineParameters {
  return { ...DEFAULT_SINE_PARAMETERS };
}

/** Checks whether all parameter fields match the default values. */
export function areDefaultSineParameters(parameters: SineParameters): boolean {
  return (
    parameters.amplitude === DEFAULT_SINE_PARAMETERS.amplitude &&
    parameters.frequency === DEFAULT_SINE_PARAMETERS.frequency &&
    parameters.phaseDegrees === DEFAULT_SINE_PARAMETERS.phaseDegrees &&
    parameters.dcOffset === DEFAULT_SINE_PARAMETERS.dcOffset
  );
}

/**
 * Computes dynamic vertical axis bounds around the waveform envelope:
 *   padding = max(|A| * 0.2, 0.2)
 *   yMin = D - |A| - padding
 *   yMax = D + |A| + padding
 */
export function calculateDynamicYAxisBounds(parameters: SineParameters): YAxisBounds {
  if (!Number.isFinite(parameters.amplitude) || !Number.isFinite(parameters.dcOffset)) {
    throw new RangeError('Amplitude and DC offset must be finite to calculate axis bounds.');
  }

  const absoluteAmplitude = Math.abs(parameters.amplitude);
  const axisPadding = Math.max(absoluteAmplitude * 0.2, 0.2);
  const yMin = parameters.dcOffset - absoluteAmplitude - axisPadding;
  const yMax = parameters.dcOffset + absoluteAmplitude + axisPadding;

  if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
    throw new RangeError('Calculated Y-axis bounds overflowed.');
  }

  return { yMin, yMax };
}

/**
 * Classifies the signal and calculates its fundamental period when periodic.
 * When amplitude = 0 or frequency = 0, the signal is constant and does not have
 * a uniquely defined finite fundamental period.
 */
export function getSignalProperties(parameters: SineParameters): SignalPropertiesInfo {
  if (!Number.isFinite(parameters.amplitude) || !Number.isFinite(parameters.frequency)) {
    throw new RangeError('Amplitude and frequency must be finite.');
  }
  if (parameters.frequency < 0) {
    throw new RangeError('Frequency must be non-negative.');
  }

  if (parameters.amplitude === 0 || parameters.frequency === 0) {
    return {
      isConstant: true,
      signalType: 'Constant signal',
      fundamentalPeriodSeconds: null,
      fundamentalPeriodLabel: 'Not uniquely defined',
    };
  }

  const period = 1 / parameters.frequency;
  const formattedPeriod = Number(period.toFixed(3)).toString();

  return {
    isConstant: false,
    signalType: 'Continuous-time periodic signal',
    fundamentalPeriodSeconds: period,
    fundamentalPeriodLabel: `T = ${formattedPeriod} s`,
  };
}

function greatestCommonDivisor(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
}

/**
 * Formats a phase magnitude (always non-negative) in radians for mathematical
 * equations. Common multiples of 15° render as reduced π fractions (e.g., `π/2`,
 * `π/4`, `3π/4`, `π`, `2π`); other angles render as clean decimal radians.
 */
export function formatPhaseRadians(phaseDegrees: number): string {
  const cleanMagnitude = Math.abs(normalizeZero(phaseDegrees));
  if (cleanMagnitude === 0) {
    return '0';
  }

  // Express common angles (multiples of 15° = π/12 rad) as reduced fractions of π.
  const twelfths = cleanMagnitude / 15;
  const roundedTwelfths = Math.round(twelfths);
  if (Math.abs(twelfths - roundedTwelfths) < 1e-9 && roundedTwelfths > 0) {
    const divisor = greatestCommonDivisor(roundedTwelfths, 12);
    const numerator = roundedTwelfths / divisor;
    const denominator = 12 / divisor;

    if (denominator === 1) {
      return numerator === 1 ? 'π' : `${numerator}π`;
    }
    return numerator === 1 ? `π/${denominator}` : `${numerator}π/${denominator}`;
  }

  const radians = cleanMagnitude * (Math.PI / 180);
  const rounded = radians.toFixed(3).replace(/\.?0+$/, '');
  return rounded === '0' ? radians.toFixed(4).replace(/\.?0+$/, '') : rounded;
}

/**
 * Formats the substituted sine-wave equation cleanly in radians (matching the
 * `2πft` angular term) without awkward signs such as `+ -2` or `-0`.
 *
 * Example: A=2, f=1.5, phase=90, D=1 -> "x(t) = 2 sin(2π × 1.5t + π/2) + 1"
 */
export function formatSubstitutedSineEquation(parameters: SineParameters): string {
  const amplitude = formatCompactNumber(parameters.amplitude, 1);
  const frequency = formatCompactNumber(parameters.frequency, 1);
  const phase = normalizeZero(parameters.phaseDegrees);
  const dcOffset = normalizeZero(parameters.dcOffset);

  const phasePart =
    phase === 0
      ? ''
      : phase > 0
        ? ` + ${formatPhaseRadians(phase)}`
        : ` - ${formatPhaseRadians(phase)}`;

  const dcPart =
    dcOffset === 0
      ? ''
      : dcOffset > 0
        ? ` + ${formatCompactNumber(dcOffset, 1)}`
        : ` - ${formatCompactNumber(Math.abs(dcOffset), 1)}`;

  return `x(t) = ${amplitude} sin(2π × ${frequency}t${phasePart})${dcPart}`;
}
