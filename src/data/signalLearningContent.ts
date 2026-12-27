/**
 * Structured educational learning content for all ten SignalScope signals.
 *
 * Equations are imported directly from `signalDisplay.ts` and
 * `nonPeriodicDisplay.ts` so learning text stays strictly synchronized with
 * the mathematical engines.
 */

import type { NonPeriodicSignalType } from '../logic/nonPeriodicSignals.ts';
import type { WaveformType } from '../logic/waveforms.ts';
import {
  GENERAL_NON_PERIODIC_EQUATIONS,
  type SignalFamily,
} from '../utils/nonPeriodicDisplay.ts';
import { GENERAL_SIGNAL_EQUATIONS } from '../utils/signalDisplay.ts';

export interface ParameterEffectItem {
  readonly symbol: string;
  readonly name: string;
  readonly effect: string;
}

interface BaseLearningEntry {
  readonly title: string;
  readonly equation: string;
  readonly definition: string;
  readonly properties: readonly string[];
  readonly parameterEffects: readonly ParameterEffectItem[];
  readonly observations: readonly string[];
  readonly specialCases: readonly string[];
}

export interface PeriodicLearningEntry extends BaseLearningEntry {
  readonly family: 'periodic';
  readonly signalType: WaveformType;
}

export interface NonPeriodicLearningEntry extends BaseLearningEntry {
  readonly family: 'non-periodic';
  readonly signalType: NonPeriodicSignalType;
}

export type SignalLearningEntry = PeriodicLearningEntry | NonPeriodicLearningEntry;

