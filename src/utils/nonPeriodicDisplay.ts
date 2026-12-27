/**
 * Display, formatting, default-parameter, and Y-axis scaling utilities for
 * SignalScope's five non-periodic / elementary signals.
 *
 * Kept separate from `src/logic/` so the mathematical engine stays free of UI
 * concerns, while reusing `src/logic/nonPeriodicSignals.ts` types and guards.
 */

import {
  NON_PERIODIC_SIGNAL_TYPES,
  isNonPeriodicSignalType,
  type NonPeriodicSignalParameters,
  type NonPeriodicSignalType,
} from '../logic/nonPeriodicSignals.ts';
import type { NonPeriodicPlotData } from '../logic/nonPeriodicPlotData.ts';
import type { TimeRange } from '../logic/plotData.ts';
import type { YAxisBounds } from './sineDisplay.ts';

/** Top-level signal family displayed in the unified Signal Generator laboratory. */
export type SignalFamily = 'periodic' | 'non-periodic';

/** Default time window (seconds) for the non-periodic workspace. */
export const NON_PERIODIC_TIME_RANGE: Readonly<TimeRange> = {
  startTime: -2,
  endTime: 2,
};

/** Slider bounds and increments for every non-periodic signal parameter. */
export const NON_PERIODIC_CONTROL_LIMITS = {
  'unit-step': {
    amplitude: { min: -5, max: 5, step: 0.1 },
    timeShift: { min: -2, max: 2, step: 0.1 },
    dcOffset: { min: -5, max: 5, step: 0.1 },
  },
  ramp: {
    slope: { min: -5, max: 5, step: 0.1 },
    timeShift: { min: -2, max: 2, step: 0.1 },
    dcOffset: { min: -5, max: 5, step: 0.1 },
  },
  exponential: {
    amplitude: { min: -5, max: 5, step: 0.1 },
    ratePerSecond: { min: -3, max: 3, step: 0.1 },
    referenceTime: { min: -2, max: 2, step: 0.1 },
    dcOffset: { min: -5, max: 5, step: 0.1 },
  },
  sinc: {
    amplitude: { min: -5, max: 5, step: 0.1 },
    scaleHz: { min: 0, max: 10, step: 0.1 },
    centerTime: { min: -2, max: 2, step: 0.1 },
    dcOffset: { min: -5, max: 5, step: 0.1 },
  },
  'unit-impulse': {
    area: { min: -5, max: 5, step: 0.1 },
    location: { min: -2, max: 2, step: 0.1 },
  },
} as const;

/** Symbolic general mathematical equations for all five non-periodic signals. */
export const GENERAL_NON_PERIODIC_EQUATIONS: Readonly<Record<NonPeriodicSignalType, string>> = {
  'unit-step': 'x(t) = A u(t − t₀) + D',
  ramp: 'x(t) = m(t − t₀)u(t − t₀) + D',
  exponential: 'x(t) = A exp(a(t − tᵣ)) + D',
  sinc: 'x(t) = A sinc(B(t − t꜀)) + D,  sinc(z) = sin(πz)/(πz)',
  'unit-impulse': 'x(t) = K δ(t − t₀)',
};

const DISPLAY_NAMES: Readonly<Record<NonPeriodicSignalType, string>> = {
  'unit-step': 'Unit Step',
  ramp: 'Ramp',
  exponential: 'Exponential',
  sinc: 'Sinc',
  'unit-impulse': 'Unit Impulse',
};

const SHORT_LABELS: Readonly<Record<NonPeriodicSignalType, string>> = {
  'unit-step': 'Step',
  ramp: 'Ramp',
  exponential: 'Exponential',
  sinc: 'Sinc',
  'unit-impulse': 'Impulse',
};

const DESCRIPTIONS: Readonly<Record<NonPeriodicSignalType, string>> = {
  'unit-step': 'Right-continuous step jumping from D to A + D at transition time t₀.',
  ramp: 'Continuous causal linear ramp starting at t₀ with slope m (units/s).',
  exponential: 'Two-sided time-shifted exponential: grows for a > 0, decays for a < 0.',
  sinc: 'Normalized sinc wave with sinc(0) = 1 and main-lobe peak A + D at t꜀.',
  'unit-impulse': 'Ideal Dirac delta distribution defined by finite area K at location t₀.',
};

