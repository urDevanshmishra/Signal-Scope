/**
 * SignalScope Aliasing Mathematical Engine
 *
 * Implements exact frequency-folding and phase-correct alias-tone generation
 * for pure single-frequency sinusoidal signals (sine and cosine):
 *
 *   f_folded = ((f + Fs / 2) mod Fs) - Fs / 2   ∈ (-Fs/2, Fs/2]
 *   f_alias  = |f_folded|                        ∈ [0, Fs/2]
 *
 * Phase-equivalent positive-frequency alias (for f_folded < 0):
 *   - sine:   sin(2π(-fa)t + φ) = sin(2π fa t + (π − φ))
 *   - cosine: cos(2π(-fa)t + φ) = cos(2π fa t + (−φ))
 *
 * NOTE: The single-frequency alias formula applies only to pure sine and cosine
 * tones. Complex periodic waveforms (square, triangular, sawtooth) and
 * non-periodic signals must NOT be reduced to a single alias frequency.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import {
  calculateNyquistFrequency,
  getFrequencyTolerance,
  type SamplingStatus,
} from './samplingTheory.ts';
import type { SignalParameters } from './waveforms.ts';

/** Structured result describing how a single frequency folds under sampling at Fs. */
export interface AliasFrequencyResult {
  originalFrequencyHz: number;
  samplingFrequencyHz: number;
  nyquistFrequencyHz: number;
  /** Signed folded frequency in [-Fs/2, Fs/2] (negative indicates phase inversion on reflection). */
  foldedFrequencyHz: number;
  /** Positive apparent alias frequency in [0, Fs/2]. */
  aliasFrequencyHz: number;
  /** True strictly when originalFrequencyHz > Fs / 2 (beyond floating-point tolerance). */
  isAliased: boolean;
  /** True when originalFrequencyHz ≈ Fs / 2 (exact Nyquist boundary). */
  isAtNyquist: boolean;
  /** Sampling assessment status for this single frequency component. */
  status: Extract<SamplingStatus, 'above-nyquist' | 'at-nyquist' | 'below-nyquist'>;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-15 ? 0 : value;
}

/** Normalizes any finite angle in degrees into (-180, 180]. */
export function normalizePhaseDegrees(phaseDegrees: number): number {
  if (!Number.isFinite(phaseDegrees)) {
    throw new RangeError(`Phase (degrees) must be finite. Received: ${phaseDegrees}`);
  }
  const mod = phaseDegrees % 360;
  let normalized = mod;
  if (normalized > 180) {
    normalized -= 360;
  } else if (normalized <= -180) {
    normalized += 360;
  }
  return normalizeZero(normalized);
}

/**
 * Calculates the exact signed folded frequency and positive apparent alias
 * frequency for a non-negative tone `signalFrequencyHz` sampled at
 * `samplingFrequencyHz`.
 */
