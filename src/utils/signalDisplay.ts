/**
 * Generalized presentation helpers for all five supported periodic waveforms
 * in the interactive Signal Generator.
 *
 * Reuses `sineDisplay.ts` helpers so backwards-compatible sine APIs remain
 * intact without duplicating phase formatting or Y-axis scaling logic.
 */

import {
  WAVEFORM_TYPES,
  isWaveformType,
  type SignalParameters,
  type WaveformType,
} from '../logic/waveforms.ts';
import {
  DEFAULT_SINE_PARAMETERS,
  SINE_CONTROL_LIMITS,
  calculateDynamicYAxisBounds,
  formatPhaseRadians,
  formatSubstitutedSineEquation,
  type YAxisBounds,
} from './sineDisplay.ts';

export { SINE_CONTROL_LIMITS as SIGNAL_CONTROL_LIMITS, calculateDynamicYAxisBounds };
export type { YAxisBounds };

/** Default initial state for the multi-waveform Signal Generator. */
export const DEFAULT_SIGNAL_PARAMETERS: Readonly<SignalParameters> = {
  ...DEFAULT_SINE_PARAMETERS,
  waveformType: 'sine',
};

/** Symbolic general mathematical definitions for all five periodic waveforms. */
export const GENERAL_SIGNAL_EQUATIONS: Readonly<Record<WaveformType, string>> = {
  sine: 'x(t) = A sin(2πft + φ) + D',
  cosine: 'x(t) = A cos(2πft + φ) + D',
  square: 'x(t) = +A + D (0 ≤ u < 0.5), −A + D (0.5 ≤ u < 1),  u = frac(ft + φ/360°)',
  triangular: 'x(t) = A(1 − 4|u − 0.5|) + D,  u = frac(ft + φ/360°)',
  sawtooth: 'x(t) = A(2u − 1) + D,  u = frac(ft + φ/360°)',
};

const WAVEFORM_DISPLAY_NAMES: Readonly<Record<WaveformType, string>> = {
  sine: 'Sine Wave',
  cosine: 'Cosine Wave',
  square: 'Square Wave',
  triangular: 'Triangular Wave',
  sawtooth: 'Sawtooth Wave',
};

const WAVEFORM_SHORT_LABELS: Readonly<Record<WaveformType, string>> = {
  sine: 'Sine',
  cosine: 'Cosine',
  square: 'Square',
  triangular: 'Triangle',
  sawtooth: 'Sawtooth',
};

const WAVEFORM_DESCRIPTIONS: Readonly<Record<WaveformType, string>> = {
  sine: 'Smooth continuous-time oscillation with sinusoidal curvature.',
  cosine: 'Sinusoid starting at its positive peak (+A + D) when phase is zero.',
  square: 'Two-level 50% duty-cycle pulse wave with right-continuous vertical transitions.',
  triangular: 'Continuous piecewise-linear wave ramping symmetrically between −A + D and +A + D.',
  sawtooth: 'Rising linear ramp from −A + D to +A + D with right-continuous reset each cycle.',
};

const WAVEFORM_CONTINUITY_LABELS: Readonly<Record<WaveformType, string>> = {
  sine: 'Continuous',
  cosine: 'Continuous',
  square: 'Discontinuous',
  triangular: 'Continuous, piecewise linear',
  sawtooth: 'Discontinuous',
};

export interface ExtendedSignalPropertiesInfo {
  waveformType: WaveformType;
  waveformLabel: string;
  isConstant: boolean;
  signalType: string;
  continuity: string;
  dutyCycleLabel: string | null;
  fundamentalPeriodSeconds: number | null;
  fundamentalPeriodLabel: string;
}