/** Learning content for the five supported continuous-time periodic waveforms. */
export const PERIODIC_LEARNING_CONTENT: Readonly<Record<WaveformType, PeriodicLearningEntry>> = {
  sine: {
    family: 'periodic',
    signalType: 'sine',
    title: 'Sine Wave',
    equation: GENERAL_SIGNAL_EQUATIONS.sine,
    definition:
      'A smooth, infinitely differentiable periodic sinusoid that oscillates symmetrically around the DC offset D. It is the foundational building block of harmonic and Fourier analysis.',
    properties: [
      'Continuous everywhere with smooth curvature and no sharp corners.',
      'Periodic with fundamental period T = 1/f seconds when A ≠ 0 and f > 0.',
      'Spans the bounded vertical range [D − |A|, D + |A|].',
      'At zero phase (φ = 0) and zero offset (D = 0), x(0) = 0 with positive initial slope.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets peak deviation above and below the DC offset D.' },
      { symbol: 'f', name: 'Frequency', effect: 'Controls how many full cycles occur per second (Hz).' },
      { symbol: 'φ', name: 'Phase', effect: 'Shifts the wave horizontally in time; increasing φ shifts it left.' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts the entire waveform vertically without changing its shape.' },
    ],
    observations: [
      'In each cycle, sine reaches +A + D at a quarter period after an upward crossing of D and −A + D half a period later.',
      'Doubling the frequency halves the period T and compresses the wave horizontally.',
      'Phase is shown in degrees on the slider and converted to radians in the equation to match 2πft.',
    ],
    specialCases: [
      'If A = 0 or f = 0, the signal becomes constant (x(t) = D or x(t) = A sin(φ) + D) and has no unique finite fundamental period.',
      'A phase shift of +90° (π/2 rad) transforms sin(2πft + π/2) into cos(2πft).',
    ],
  },
  cosine: {
    family: 'periodic',
    signalType: 'cosine',
    title: 'Cosine Wave',
    equation: GENERAL_SIGNAL_EQUATIONS.cosine,
    definition:
      'A smooth periodic sinusoid with the exact same periodicity and shape as a sine wave, offset by a quarter cycle (90° or π/2 radians).',
    properties: [
      'Same periodicity as sine: fundamental period T = 1/f seconds when A ≠ 0 and f > 0.',
      'Continuous and smooth everywhere across all real time t.',
      'Zero-phase cosine starts at its positive maximum (+A + D) when amplitude A is positive.',
      'Even symmetry about t = 0 when φ = 0 and D = 0: cos(−2πft) = cos(2πft).',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets peak deviation from D; when A > 0 and φ = 0, x(0) = A + D.' },
      { symbol: 'f', name: 'Frequency', effect: 'Controls cycles per second (Hz) and sets T = 1/f.' },
      { symbol: 'φ', name: 'Phase', effect: 'Shifts the wave horizontally; φ = −90° (270°) aligns cosine with sine.' },
      { symbol: 'D', name: 'DC Offset', effect: 'Moves the vertical baseline up or down by D.' },
    ],
    observations: [
      'At equal frequency, sine and cosine always differ by a quarter cycle (T/4 seconds, or π/2 rad).',
      'Zero-phase cosine crosses D downward at T/4 and reaches its minimum −A + D at T/2.',
    ],
    specialCases: [
      'When A = 0 or f = 0, the signal reduces to a constant line with no unique fundamental period.',
      'Phase shift φ = 180° (π rad) inverts the cosine about its DC level D.',
    ],
  },
  square: {
    family: 'periodic',
    signalType: 'square',
    title: 'Square Wave',
    equation: GENERAL_SIGNAL_EQUATIONS.square,
    definition:
      'A symmetric two-level periodic waveform with a 50% duty cycle. It alternates between a high level (+A + D) and a low level (−A + D) every half period.',
    properties: [
      'Symmetric 50% duty cycle: spends half of each period high and half low.',
      'Two constant flat levels: +A + D and −A + D.',
      'Discontinuous vertical transitions occur every half period (T/2 seconds).',
      'Right-continuous convention: at u = 0 the value is +A + D; at u = 0.5 the value is −A + D.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets the distance from D to both constant levels (peak-to-peak height is 2|A|).' },
      { symbol: 'f', name: 'Frequency', effect: 'Controls transition rate; transitions occur every 1/(2f) seconds.' },
      { symbol: 'φ', name: 'Phase', effect: 'Moves transition boundaries horizontally using u = frac(ft + φ/360°).' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts both high and low levels vertically by D.' },
    ],
    observations: [
      'SignalScope inserts exact left/right boundary pairs at every transition so vertical jumps never slant diagonally.',
      'The right-continuous normalized-cycle formula avoids the zero-crossing glitch produced by sign(sin(ωt)).',
    ],
    specialCases: [
      'If A = 0 or f = 0, no transitions occur and the waveform becomes constant.',
      'When a transition falls right on the left edge of the visible window (t = startTime), only the right-continuous value lies inside the interval.',
    ],
  },
  triangular: {
    family: 'periodic',
    signalType: 'triangular',
    title: 'Triangular Wave',
    equation: GENERAL_SIGNAL_EQUATIONS.triangular,
    definition:
      'A continuous periodic piecewise-linear waveform that rises and falls at constant equal magnitudes of slope between −A + D and +A + D.',
    properties: [
      'Continuous everywhere with no jump discontinuities.',
      'Sharp corners (non-differentiable points) occur at every maximum and minimum.',
      'Rises linearly for half a period (0 ≤ u < 0.5) and falls linearly for the other half (0.5 ≤ u < 1).',
      'Fundamental period T = 1/f seconds when A ≠ 0 and f > 0.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Controls peak height above and below D and scales the magnitude of the linear slopes.' },
      { symbol: 'f', name: 'Frequency', effect: 'Compresses each period, making both the rising and falling ramps steeper.' },
      { symbol: 'φ', name: 'Phase', effect: 'Shifts the corners horizontally via u = frac(ft + φ/360°).' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts the entire triangle wave vertically by D.' },
    ],
    observations: [
      'At φ = 0 and D = 0, the wave starts at −A at u = 0, peaks at +A at u = 0.5, and returns to −A at u = 1.',
      'Exact corner vertices are preserved during chart conversion without duplicating timestamps.',
    ],
    specialCases: [
      'If A = 0 or f = 0, the waveform flattens into a constant signal.',
      'The slope magnitude is always 4|A|f units per second on every linear segment.',
    ],
  },
  sawtooth: {
    family: 'periodic',
    signalType: 'sawtooth',
    title: 'Sawtooth Wave',
    equation: GENERAL_SIGNAL_EQUATIONS.sawtooth,
    definition:
      'A rising periodic ramp that increases linearly from −A + D toward +A + D over one full period, then resets instantaneously back to −A + D.',
    properties: [
      'Piecewise linear with a single constant rising slope of 2Af units/s across each open period.',
      'Discontinuous instantaneous reset occurs once every period at integer values of ft + φ/360°.',
      'Right-continuous convention: at each cycle boundary (u = 0), x(t) = −A + D.',
      'Fundamental period T = 1/f seconds when A ≠ 0 and f > 0.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets ramp bounds from −A + D up to +A + D (total jump height 2|A|).' },
      { symbol: 'f', name: 'Frequency', effect: 'Determines how often resets occur (every T = 1/f seconds).' },
      { symbol: 'φ', name: 'Phase', effect: 'Shifts reset times horizontally via u = frac(ft + φ/360°).' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts the entire rising ramp vertically by D.' },
    ],
    observations: [
      'Unlike the square wave (two jumps per period), the sawtooth wave has exactly one jump discontinuity per period.',
      'The chart inserts (t, +A + D) followed by (t, −A + D) at each reset so the drop appears strictly vertical.',
    ],
    specialCases: [
      'If A = 0 or f = 0, the signal is constant and no resets occur.',
      'At t = startTime when u = 0, only the post-reset value (−A + D) lies inside the plot window.',
    ],
  },
};

