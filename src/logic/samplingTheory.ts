/**
 * SignalScope Sampling Theory Mathematical Engine
 *
 * Implements fundamental Nyquist–Shannon sampling calculations and
 * signal-type-aware bandwidth assessments:
 *
 *   - Nyquist frequency:  fN = Fs / 2         (half the actual sampling frequency)
 *   - Nyquist rate:       Fs,min = 2 * fmax   (minimum theoretical Fs for a band-limited signal)
 *
 * IMPORTANT DISTINCTION:
 *   - Nyquist Rate describes the SIGNAL's minimum required sampling frequency.
 *   - Nyquist Frequency describes the SAMPLER's highest unambiguously representable frequency.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import type { NonPeriodicSignalParameters } from './nonPeriodicSignals.ts';

/** Scale-aware relative tolerance for floating-point frequency comparisons. */
export const FREQUENCY_COMPARISON_TOLERANCE = 1e-9;

/** Classification of a sampling frequency relative to a signal's theoretical Nyquist rate. */
export type SamplingStatus =
  | 'above-nyquist'
  | 'at-nyquist'
  | 'below-nyquist'
  | 'not-band-limited'
  | 'unknown';

/** Structured result returned by `assessSampling()` and non-band-limited helpers. */
export interface SamplingAssessment {
  samplingFrequencyHz: number;
  maxFrequencyHz: number | null;
  nyquistFrequencyHz: number;
  nyquistRateHz: number | null;
  status: SamplingStatus;
  headline: string;
  explanation: string;
  practicalGuidance: string;
}

/** Bandwidth guidance metadata for a non-periodic continuous-time signal. */
export interface SignalBandwidthGuidance {
  signalType: NonPeriodicSignalParameters['signalType'];
  isBandLimited: boolean;
  /** Exact theoretical maximum frequency (Hz) for band-limited signals, otherwise null. */
  maxFrequencyHz: number | null;
  /** Exact theoretical Nyquist rate (Hz) for band-limited signals, otherwise null. */
  nyquistRateHz: number | null;
  label: string;
  explanation: string;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-15 ? 0 : value;
}

function assertPositiveSamplingFrequency(samplingFrequencyHz: number): void {
  if (!Number.isFinite(samplingFrequencyHz) || samplingFrequencyHz <= 0) {
    throw new RangeError(
      `Sampling frequency must be a finite positive number. Received: ${samplingFrequencyHz}`,
    );
  }
}

function assertNonNegativeFrequency(frequencyHz: number, label: string): void {
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    throw new RangeError(`${label} must be a finite non-negative number. Received: ${frequencyHz}`);
  }
}

/**
 * Returns the scale-aware floating-point tolerance for comparing two frequencies
 * around the given magnitudes.
 */
export function getFrequencyTolerance(...magnitudesHz: number[]): number {
  let scale = 1;
  for (const magnitude of magnitudesHz) {
    if (Number.isFinite(magnitude)) {
      const absValue = Math.abs(magnitude);
      if (absValue > scale) {
        scale = absValue;
      }
    }
  }
  return scale * FREQUENCY_COMPARISON_TOLERANCE;
}

/** Checks whether two frequencies are equal within the shared scale-aware tolerance. */
export function isApproximatelyEqualFrequency(aHz: number, bHz: number): boolean {
  if (!Number.isFinite(aHz) || !Number.isFinite(bHz)) {
    return false;
  }
  return Math.abs(aHz - bHz) <= getFrequencyTolerance(aHz, bHz);
}

/**
 * Calculates the Nyquist frequency (folding frequency) of a sampler:
 *
 *   fN = Fs / 2
 *
 * This is a property of the sampling frequency Fs, NOT the input signal.
 */
export function calculateNyquistFrequency(samplingFrequencyHz: number): number {
  assertPositiveSamplingFrequency(samplingFrequencyHz);
  const nyquistFrequency = samplingFrequencyHz / 2;
  if (!Number.isFinite(nyquistFrequency) || nyquistFrequency <= 0) {
    throw new RangeError(
      `Nyquist frequency underflowed or overflowed for Fs = ${samplingFrequencyHz} Hz.`,
    );
  }
  return normalizeZero(nyquistFrequency);
}

/**
 * Calculates the theoretical Nyquist rate for an ideal band-limited signal with
 * highest frequency component `maxFrequencyHz`:
 *
 *   Fs,min = 2 * fmax
 *
 * This is a property of the input signal's bandwidth, NOT the chosen sampler.
 */