const UNITS_SUMMARIES: Readonly<Record<NonPeriodicSignalType, string>> = {
  'unit-step': 'A, D: signal units · t₀: s',
  ramp: 'm: units/s · t₀: s · D: signal units',
  exponential: 'A, D: signal units · a: s⁻¹ · tᵣ: s',
  sinc: 'A, D: signal units · B: Hz (s⁻¹) · t꜀: s',
  'unit-impulse': 'K: integral area · t₀: s',
};

export interface NonPeriodicSignalPropertiesInfo {
  signalFamily: 'Non-Periodic';
  signalType: NonPeriodicSignalType;
  signalLabel: string;
  isConstant: boolean;
  isImpulse: boolean;
  signalCategory: string;
  continuity: string;
  fundamentalPeriodLabel: string;
  unitsSummary: string;
  specialNote: string;
}

function assertValidType(signalType: unknown): asserts signalType is NonPeriodicSignalType {
  if (!isNonPeriodicSignalType(signalType)) {
    throw new RangeError(
      `Unsupported non-periodic signal type: ${String(signalType)}. Expected one of: ${NON_PERIODIC_SIGNAL_TYPES.join(', ')}.`,
    );
  }
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

function formatCompact(value: number, maxDecimals = 1): string {
  const clean = normalizeZero(value);
  return clean.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

function formatSignedTerm(value: number, maxDecimals = 1): string {
  const clean = normalizeZero(value);
  if (clean === 0) {
    return '';
  }
  const absText = formatCompact(Math.abs(clean), maxDecimals);
  return clean > 0 ? ` + ${absText}` : ` - ${absText}`;
}

function formatShiftedTime(shift: number): string {
  const clean = normalizeZero(shift);
  if (clean === 0) {
    return 't';
  }
  const absText = formatCompact(Math.abs(clean), 1);
  return clean > 0 ? `t - ${absText}` : `t + ${absText}`;
}

/** Creates mathematically appropriate default parameters for a given non-periodic signal. */
export function createDefaultNonPeriodicParameters(
  signalType: NonPeriodicSignalType,
): NonPeriodicSignalParameters {
  assertValidType(signalType);

  switch (signalType) {
    case 'unit-step':
      return { signalType: 'unit-step', amplitude: 1, timeShift: 0, dcOffset: 0 };
    case 'ramp':
      return { signalType: 'ramp', slope: 1, timeShift: 0, dcOffset: 0 };
    case 'exponential':
      return {
        signalType: 'exponential',
        amplitude: 1,
        ratePerSecond: -1,
        referenceTime: 0,
        dcOffset: 0,
      };
    case 'sinc':
      return {
        signalType: 'sinc',
        amplitude: 1,
        scaleHz: 1,
        centerTime: 0,
        dcOffset: 0,
      };
    case 'unit-impulse':
      return { signalType: 'unit-impulse', area: 1, location: 0 };
  }
}

/** Checks whether the active non-periodic parameters match that signal's defaults. */
export function areDefaultNonPeriodicParameters(parameters: NonPeriodicSignalParameters): boolean {
  const defaults = createDefaultNonPeriodicParameters(parameters.signalType);

  switch (parameters.signalType) {
    case 'unit-step': {
      const def = defaults as Extract<NonPeriodicSignalParameters, { signalType: 'unit-step' }>;
      return (
        parameters.amplitude === def.amplitude &&
        parameters.timeShift === def.timeShift &&
        parameters.dcOffset === def.dcOffset
      );
    }
    case 'ramp': {
      const def = defaults as Extract<NonPeriodicSignalParameters, { signalType: 'ramp' }>;
      return (
        parameters.slope === def.slope &&
        parameters.timeShift === def.timeShift &&
        parameters.dcOffset === def.dcOffset
      );
    }
    case 'exponential': {
      const def = defaults as Extract<NonPeriodicSignalParameters, { signalType: 'exponential' }>;
      return (
        parameters.amplitude === def.amplitude &&
        parameters.ratePerSecond === def.ratePerSecond &&
        parameters.referenceTime === def.referenceTime &&
        parameters.dcOffset === def.dcOffset
      );
    }
    case 'sinc': {
      const def = defaults as Extract<NonPeriodicSignalParameters, { signalType: 'sinc' }>;
      return (
        parameters.amplitude === def.amplitude &&
        parameters.scaleHz === def.scaleHz &&
        parameters.centerTime === def.centerTime &&
        parameters.dcOffset === def.dcOffset
      );
    }
    case 'unit-impulse': {
      const def = defaults as Extract<NonPeriodicSignalParameters, { signalType: 'unit-impulse' }>;
      return parameters.area === def.area && parameters.location === def.location;
    }
  }
}

export function getNonPeriodicDisplayName(signalType: NonPeriodicSignalType): string {
  assertValidType(signalType);
  return DISPLAY_NAMES[signalType];
}

export function getNonPeriodicShortLabel(signalType: NonPeriodicSignalType): string {
  assertValidType(signalType);
  return SHORT_LABELS[signalType];
}

export function getNonPeriodicDescription(signalType: NonPeriodicSignalType): string {
  assertValidType(signalType);
  return DESCRIPTIONS[signalType];
}

export function getNonPeriodicUnitsSummary(signalType: NonPeriodicSignalType): string {
  assertValidType(signalType);
  return UNITS_SUMMARIES[signalType];
}

/** Formats a clean substituted equation for any non-periodic signal. */
export function formatSubstitutedNonPeriodicEquation(
  parameters: NonPeriodicSignalParameters,
): string {
  assertValidType(parameters.signalType);

  switch (parameters.signalType) {
    case 'unit-step': {
      const amp = formatCompact(parameters.amplitude);
      const shift = formatShiftedTime(parameters.timeShift);
      const dc = formatSignedTerm(parameters.dcOffset);
      return `x(t) = ${amp} u(${shift})${dc}`;
    }
    case 'ramp': {
      const slope = formatCompact(parameters.slope);
      const shift = formatShiftedTime(parameters.timeShift);
      const dc = formatSignedTerm(parameters.dcOffset);
      return `x(t) = ${slope}(${shift})u(${shift})${dc}`;
    }
    case 'exponential': {
      const amp = formatCompact(parameters.amplitude);
      const rate = formatCompact(parameters.ratePerSecond);
      const shift = formatShiftedTime(parameters.referenceTime);
      const dc = formatSignedTerm(parameters.dcOffset);
      return `x(t) = ${amp} exp(${rate}(${shift}))${dc}`;
    }
    case 'sinc': {
      const amp = formatCompact(parameters.amplitude);
      const scale = formatCompact(parameters.scaleHz);
      const shift = formatShiftedTime(parameters.centerTime);
      const dc = formatSignedTerm(parameters.dcOffset);
      return `x(t) = ${amp} sinc(${scale}(${shift}))${dc}`;
    }
    case 'unit-impulse': {
      const area = formatCompact(parameters.area);
      const shift = formatShiftedTime(parameters.location);
      return `x(t) = ${area} δ(${shift})`;
    }
  }
}

/** Returns accurate continuity, category, units, and educational notes for the active signal. */
export function getNonPeriodicSignalProperties(
  parameters: NonPeriodicSignalParameters,
): NonPeriodicSignalPropertiesInfo {
  assertValidType(parameters.signalType);
  const signalLabel = DISPLAY_NAMES[parameters.signalType];
  const unitsSummary = UNITS_SUMMARIES[parameters.signalType];

  switch (parameters.signalType) {
    case 'unit-step': {
      const isConstant = parameters.amplitude === 0;
      return {
        signalFamily: 'Non-Periodic',
        signalType: 'unit-step',
        signalLabel,
        isConstant,
        isImpulse: false,
        signalCategory: isConstant ? 'Constant signal' : 'Discontinuous elementary signal',
        continuity: isConstant ? 'Continuous' : 'Discontinuous (right-continuous)',
        fundamentalPeriodLabel: isConstant ? 'Not uniquely defined' : 'Not periodic',
        unitsSummary,
        specialNote: isConstant
          ? `Amplitude is 0, so x(t) stays constant at ${formatCompact(parameters.dcOffset)}.`
          : `Right-continuous at t₀ = ${formatCompact(parameters.timeShift)} s: x(t₀) = ${formatCompact(parameters.amplitude + parameters.dcOffset)}.`,
      };
    }
    case 'ramp': {
      const isConstant = parameters.slope === 0;
      return {
        signalFamily: 'Non-Periodic',
        signalType: 'ramp',
        signalLabel,
        isConstant,
        isImpulse: false,
        signalCategory: isConstant ? 'Constant signal' : 'Causal piecewise-linear signal',
        continuity: isConstant ? 'Continuous' : 'Continuous, piecewise linear',
        fundamentalPeriodLabel: isConstant ? 'Not uniquely defined' : 'Not periodic',
        unitsSummary,
        specialNote: isConstant
          ? `Slope is 0 units/s, so x(t) stays constant at ${formatCompact(parameters.dcOffset)}.`
          : `Continuous corner at t₀ = ${formatCompact(parameters.timeShift)} s with slope changing from 0 to ${formatCompact(parameters.slope)} units/s.`,
      };
    }
    case 'exponential': {
      const isConstant = parameters.amplitude === 0 || parameters.ratePerSecond === 0;
      const modeLabel =
        parameters.amplitude === 0 || parameters.ratePerSecond === 0
          ? 'Constant signal'
          : parameters.ratePerSecond > 0
            ? 'Two-sided growing exponential'
            : 'Two-sided decaying exponential';
      return {
        signalFamily: 'Non-Periodic',
        signalType: 'exponential',
        signalLabel,
        isConstant,
        isImpulse: false,
        signalCategory: modeLabel,
        continuity: 'Continuous (smooth)',
        fundamentalPeriodLabel: isConstant ? 'Not uniquely defined' : 'Not periodic',
        unitsSummary,
        specialNote: isConstant
          ? `Constant value x(t) = ${formatCompact(parameters.amplitude + parameters.dcOffset)} across all time.`
          : `Two-sided (not gated by u(t)). x(tᵣ) = ${formatCompact(parameters.amplitude + parameters.dcOffset)} at tᵣ = ${formatCompact(parameters.referenceTime)} s.`,
      };
    }
    case 'sinc': {
      const isConstant = parameters.amplitude === 0 || parameters.scaleHz === 0;
      return {
        signalFamily: 'Non-Periodic',
        signalType: 'sinc',
        signalLabel,
        isConstant,
        isImpulse: false,
        signalCategory: isConstant ? 'Constant signal' : 'Normalized sinc signal',
        continuity: 'Continuous (smooth)',
        fundamentalPeriodLabel: isConstant ? 'Not uniquely defined' : 'Not periodic',
        unitsSummary,
        specialNote: isConstant
          ? `Constant value x(t) = ${formatCompact(parameters.amplitude + parameters.dcOffset)} (scale B = 0 or A = 0).`
          : `Uses sinc(z) = sin(πz)/(πz) with sinc(0) = 1. Peak ${formatCompact(parameters.amplitude + parameters.dcOffset)} at t꜀ = ${formatCompact(parameters.centerTime)} s; first zeros at ±${formatCompact(1 / parameters.scaleHz, 2)} s from center.`,
      };
    }
    case 'unit-impulse':
      return {
        signalFamily: 'Non-Periodic',
        signalType: 'unit-impulse',
        signalLabel,
        isConstant: false,
        isImpulse: true,
        signalCategory: 'Ideal Dirac delta distribution',
        continuity: 'Not an ordinary finite function',
        fundamentalPeriodLabel: 'Not periodic',
        unitsSummary,
        specialNote: `Area K = ${formatCompact(parameters.area)} at t₀ = ${formatCompact(parameters.location)} s. Arrow height is illustrative only.`,
      };
  }
}

/**
 * Computes readable vertical axis bounds for an ordinary finite-valued
 * non-periodic plot payload, considering both uniform samples and exact
 * critical-point values.
 */
export function calculateNonPeriodicYAxisBounds(plotData: NonPeriodicPlotData): YAxisBounds {
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const point of plotData.points) {
    if (!Number.isFinite(point.value)) {
      throw new RangeError('Non-periodic plot contains non-finite sample values.');
    }
    if (point.value < minY) minY = point.value;
    if (point.value > maxY) maxY = point.value;
  }

  for (const critical of plotData.criticalPoints) {
    if (!Number.isFinite(critical.value)) {
      throw new RangeError('Non-periodic plot contains non-finite critical-point values.');
    }
    if (critical.value < minY) minY = critical.value;
    if (critical.value > maxY) maxY = critical.value;
  }

  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    throw new RangeError('Cannot calculate Y-axis bounds from empty non-periodic plot data.');
  }

  if (minY === maxY) {
    const constantPad = 1;
    const yMin = minY - constantPad;
    const yMax = maxY + constantPad;
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      throw new RangeError('Calculated Y-axis bounds overflowed for constant signal.');
    }
    return { yMin, yMax };
  }

  const span = maxY - minY;
  if (!Number.isFinite(span)) {
    throw new RangeError('Vertical signal span overflowed while calculating Y-axis bounds.');
  }

  const padding = Math.max(span * 0.12, 0.2);
  const yMin = minY - padding;
  const yMax = maxY + padding;
  if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || yMin >= yMax) {
    throw new RangeError('Calculated non-periodic Y-axis bounds are invalid.');
  }

  return { yMin, yMax };
}
