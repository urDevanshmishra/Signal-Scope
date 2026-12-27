/**
 * SignalScope Phase 5B Educational Content for the Fourier Series Laboratory
 *
 * Pure data module with concise, beginner-friendly explanations tailored to
 * each of the five existing periodic waveforms.
 */

import type { WaveformType } from '../logic/waveforms.ts';

export interface FourierWaveformGuide {
  waveformType: WaveformType;
  harmonicPattern: string;
  amplitudeDecay: string;
  summary: string;
  tip: string;
}

export interface GibbsPhenomenonGuide {
  hasJumpDiscontinuity: boolean;
  headline: string;
  summary: string;
  points: readonly string[];
}

export const FOURIER_SERIES_BASICS = {
  whatIsFourier:
    'A periodic waveform can be built by adding together a constant DC offset and a collection of sine and cosine waves whose frequencies are integer multiples of the fundamental frequency.',
  generalEquation: 'x(t) = C₀ + Σ [aₙ cos(2πnf₀t) + bₙ sin(2πnf₀t)]',
  finiteSumNote:
    'Here the sum stops at your selected maximum harmonic order N, so non-sinusoidal waveforms are shown as finite approximations.',
  fundamentalEquation: 'f₀ = 1 / T₀',
  fundamentalNote:
    'The fundamental frequency f₀ is the repetition rate of the periodic waveform (cycles per second).',
  harmonicsEquation: 'fₙ = n · f₀',
  harmonicsNote:
    'Each harmonic oscillates at an integer multiple n of the fundamental frequency.',
  coefficientsNote:
    'The cosine coefficient aₙ controls the cosine contribution, and the sine coefficient bₙ controls the sine contribution. Together they determine the harmonic amplitude Aₙ = √(aₙ² + bₙ²) and phase θₙ.',
  dcComponentNote:
    'The DC component C₀ shifts the entire waveform vertically and equals the average value of one full period.',
  zeroFrequencyNote:
    'At f₀ = 0 Hz, the signal is completely constant (no oscillation occurs). There are no oscillating harmonic components, and the Fourier representation consists only of the constant DC value evaluated at t = 0.',
  samplingConnectionNote:
    'Even if the fundamental frequency is below the Nyquist frequency (fN = Fs / 2), higher harmonics may exceed it and alias when sampled.',
  nonBandLimitedNote:
    'Ideal square, triangular, and sawtooth waves contain infinitely many harmonics. Displaying up to order N = 50 does not make them strictly band-limited.',
} as const;

const WAVEFORM_GUIDES: Readonly<Record<WaveformType, FourierWaveformGuide>> = {
  sine: {
    waveformType: 'sine',
    harmonicPattern: 'Fundamental only (n = 1)',
    amplitudeDecay: 'No higher harmonics',
    summary:
      'A pure sine wave already consists of a single sinusoidal frequency. Only the fundamental component (n = 1) is required.',
    tip: 'Notice that increasing the maximum order past 1 leaves the approximation unchanged because all higher coefficients are zero.',
  },
  cosine: {
    waveformType: 'cosine',
    harmonicPattern: 'Fundamental only (n = 1)',
    amplitudeDecay: 'No higher harmonics',
    summary:
      'A pure cosine wave is already a single sinusoidal component. Only the fundamental harmonic (n = 1) is needed.',
    tip: 'With zero phase, a₁ carries the full amplitude A while b₁ = 0; shifting phase trades energy between a₁ and b₁ while keeping A₁ constant.',
  },
  square: {
    waveformType: 'square',
    harmonicPattern: 'Odd harmonics only (n = 1, 3, 5, …)',
    amplitudeDecay: 'Proportional to 1/n',
    summary:
      'A 50% duty-cycle square wave contains only odd harmonics whose amplitudes decay slowly as 1/n. Higher odd terms sharpen the vertical transitions and flatten the plateaus.',
    tip: 'Try stepping N from 1 → 3 → 5 → 9 → 19 to watch the violet sum hug the cyan square wave while ringing narrows near the jumps.',
  },
  triangular: {
    waveformType: 'triangular',
    harmonicPattern: 'Odd harmonics only (n = 1, 3, 5, …)',
    amplitudeDecay: 'Proportional to 1/n²',
    summary:
      'A triangular wave also uses only odd harmonics, but its amplitudes shrink much faster (1/n²) because the waveform is continuous with no vertical jumps.',
    tip: 'Even at N = 5, the approximation closely tracks the cyan triangle—compare that against the square wave at the same order.',
  },
  sawtooth: {
    waveformType: 'sawtooth',
    harmonicPattern: 'All integer harmonics (n = 1, 2, 3, …)',
    amplitudeDecay: 'Proportional to 1/n',
    summary:
      'A rising sawtooth wave lacks half-wave symmetry, so it requires both even and odd integer harmonics decaying as 1/n to build the linear ramp and sudden reset.',
    tip: 'Because every integer order is active, maximum order N = 9 includes 9 non-zero components—nearly twice as many as a square wave at N = 9.',
  },
};

export function getFourierWaveformGuide(waveformType: WaveformType): FourierWaveformGuide {
  return WAVEFORM_GUIDES[waveformType];
}

export function getGibbsPhenomenonGuide(waveformType: WaveformType): GibbsPhenomenonGuide {
  if (waveformType === 'square' || waveformType === 'sawtooth') {
    return {
      hasJumpDiscontinuity: true,
      headline: 'Gibbs Phenomenon (Discontinuous Waveform)',
      summary:
        'A finite Fourier Series overshoots right beside jump discontinuities. This is a true mathematical property of partial sums, not a plotting bug.',
      points: [
        'Increasing maximum harmonic order N squeezes the ripples into a narrower region around each jump.',
        'In the ideal mathematical limit, the peak overshoot right next to a jump does not vanish completely.',
        'Exactly at the discontinuity timestamp, the Fourier sum evaluates to the midpoint between the left and right limits (rather than the original right-continuous value).',
      ],
    };
  }

  if (waveformType === 'triangular') {
    return {
      hasJumpDiscontinuity: false,
      headline: 'Smooth Convergence (No Jump Discontinuity)',
      summary:
        'Because the triangular wave is continuous everywhere, its Fourier coefficients decay rapidly (1/n²) and the partial sums converge smoothly.',
      points: [
        'It does not exhibit the same jump-discontinuity Gibbs overshoot seen in square and sawtooth waves.',
        'Higher odd harmonics primarily sharpen the slope reversal at each corner.',
      ],
    };
  }

  return {
    hasJumpDiscontinuity: false,
    headline: 'Exact at First Harmonic',
    summary:
      'Pure sine and cosine waves are infinitely smooth and already coincide with their first harmonic (n = 1).',
    points: [
      'No overshoot or convergence error exists because all harmonics above n = 1 have zero amplitude.',
    ],
  };
}
