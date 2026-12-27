/**
 * SignalScope Lightweight Harmonic-Frequency Analysis Engine
 *
 * Lists the first N (default/max 12) non-zero harmonic frequency components
 * `fn = n * f0` of SignalScope's existing periodic waveforms so students can
 * see why non-sinusoidal periodic signals cannot be judged solely by `Fs ≥ 2f0`:
 *
 *   - sine / cosine:  fundamental only (n = 1)
 *   - square:         odd harmonics (n = 1, 3, 5, …)
 *   - triangular:     odd harmonics (n = 1, 3, 5, …)
 *   - sawtooth:       all integer harmonics (n = 1, 2, 3, …)
 *
 * NOTE: This is intentionally NOT a Fourier Series synthesis engine, FFT, or
 * spectrum analyzer. It only explains harmonic locations relative to fN = Fs/2.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import { calculateAliasedFrequency } from './aliasing.ts';
import {
  calculateNyquistFrequency,
  getFrequencyTolerance,
} from './samplingTheory.ts';
import { isWaveformType, type WaveformType } from './waveforms.ts';

/** Hard upper bound on returned harmonic components. */
export const MAX_HARMONIC_COMPONENTS = 12;

export type HarmonicNyquistStatus = 'below-nyquist' | 'at-nyquist' | 'above-nyquist';

/** Single non-zero harmonic component `fn = order * f0`. */
export interface HarmonicComponent {
  /** Positive integer harmonic order n (1 = fundamental). */
  order: number;
  /** Harmonic frequency fn = n * f0 in Hz. */
  frequencyHz: number;
  /** Location of this harmonic relative to the sampler Nyquist frequency fN = Fs / 2. */
  status: HarmonicNyquistStatus;
  /** Positive folded alias frequency in [0, fN] when status === 'above-nyquist', else null. */
  aliasedFrequencyHz: number | null;
}

/** Result of analyzing harmonic locations against a sampling frequency. */
export interface HarmonicAnalysisResult {
  waveformType: WaveformType;
  fundamentalFrequencyHz: number;
  samplingFrequencyHz: number;
  nyquistFrequencyHz: number;
  /** True only for pure sine and cosine tones; ideal square/triangular/sawtooth are NOT band-limited. */
  isBandLimited: boolean;
  componentRule: string;
  harmonics: HarmonicComponent[];
  aliasedHarmonicCount: number;
  summary: string;
  bandLimitNote: string;
}

function getHarmonicRule(waveformType: WaveformType): {
  isBandLimited: boolean;
  componentRule: string;
  ordersForCount: (count: number) => number[];
  bandLimitNote: string;
} {
  switch (waveformType) {
    case 'sine':
    case 'cosine':
      return {
        isBandLimited: true,
        componentRule: 'Fundamental only (n = 1)',
        ordersForCount: () => [1],
        bandLimitNote:
          'A pure sinusoid contains only one frequency component (f₀), so it is strictly band-limited.',
      };
    case 'square':
      return {
        isBandLimited: false,
        componentRule: 'Odd harmonics (n = 1, 3, 5, …)',
        ordersForCount: (count) => Array.from({ length: count }, (_, idx) => 2 * idx + 1),
        bandLimitNote:
          'An ideal square wave contains infinitely many odd harmonics (1/n decay), so it is not strictly band-limited. Satisfying Fs ≥ 2f₀ alone ignores all higher harmonics and does not guarantee perfect reconstruction.',
      };
    case 'triangular':
      return {
        isBandLimited: false,
        componentRule: 'Odd harmonics (n = 1, 3, 5, …)',
        ordersForCount: (count) => Array.from({ length: count }, (_, idx) => 2 * idx + 1),
        bandLimitNote:
          'An ideal triangular wave contains infinitely many odd harmonics (1/n² decay), so it is not strictly band-limited. Its harmonics weaken faster than a square wave, but satisfying Fs ≥ 2f₀ alone still ignores higher harmonics.',
      };
    case 'sawtooth':
      return {
        isBandLimited: false,
        componentRule: 'All integer harmonics (n = 1, 2, 3, …)',
        ordersForCount: (count) => Array.from({ length: count }, (_, idx) => idx + 1),
        bandLimitNote:
          'An ideal sawtooth wave contains infinitely many even and odd harmonics (1/n decay), so it is not strictly band-limited. Satisfying Fs ≥ 2f₀ alone ignores higher harmonics that fold back and distort the waveform.',
      };
    default: {
      const exhaustiveCheck: never = waveformType;
      throw new RangeError(`Unsupported waveform type: ${String(exhaustiveCheck)}.`);
    }
  }
}