export function calculateNyquistRate(maxFrequencyHz: number): number {
  assertNonNegativeFrequency(maxFrequencyHz, 'Maximum signal frequency');
  const nyquistRate = 2 * maxFrequencyHz;
  if (!Number.isFinite(nyquistRate)) {
    throw new RangeError(
      `Nyquist rate overflowed for maximum signal frequency ${maxFrequencyHz} Hz.`,
    );
  }
  return normalizeZero(nyquistRate);
}

/**
 * Assesses whether `samplingFrequencyHz` meets the ideal Nyquist criterion
 * for a band-limited signal whose highest frequency component is `maxFrequencyHz`.
 *
 * Passing `maxFrequencyHz = null` returns an `'unknown'` status without inventing
 * a finite Nyquist rate.
 */
export function assessSampling(
  maxFrequencyHz: number | null,
  samplingFrequencyHz: number,
): SamplingAssessment {
  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);

  if (maxFrequencyHz === null) {
    return {
      samplingFrequencyHz,
      maxFrequencyHz: null,
      nyquistFrequencyHz,
      nyquistRateHz: null,
      status: 'unknown',
      headline: 'Bandwidth unknown',
      explanation:
        'A finite highest frequency component is not known, so the theoretical Nyquist rate cannot be determined.',
      practicalGuidance:
        'Determine or bound the signal bandwidth (or apply an anti-aliasing low-pass filter) before choosing Fs.',
    };
  }

  const nyquistRateHz = calculateNyquistRate(maxFrequencyHz);
  const tolerance = getFrequencyTolerance(nyquistRateHz, samplingFrequencyHz);

  if (samplingFrequencyHz > nyquistRateHz + tolerance) {
    return {
      samplingFrequencyHz,
      maxFrequencyHz,
      nyquistFrequencyHz,
      nyquistRateHz,
      status: 'above-nyquist',
      headline: 'Above Nyquist rate',
      explanation:
        maxFrequencyHz === 0
          ? `This signal is constant (fmax = 0 Hz), so Fs = ${samplingFrequencyHz} Hz lies strictly above the 0 Hz Nyquist rate.`
          : `Fs = ${samplingFrequencyHz} Hz exceeds the theoretical Nyquist rate (2 × ${maxFrequencyHz} = ${nyquistRateHz} Hz). Under the ideal band-limited model, this frequency is represented unambiguously.`,
      practicalGuidance:
        'Practical systems still keep a safety margin above 2·fmax to ease anti-aliasing filter design and capture smooth waveforms clearly.',
    };
  }

  if (Math.abs(samplingFrequencyHz - nyquistRateHz) <= tolerance) {
    return {
      samplingFrequencyHz,
      maxFrequencyHz,
      nyquistFrequencyHz,
      nyquistRateHz,
      status: 'at-nyquist',
      headline: 'At the Nyquist boundary',
      explanation:
        maxFrequencyHz === 0
          ? `Both fmax and the Nyquist rate are 0 Hz; any positive sampling frequency exceeds this boundary.`
          : `Fs = ${samplingFrequencyHz} Hz equals the theoretical Nyquist rate (2 × ${maxFrequencyHz} = ${nyquistRateHz} Hz). At exact equality, certain signal phases (such as a sine wave sampled at zero crossings) produce complete ambiguity.`,
      practicalGuidance:
        'The ideal theorem is often stated as Fs ≥ 2·fmax, but exact equality does not guarantee reliable reconstruction for every phase. Sample strictly above 2·fmax in practice.',
    };
  }

  return {
    samplingFrequencyHz,
    maxFrequencyHz,
    nyquistFrequencyHz,
    nyquistRateHz,
    status: 'below-nyquist',
    headline: 'Below Nyquist rate (aliasing)',
    explanation: `Fs = ${samplingFrequencyHz} Hz is below the required Nyquist rate (2 × ${maxFrequencyHz} = ${nyquistRateHz} Hz). Because fmax exceeds the Nyquist frequency (fN = ${nyquistFrequencyHz} Hz), frequency folding occurs and samples cannot distinguish the original frequency uniquely.`,
    practicalGuidance: `Increase Fs above ${nyquistRateHz} Hz (preferably with a comfortable margin) or band-limit the input with an anti-aliasing low-pass filter before sampling.`,
  };
}

/**
 * Produces an honest sampling assessment for ideal signals that are NOT strictly
 * band-limited (square, triangular, sawtooth, unit-step, ramp, exponential, Dirac impulse).
 */