export function calculateAliasedFrequency(
  signalFrequencyHz: number,
  samplingFrequencyHz: number,
): AliasFrequencyResult {
  if (!Number.isFinite(signalFrequencyHz) || signalFrequencyHz < 0) {
    throw new RangeError(
      `Signal frequency must be a finite non-negative number. Received: ${signalFrequencyHz}`,
    );
  }
  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);
  const tolerance = getFrequencyTolerance(signalFrequencyHz, nyquistFrequencyHz, samplingFrequencyHz);

  // Below or at Nyquist: frequency stays at its original positive value (no folding).
  if (Math.abs(signalFrequencyHz - nyquistFrequencyHz) <= tolerance) {
    return {
      originalFrequencyHz: normalizeZero(signalFrequencyHz),
      samplingFrequencyHz,
      nyquistFrequencyHz,
      foldedFrequencyHz: nyquistFrequencyHz,
      aliasFrequencyHz: nyquistFrequencyHz,
      isAliased: false,
      isAtNyquist: true,
      status: 'at-nyquist',
    };
  }

  if (signalFrequencyHz < nyquistFrequencyHz - tolerance) {
    const cleanFreq = normalizeZero(signalFrequencyHz);
    return {
      originalFrequencyHz: cleanFreq,
      samplingFrequencyHz,
      nyquistFrequencyHz,
      foldedFrequencyHz: cleanFreq,
      aliasFrequencyHz: cleanFreq,
      isAliased: false,
      isAtNyquist: false,
      status: 'above-nyquist',
    };
  }

  // Strictly above Nyquist: fold into (-Fs/2, Fs/2] using true non-negative modulo.
  const shifted = signalFrequencyHz + nyquistFrequencyHz;
  if (!Number.isFinite(shifted)) {
    throw new RangeError(
      `Frequency folding overflowed for f = ${signalFrequencyHz} Hz and Fs = ${samplingFrequencyHz} Hz.`,
    );
  }

  let wrapped = shifted % samplingFrequencyHz;
  if (wrapped < 0) {
    wrapped += samplingFrequencyHz;
  }

  // Snap near-boundary floating-point drift back to exact 0 or Fs.
  if (Math.abs(wrapped) <= tolerance || Math.abs(wrapped - samplingFrequencyHz) <= tolerance) {
    wrapped = 0;
  }

  let foldedFrequencyHz = wrapped - nyquistFrequencyHz;
  if (Math.abs(foldedFrequencyHz) <= tolerance) {
    foldedFrequencyHz = 0;
  } else if (Math.abs(Math.abs(foldedFrequencyHz) - nyquistFrequencyHz) <= tolerance) {
    foldedFrequencyHz = foldedFrequencyHz < 0 ? -nyquistFrequencyHz : nyquistFrequencyHz;
  }

  foldedFrequencyHz = normalizeZero(foldedFrequencyHz);
  const aliasFrequencyHz = normalizeZero(Math.min(nyquistFrequencyHz, Math.abs(foldedFrequencyHz)));

  return {
    originalFrequencyHz: normalizeZero(signalFrequencyHz),
    samplingFrequencyHz,
    nyquistFrequencyHz,
    foldedFrequencyHz,
    aliasFrequencyHz,
    isAliased: true,
    isAtNyquist: false,
    status: 'below-nyquist',
  };
}

/**
 * Generates an equivalent positive-frequency alias `SignalParameters` object
 * for an undersampled pure sine or cosine tone so that both signals evaluate
 * to the exact same value at every sample instant `t = n / Fs`:
 *
 *   - For sine:   if f_folded < 0, φ_alias = 180° − φ
 *   - For cosine: if f_folded < 0, φ_alias = −φ
 *
 * Returns `null` when:
 *   - the waveform is not a pure `'sine'` or `'cosine'`, or
 *   - aliasing has not occurred (`f ≤ Fs / 2`).
 *
 * Never mutates the original `parameters` object.
 */
export function createAliasToneParameters(
  parameters: SignalParameters,
  samplingFrequencyHz: number,
): SignalParameters | null {
  if (parameters.waveformType !== 'sine' && parameters.waveformType !== 'cosine') {
    return null;
  }
  if (!Number.isFinite(parameters.amplitude)) {
    throw new RangeError(`Amplitude must be finite. Received: ${parameters.amplitude}`);
  }
  if (!Number.isFinite(parameters.dcOffset)) {
    throw new RangeError(`DC offset must be finite. Received: ${parameters.dcOffset}`);
  }
  if (!Number.isFinite(parameters.phaseDegrees)) {
    throw new RangeError(`Phase (degrees) must be finite. Received: ${parameters.phaseDegrees}`);
  }

  const aliasResult = calculateAliasedFrequency(parameters.frequency, samplingFrequencyHz);
  if (!aliasResult.isAliased) {
    return null;
  }

  let aliasPhaseDegrees: number;
  if (aliasResult.foldedFrequencyHz < 0) {
    aliasPhaseDegrees =
      parameters.waveformType === 'sine'
        ? normalizePhaseDegrees(180 - parameters.phaseDegrees)
        : normalizePhaseDegrees(-parameters.phaseDegrees);
  } else {
    aliasPhaseDegrees = normalizePhaseDegrees(parameters.phaseDegrees);
  }

  return {
    waveformType: parameters.waveformType,
    amplitude: parameters.amplitude,
    frequency: aliasResult.aliasFrequencyHz,
    phaseDegrees: aliasPhaseDegrees,
    dcOffset: parameters.dcOffset,
  };
}
