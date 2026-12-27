/**
 * Educational explanations for SignalScope's three representation modes
 * (`continuous`, `discrete`, and `compare`).
 *
 * Pure TypeScript module with zero React or DOM dependencies.
 */

import type { RepresentationMode } from '../utils/samplingDisplay.ts';

export interface RepresentationLearningEntry {
  readonly mode: RepresentationMode;
  readonly heading: string;
  readonly equation: string;
  readonly summary: string;
  readonly bullets: readonly string[];
  readonly distinctionNote: string;
  readonly scopeNote: string;
}

export const DISCRETE_IMPULSE_EDUCATION_NOTE =
  'The continuous-time Dirac delta δ(t − t₀) is a distribution defined by its area, not a finite-valued function, so it cannot be sampled pointwise. The discrete-time unit sample δ[n − n₀] is a separate native sequence equal to K at n = n₀ and 0 elsewhere.';

export const REPRESENTATION_LEARNING_CONTENT: Readonly<
  Record<RepresentationMode, RepresentationLearningEntry>
> = {
  continuous: {
    mode: 'continuous',
    heading: 'Continuous-Time View',
    equation: 'xc(t)  for every real-valued t ∈ ℝ',
    summary:
      'A continuous-time signal is defined at every instant along the horizontal time axis. The smooth line shown on screen is a visual rendering of that mathematical function.',
    bullets: [
      'Time t is a continuous real variable measured in seconds (s).',
      'Sharp jumps (square, sawtooth, unit step) keep their exact right-continuous values.',
      'Your computer evaluates closely spaced visual plotting points solely to draw the curve cleanly.',
    ],
    distinctionNote:
      'Plotting resolution (points drawn on screen) is NOT a physical sampling frequency (Fs). Changing the window size or screen width does not sample the signal.',
    scopeNote:
      'Switch to Discrete-Time or Compare mode to inspect integer-indexed samples x[n] = xc(n/Fs).',
  },
  discrete: {
    mode: 'discrete',
    heading: 'Discrete-Time View',
    equation: 'x[n] = xc(n / Fs),   Ts = 1 / Fs,   tn = n / Fs',
    summary:
      'A discrete-time signal is an integer-indexed sequence of individual values rather than a continuous curve. Each vertical stem rises from zero to the value x[n] at integer index n.',
    bullets: [
      'Horizontal axis shows the integer sample index n (…, −2, −1, 0, 1, 2, …).',
      'Sampling interval Ts = 1 / Fs is the fixed spacing in seconds between consecutive samples.',
      'Each sample timestamp is tn = n / Fs, evaluated directly from the exact mathematical signal equation.',
    ],
    distinctionNote:
      'Samples are shown as isolated stems and markers — never connected with a continuous line — because values between integer indices are undefined in x[n].',
    scopeNote:
      'How accurately a sequence captures a continuous signal depends on bandwidth and sampling conditions; Nyquist analysis and aliasing belong to a later module.',
  },
  compare: {
    mode: 'compare',
    heading: 'Continuous vs. Discrete Comparison',
    equation: 'x[n] = xc(tn)  at equally spaced instants  tn = n · Ts = n / Fs',
    summary:
      'Both representations share the same physical time axis (in seconds). The continuous curve shows xc(t) everywhere, while each stem marks an exact evaluated sample at tn = n / Fs.',
    bullets: [
      'Increasing sampling frequency Fs shrinks Ts = 1 / Fs and places more sample stems across the same time window.',
      'When a sample lands exactly on a square, sawtooth, or unit-step discontinuity, the stem uses the right-continuous value.',
      'Hover any sample marker to inspect its integer index n, exact sample time tn, and amplitude x[n].',
    ],
    distinctionNote:
      'The smooth background curve uses visual plotting resolution for display only; the sample stems reflect the chosen physical sampling frequency Fs.',
    scopeNote:
      'Reconstruction quality depends on signal bandwidth and sampling conditions. Actual Nyquist criterion checks and aliasing detection are reserved for a later module.',
  },
};

export function getRepresentationLearningContent(
  mode: RepresentationMode,
): RepresentationLearningEntry {
  return REPRESENTATION_LEARNING_CONTENT[mode];
}