export function assessNonBandLimitedSampling(
  samplingFrequencyHz: number,
  signalLabel: string,
  detail?: string,
): SamplingAssessment {
  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);
  return {
    samplingFrequencyHz,
    maxFrequencyHz: null,
    nyquistFrequencyHz,
    nyquistRateHz: null,
    status: 'not-band-limited',
    headline: 'Not strictly band-limited',
    explanation:
      detail ??
      `${signalLabel} is not strictly band-limited: no finite sampling rate guarantees perfect reconstruction of the ideal signal.`,
    practicalGuidance:
      'Any finite Fs folds components above fN = Fs / 2 back into the baseband. Practical systems apply an anti-aliasing low-pass filter before sampling and treat the result as a band-limited approximation.',
  };
}

/**
 * Provides signal-type-aware bandwidth guidance for all five existing
 * non-periodic signals in SignalScope.
 *
 * Verified against `src/logic/nonPeriodicSignals.ts`:
 *   x(t) = A * sinc(B * (t - tc)) + D,  where sinc(u) = sin(πu) / (πu).
 * Under this normalized convention, the Fourier transform of sinc(B·t) is
 * rectangular on |f| ≤ |B| / 2, so fmax = |B| / 2 Hz.
 */
export function getNonPeriodicBandwidthGuidance(
  parameters: NonPeriodicSignalParameters,
): SignalBandwidthGuidance {
  switch (parameters.signalType) {
    case 'sinc': {
      if (!Number.isFinite(parameters.scaleHz) || parameters.scaleHz < 0) {
        throw new RangeError(
          `Sinc scale B (Hz) must be finite and non-negative. Received: ${parameters.scaleHz}`,
        );
      }
      const maxFrequencyHz = normalizeZero(Math.abs(parameters.scaleHz) / 2);
      const nyquistRateHz = calculateNyquistRate(maxFrequencyHz);
      return {
        signalType: 'sinc',
        isBandLimited: true,
        maxFrequencyHz,
        nyquistRateHz,
        label: 'Band-limited (ideal normalized sinc)',
        explanation:
          maxFrequencyHz === 0
            ? 'With scale B = 0 Hz, the sinc simplifies to a constant signal (fmax = 0 Hz).'
            : `Under x(t) = A·sinc(B(t − tc)) + D with sinc(u) = sin(πu)/(πu), the theoretical spectrum is supported on |f| ≤ |B|/2 = ${maxFrequencyHz} Hz (Nyquist rate = ${nyquistRateHz} Hz).`,
      };
    }
    case 'unit-step':
      return {
        signalType: 'unit-step',
        isBandLimited: false,
        maxFrequencyHz: null,
        nyquistRateHz: null,
        label: 'Not strictly band-limited',
        explanation:
          'Not strictly band-limited: no finite sampling rate guarantees perfect reconstruction of the ideal signal. The sharp instantaneous jump at t₀ requires arbitrarily high frequencies.',
      };
    case 'ramp':
      return {
        signalType: 'ramp',
        isBandLimited: false,
        maxFrequencyHz: null,
        nyquistRateHz: null,
        label: 'Not strictly band-limited',
        explanation:
          'Not strictly band-limited: no finite sampling rate guarantees perfect reconstruction of the ideal signal. The sharp slope discontinuity (corner) at t₀ spreads energy across infinitely high frequencies.',
      };
    case 'exponential':
      return {
        signalType: 'exponential',
        isBandLimited: false,
        maxFrequencyHz: null,
        nyquistRateHz: null,
        label: 'Not strictly band-limited',
        explanation:
          'Not strictly band-limited: no finite sampling rate guarantees perfect reconstruction of the ideal signal. A two-sided exponential is unbounded in time and does not have a strict finite cutoff frequency.',
      };
    case 'unit-impulse':
      return {
        signalType: 'unit-impulse',
        isBandLimited: false,
        maxFrequencyHz: null,
        nyquistRateHz: null,
        label: 'Not strictly band-limited',
        explanation:
          'Not strictly band-limited: no finite sampling rate guarantees perfect reconstruction of the ideal signal. The Dirac delta distribution δ(t − t₀) has flat spectrum across all frequencies and cannot be sampled pointwise.',
      };
    default: {
      const exhaustiveCheck: never = parameters;
      throw new RangeError(
        `Unsupported non-periodic signal type: ${String((exhaustiveCheck as { signalType?: unknown }).signalType)}.`,
      );
    }
  }
}