/**
 * Computes up to `maxComponents` (bounded to `[1, 12]`) non-zero harmonic
 * frequencies of a periodic waveform and classifies each against `fN = Fs / 2`.
 */
export function analyzeWaveformHarmonics(
  waveformType: WaveformType,
  fundamentalFrequencyHz: number,
  samplingFrequencyHz: number,
  maxComponents: number = MAX_HARMONIC_COMPONENTS,
): HarmonicAnalysisResult {
  if (!isWaveformType(waveformType)) {
    throw new RangeError(`Unsupported waveform type: ${String(waveformType)}.`);
  }
  if (!Number.isFinite(fundamentalFrequencyHz) || fundamentalFrequencyHz < 0) {
    throw new RangeError(
      `Fundamental frequency must be a finite non-negative number. Received: ${fundamentalFrequencyHz}`,
    );
  }
  if (
    !Number.isInteger(maxComponents) ||
    maxComponents < 1 ||
    maxComponents > MAX_HARMONIC_COMPONENTS
  ) {
    throw new RangeError(
      `maxComponents must be an integer between 1 and ${MAX_HARMONIC_COMPONENTS}. Received: ${maxComponents}`,
    );
  }

  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);
  const rule = getHarmonicRule(waveformType);

  if (fundamentalFrequencyHz === 0) {
    return {
      waveformType,
      fundamentalFrequencyHz: 0,
      samplingFrequencyHz,
      nyquistFrequencyHz,
      isBandLimited: rule.isBandLimited,
      componentRule: rule.componentRule,
      harmonics: [],
      aliasedHarmonicCount: 0,
      summary: 'Fundamental frequency is 0 Hz (constant signal with no oscillating harmonics).',
      bandLimitNote: rule.bandLimitNote,
    };
  }

  const orders = rule.ordersForCount(maxComponents);
  const harmonics: HarmonicComponent[] = [];
  let aliasedHarmonicCount = 0;

  for (const order of orders) {
    const frequencyHz = order * fundamentalFrequencyHz;
    if (!Number.isFinite(frequencyHz)) {
      throw new RangeError(
        `Harmonic frequency overflowed for order=${order}, f0=${fundamentalFrequencyHz} Hz.`,
      );
    }

    const tol = getFrequencyTolerance(frequencyHz, nyquistFrequencyHz);
    let status: HarmonicNyquistStatus;
    let aliasedFrequencyHz: number | null = null;

    if (frequencyHz > nyquistFrequencyHz + tol) {
      status = 'above-nyquist';
      aliasedFrequencyHz = calculateAliasedFrequency(
        frequencyHz,
        samplingFrequencyHz,
      ).aliasFrequencyHz;
      aliasedHarmonicCount += 1;
    } else if (Math.abs(frequencyHz - nyquistFrequencyHz) <= tol) {
      status = 'at-nyquist';
    } else {
      status = 'below-nyquist';
    }

    harmonics.push({
      order,
      frequencyHz,
      status,
      aliasedFrequencyHz,
    });
  }

  const totalListed = harmonics.length;
  const summary = rule.isBandLimited
    ? aliasedHarmonicCount > 0
      ? `The fundamental (${fundamentalFrequencyHz} Hz) exceeds the Nyquist frequency (${nyquistFrequencyHz} Hz) and aliases.`
      : `The fundamental (${fundamentalFrequencyHz} Hz) is within the Nyquist frequency (${nyquistFrequencyHz} Hz).`
    : `${aliasedHarmonicCount} of the first ${totalListed} listed harmonics exceed fN = ${nyquistFrequencyHz} Hz and fold back (alias) when sampled at Fs = ${samplingFrequencyHz} Hz.`;

  return {
    waveformType,
    fundamentalFrequencyHz,
    samplingFrequencyHz,
    nyquistFrequencyHz,
    isBandLimited: rule.isBandLimited,
    componentRule: rule.componentRule,
    harmonics,
    aliasedHarmonicCount,
    summary,
    bandLimitNote: rule.bandLimitNote,
  };
}