function assertValidWaveform(waveformType: unknown): asserts waveformType is WaveformType {
  if (!isWaveformType(waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

function formatCompactNumber(value: number, maxDecimals = 1): string {
  const clean = normalizeZero(value);
  return clean.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

function formatSignedOffset(value: number, maxDecimals = 1): string {
  const clean = normalizeZero(value);
  if (clean === 0) {
    return '';
  }
  const absFormatted = formatCompactNumber(Math.abs(clean), maxDecimals);
  return clean > 0 ? ` + ${absFormatted}` : ` - ${absFormatted}`;
}

function formatNormalizedCycleExpression(frequency: number, phaseDegrees: number): string {
  const freqFormatted = formatCompactNumber(frequency, 1);
  const phaseCycles = normalizeZero(phaseDegrees / 360);
  const phasePart = formatSignedOffset(phaseCycles, 3);
  return `u = frac(${freqFormatted}t${phasePart})`;
}

/** Full display title for a waveform (e.g., `"Square Wave"`). */
export function getWaveformDisplayName(waveformType: WaveformType): string {
  assertValidWaveform(waveformType);
  return WAVEFORM_DISPLAY_NAMES[waveformType];
}

/** Compact selector label for a waveform (e.g., `"Triangle"`). */
export function getWaveformShortLabel(waveformType: WaveformType): string {
  assertValidWaveform(waveformType);
  return WAVEFORM_SHORT_LABELS[waveformType];
}

/** Short engineering description for the selected waveform. */
export function getWaveformDescription(waveformType: WaveformType): string {
  assertValidWaveform(waveformType);
  return WAVEFORM_DESCRIPTIONS[waveformType];
}

/** Continuity classification for the nominal waveform shape. */
export function getWaveformContinuityLabel(waveformType: WaveformType): string {
  assertValidWaveform(waveformType);
  return WAVEFORM_CONTINUITY_LABELS[waveformType];
}

/** Returns default numeric parameters while preserving the currently selected waveform. */
export function resetSignalNumericParameters(waveformType: WaveformType): SignalParameters {
  assertValidWaveform(waveformType);
  return {
    ...DEFAULT_SINE_PARAMETERS,
    waveformType,
  };
}

/** Checks whether the four numeric parameters match their defaults (`A=1, f=1, φ=0, D=0`). */
export function areDefaultNumericParameters(parameters: SignalParameters): boolean {
  return (
    parameters.amplitude === DEFAULT_SIGNAL_PARAMETERS.amplitude &&
    parameters.frequency === DEFAULT_SIGNAL_PARAMETERS.frequency &&
    parameters.phaseDegrees === DEFAULT_SIGNAL_PARAMETERS.phaseDegrees &&
    parameters.dcOffset === DEFAULT_SIGNAL_PARAMETERS.dcOffset
  );
}

/**
 * Formats the substituted mathematical equation for any supported waveform.
 *
 * - Sinusoids display phase in radians (matching `2πft`).
 * - Normalized-cycle waveforms display clean substituted expressions with
 *   `u = frac(ft + φ/360°)` so degrees and radians are never mixed.
 */
export function formatSubstitutedSignalEquation(parameters: SignalParameters): string {
  assertValidWaveform(parameters.waveformType);

  if (
    !Number.isFinite(parameters.amplitude) ||
    !Number.isFinite(parameters.frequency) ||
    !Number.isFinite(parameters.phaseDegrees) ||
    !Number.isFinite(parameters.dcOffset)
  ) {
    throw new RangeError('Signal parameters must be finite numbers to format the equation.');
  }

  if (parameters.waveformType === 'sine') {
    return formatSubstitutedSineEquation(parameters);
  }

  const amplitude = formatCompactNumber(parameters.amplitude, 1);
  const frequency = formatCompactNumber(parameters.frequency, 1);
  const phase = normalizeZero(parameters.phaseDegrees);
  const dcOffset = normalizeZero(parameters.dcOffset);
  const dcPart = formatSignedOffset(dcOffset, 1);

  if (parameters.waveformType === 'cosine') {
    const phasePart =
      phase === 0
        ? ''
        : phase > 0
          ? ` + ${formatPhaseRadians(phase)}`
          : ` - ${formatPhaseRadians(phase)}`;
    return `x(t) = ${amplitude} cos(2π × ${frequency}t${phasePart})${dcPart}`;
  }

  const cycleExpr = formatNormalizedCycleExpression(parameters.frequency, parameters.phaseDegrees);

  if (parameters.waveformType === 'square') {
    const highValue = formatCompactNumber(parameters.amplitude + dcOffset, 1);
    const lowValue = formatCompactNumber(-parameters.amplitude + dcOffset, 1);
    return `x(t) = ${highValue} (0 ≤ u < 0.5), ${lowValue} (0.5 ≤ u < 1),  ${cycleExpr}`;
  }

  if (parameters.waveformType === 'triangular') {
    return `x(t) = ${amplitude}(1 - 4|u - 0.5|)${dcPart},  ${cycleExpr}`;
  }

  return `x(t) = ${amplitude}(2u - 1)${dcPart},  ${cycleExpr}`;
}

/**
 * Classifies any supported waveform and computes its continuity, duty cycle
 * (for square waves), and fundamental period `T = 1 / f`.
 */
export function getSignalProperties(parameters: SignalParameters): ExtendedSignalPropertiesInfo {
  assertValidWaveform(parameters.waveformType);

  if (!Number.isFinite(parameters.amplitude) || !Number.isFinite(parameters.frequency)) {
    throw new RangeError('Amplitude and frequency must be finite.');
  }
  if (parameters.frequency < 0) {
    throw new RangeError('Frequency must be non-negative.');
  }

  const waveformLabel = WAVEFORM_DISPLAY_NAMES[parameters.waveformType];
  const dutyCycleLabel = parameters.waveformType === 'square' ? '50%' : null;

  if (parameters.amplitude === 0 || parameters.frequency === 0) {
    return {
      waveformType: parameters.waveformType,
      waveformLabel,
      isConstant: true,
      signalType: 'Constant signal',
      continuity: 'Continuous',
      dutyCycleLabel,
      fundamentalPeriodSeconds: null,
      fundamentalPeriodLabel: 'Not uniquely defined',
    };
  }

  const period = 1 / parameters.frequency;
  const formattedPeriod = Number(period.toFixed(3)).toString();

  return {
    waveformType: parameters.waveformType,
    waveformLabel,
    isConstant: false,
    signalType: 'Continuous-time periodic signal',
    continuity: WAVEFORM_CONTINUITY_LABELS[parameters.waveformType],
    dutyCycleLabel,
    fundamentalPeriodSeconds: period,
    fundamentalPeriodLabel: `T = ${formattedPeriod} s`,
  };
}