/** Learning content for the five supported non-periodic and elementary signals. */
export const NON_PERIODIC_LEARNING_CONTENT: Readonly<
  Record<NonPeriodicSignalType, NonPeriodicLearningEntry>
> = {
  'unit-step': {
    family: 'non-periodic',
    signalType: 'unit-step',
    title: 'Unit Step',
    equation: GENERAL_NON_PERIODIC_EQUATIONS['unit-step'],
    definition:
      'A fundamental causal switching signal that remains at D for all t < t₀ and switches instantaneously to A + D for all t ≥ t₀.',
    properties: [
      'Non-periodic with a single jump discontinuity at t = t₀ when A ≠ 0.',
      'Right-continuous convention: u(0) = 1, so x(t₀) = A + D.',
      'Value before transition (left limit as t → t₀⁻) is D.',
      'Value at and after transition (t ≥ t₀) is A + D.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets the step height added when t ≥ t₀ (negative A steps downward).' },
      { symbol: 't₀', name: 'Time Shift', effect: 'Moves the transition time left (t₀ < 0) or right (t₀ > 0).' },
      { symbol: 'D', name: 'DC Offset', effect: 'Sets the baseline level before the step and shifts the post-step level by D.' },
    ],
    observations: [
      'Increasing t₀ delays the step; decreasing t₀ advances it.',
      'SignalScope preserves the exact left limit (t₀, D) and right value (t₀, A + D) to draw a vertical step edge.',
    ],
    specialCases: [
      'If A = 0, the jump disappears and x(t) = D everywhere.',
      'If t₀ lies outside the visible time window, the plot shows only a constant line (D if t₀ > end, or A + D if t₀ < start).',
    ],
  },
  ramp: {
    family: 'non-periodic',
    signalType: 'ramp',
    title: 'Ramp',
    equation: GENERAL_NON_PERIODIC_EQUATIONS.ramp,
    definition:
      'A causal piecewise-linear signal that stays flat at D for t ≤ t₀ and changes linearly with constant slope m for t > t₀.',
    properties: [
      'Continuous everywhere, including at the transition corner t = t₀ where x(t₀) = D.',
      'Slope changes abruptly from 0 (for t < t₀) to m units/s (for t > t₀).',
      'Non-periodic and unbounded as t → +∞ whenever m ≠ 0.',
      'The derivative of the standard ramp r(t) = t·u(t) is the unit step u(t).',
    ],
    parameterEffects: [
      { symbol: 'm', name: 'Slope', effect: 'Controls the rate of rise (m > 0) or fall (m < 0) in signal units per second.' },
      { symbol: 't₀', name: 'Time Shift', effect: 'Moves the corner where linear growth or decay begins.' },
      { symbol: 'D', name: 'DC Offset', effect: 'Sets the constant baseline value for t ≤ t₀ and shifts the entire ramp vertically.' },
    ],
    observations: [
      'Notice the sharp corner at t₀: the function is continuous there, but its slope (derivative) jumps from 0 to m.',
      'The exact corner vertex (t₀, D) is merged into the plot so it is never rounded off by uniform sampling.',
    ],
    specialCases: [
      'If m = 0, the ramp flattens into a constant signal x(t) = D.',
      'A negative slope (m < 0) creates a downward linear ramp after t₀.',
    ],
  },
  exponential: {
    family: 'non-periodic',
    signalType: 'exponential',
    title: 'Exponential',
    equation: GENERAL_NON_PERIODIC_EQUATIONS.exponential,
    definition:
      'A smooth two-sided time-shifted exponential defined for all real time t (not multiplied by u(t − tᵣ)). It passes through (tᵣ, A + D) regardless of the rate a.',
    properties: [
      'Infinitely smooth and continuous everywhere with no artificial critical points or corners.',
      'Positive exponent rate (a > 0) produces exponential growth as t increases.',
      'Negative exponent rate (a < 0) produces exponential decay as t increases.',
      'At reference time t = tᵣ, exp(0) = 1 so x(tᵣ) = A + D.',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Scales the exponential term; sets vertical deviation from D at t = tᵣ.' },
      { symbol: 'a', name: 'Exponent Rate', effect: 'Sets growth (a > 0) or decay (a < 0) rate in s⁻¹; larger |a| bends faster.' },
      { symbol: 'tᵣ', name: 'Reference Time', effect: 'Shifts the curve horizontally so that x(tᵣ) = A + D.' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts the horizontal asymptote from 0 to D.' },
    ],
    observations: [
      'Because this is a two-sided exponential, it does NOT start at zero for t < tᵣ: decaying curves grow large to the left.',
      'Adaptive resolution adds extra samples per e-fold change (|a| · Δt) so steep curves stay smooth.',
    ],
    specialCases: [
      'When rate a = 0, exp(0) = 1 everywhere, producing the constant signal x(t) = A + D.',
      'When amplitude A = 0, the signal is constant at x(t) = D.',
    ],
  },
  sinc: {
    family: 'non-periodic',
    signalType: 'sinc',
    title: 'Sinc',
    equation: GENERAL_NON_PERIODIC_EQUATIONS.sinc,
    definition:
      'The normalized sinc signal, defined as sinc(z) = sin(πz)/(πz) for z ≠ 0 and sinc(0) = 1. It is central to ideal low-pass filtering and the sampling theorem.',
    properties: [
      'Smooth and continuous everywhere, with symmetric lobes around the centre t꜀.',
      'Central maximum (or minimum if A < 0) occurs at t = t꜀ with exact value x(t꜀) = A + D.',
      'Oscillating side lobes decay in amplitude as 1 / |πB(t − t꜀)|.',
      'Crosses the DC baseline D evenly at t = t꜀ ± n/B for non-zero integers n = ±1, ±2, ±3, …',
    ],
    parameterEffects: [
      { symbol: 'A', name: 'Amplitude', effect: 'Sets the central peak deviation from D and scales every side lobe proportionally.' },
      { symbol: 'B', name: 'Scale (Hz)', effect: 'Controls lobe width; increasing B narrows the main lobe and increases side-lobe density.' },
      { symbol: 't꜀', name: 'Centre Time', effect: 'Translates the main lobe and all side lobes horizontally.' },
      { symbol: 'D', name: 'DC Offset', effect: 'Shifts the resting baseline and central peak vertically by D.' },
    ],
    observations: [
      'Because sinc(t) is the impulse response of an ideal low-pass filter, its main lobe concentrates energy while side lobes cause ringing.',
      'In sampling theory, normalized sinc functions interpolate bandlimited signals exactly from Nyquist-rate samples.',
      'Try zooming out to −4 to +4 s (or selecting the Normalized Sinc preset) to clearly inspect multiple side lobes.',
    ],
    specialCases: [
      'At t = t꜀, direct division sin(0)/0 is indeterminate; the engine evaluates sinc(0) = 1 and uses a 4th-order Taylor expansion near zero.',
      'When scale B = 0 Hz, sinc(0) = 1 everywhere, producing the constant signal x(t) = A + D.',
    ],
  },
  'unit-impulse': {
    family: 'non-periodic',
    signalType: 'unit-impulse',
    title: 'Unit Impulse',
    equation: GENERAL_NON_PERIODIC_EQUATIONS['unit-impulse'],
    definition:
      'The ideal Dirac delta distribution δ(t − t₀), scaled by strength (integral area) K. It is NOT an ordinary finite-valued function; it is defined by its unit area and sifting property.',
    properties: [
      'Distribution (generalized function), not an ordinary function with a finite peak amplitude.',
      'Defined by its finite integral area: ∫ K δ(t − t₀) dt = K.',
      'Zero everywhere except at its exact location t = t₀.',
      'Sifting property: ∫ x(t) δ(t − t₀) dt = x(t₀) for any signal continuous at t₀.',
    ],
    parameterEffects: [
      { symbol: 'K', name: 'Impulse Area', effect: 'Sets the signed integral strength (positive arrow points up, negative points down, K = 0 has zero strength).' },
      { symbol: 't₀', name: 'Impulse Location', effect: 'Moves the impulse along the horizontal time axis in seconds.' },
    ],
    observations: [
      'The displayed vertical arrow height is illustrative only — it does NOT represent a finite amplitude.',
      'SignalScope renders the impulse with a dedicated SVG diagram instead of generating fake finite (t, y) sample spikes.',
    ],
    specialCases: [
      'When K = 0, the distribution has zero strength and is drawn as an open marker on the horizontal axis at t₀.',
      'When t₀ lies outside the visible time window, no arrow is drawn and an out-of-range notice appears.',
    ],
  },
};

/** Retrieves periodic learning content for the specified waveform. */
export function getPeriodicLearningContent(waveformType: WaveformType): PeriodicLearningEntry {
  return PERIODIC_LEARNING_CONTENT[waveformType];
}

/** Retrieves non-periodic learning content for the specified signal. */
export function getNonPeriodicLearningContent(
  signalType: NonPeriodicSignalType,
): NonPeriodicLearningEntry {
  return NON_PERIODIC_LEARNING_CONTENT[signalType];
}

/** Convenience lookup for either signal family. */
export function getLearningContent(
  family: SignalFamily,
  signalType: WaveformType | NonPeriodicSignalType,
): SignalLearningEntry {
  if (family === 'periodic') {
    return PERIODIC_LEARNING_CONTENT[signalType as WaveformType];
  }
  return NON_PERIODIC_LEARNING_CONTENT[signalType as NonPeriodicSignalType];
}
