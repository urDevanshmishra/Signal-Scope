/**
 * SignalScope Phase 5B Fourier Series Display & Classification Helpers
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js runtime imports.
 * Reuses existing formatting helpers (`chartData.ts`, `samplingAnalysis.ts`)
 * and Phase 4 Nyquist math (`samplingTheory.ts`) without duplicating equations.
 */

import type { FourierSeriesData, FourierSeriesTerm } from '../logic/fourierSeries.ts';
import {
  calculateNyquistFrequency,
  getFrequencyTolerance,
} from '../logic/samplingTheory.ts';
import type { WaveformType } from '../logic/waveforms.ts';
import { formatAmplitudeValue, type ChartXYPoint } from './chartData.ts';
import { formatFrequencyHz } from './samplingAnalysis.ts';
import type { YAxisBounds } from './sineDisplay.ts';

/** Top-level workspace tabs inside `/lab`. */
export type LabWorkspaceTab = 'equation-builder' | 'signal-generator' | 'fourier-series';

/** Ordered list of `/lab` workspace tabs. */
export const LAB_WORKSPACE_TABS: readonly LabWorkspaceTab[] = [
  'equation-builder',
  'signal-generator',
  'fourier-series',
];

/** Quick harmonic-order presets requested for Phase 5B exploration. */
export const FOURIER_QUICK_ORDERS: readonly number[] = [1, 3, 5, 9, 19, 50];

/** Classification of a harmonic frequency relative to the sampler Nyquist frequency fN = Fs / 2. */
export type HarmonicSpectrumNyquistStatus = 'below' | 'at' | 'above';

/** Single enriched spectrum row pairing a Phase 5A Fourier term with its Nyquist status. */
export interface FourierSpectrumEntry {
  term: FourierSeriesTerm;
  nyquistStatus: HarmonicSpectrumNyquistStatus;
}

/** Minimal workspace-tab state slice for pure, unit-testable state transitions. */
export interface LabWorkspaceTabState {
  labWorkspaceTab: LabWorkspaceTab;
  fourierMaxHarmonicOrder: number;
  selectedFourierHarmonicOrder: number | null;
}

const NYQUIST_STATUS_LABELS: Readonly<Record<HarmonicSpectrumNyquistStatus, string>> = {
  below: 'Below Nyquist',
  at: 'At Nyquist',
  above: 'Above Nyquist',
};

/** Creates the initial workspace tab state (Equation Builder active, Fourier N = 5). */
export function createInitialLabWorkspaceTabState(
  defaultHarmonicOrder = 5,
): LabWorkspaceTabState {
  return {
    labWorkspaceTab: 'equation-builder',
    fourierMaxHarmonicOrder: defaultHarmonicOrder,
    selectedFourierHarmonicOrder: null,
  };
}

/** Switches the active `/lab` workspace tab without altering Fourier settings. */
export function updateLabWorkspaceTab(
  current: LabWorkspaceTabState,
  nextTab: LabWorkspaceTab,
): LabWorkspaceTabState {
  if (current.labWorkspaceTab === nextTab) {
    return current;
  }
  return {
    ...current,
    labWorkspaceTab: nextTab,
  };
}

/** Formats a positive integer harmonic order cleanly (e.g., `n = 3`). */
export function formatHarmonicOrder(order: number): string {
  if (!Number.isFinite(order) || !Number.isInteger(order) || order < 1) {
    throw new RangeError(`Harmonic order must be a positive integer. Received: ${order}`);
  }
  return `n = ${order}`;
}

/** Formats a harmonic frequency in Hz by reusing `formatFrequencyHz`. */
export function formatHarmonicFrequency(frequencyHz: number): string {
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    throw new RangeError(
      `Harmonic frequency must be a finite non-negative number. Received: ${frequencyHz}`,
    );
  }
  return formatFrequencyHz(frequencyHz);
}

/** Formats a Fourier coefficient (`a_n`, `b_n`, or DC term) cleanly without `-0.000`. */
export function formatFourierCoefficient(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Fourier coefficient must be finite. Received: ${value}`);
  }
  return formatAmplitudeValue(value);
}

/** Formats a harmonic component amplitude `A_n` cleanly. */
export function formatComponentAmplitude(amplitude: number): string {
  if (!Number.isFinite(amplitude) || amplitude < 0) {
    throw new RangeError(
      `Component amplitude must be a finite non-negative number. Received: ${amplitude}`,
    );
  }
  return formatAmplitudeValue(amplitude);
}

/** Formats a component phase in degrees cleanly, avoiding `-0°`. */
export function formatComponentPhaseDegrees(phaseDegrees: number): string {
  if (!Number.isFinite(phaseDegrees)) {
    throw new RangeError(`Component phase must be finite. Received: ${phaseDegrees}`);
  }
  const normalized = Math.abs(phaseDegrees) < 1e-9 ? 0 : phaseDegrees;
  const formatted = Number(normalized.toFixed(1)).toString();
  return `${formatted}°`;
}

/**
 * Classifies a harmonic frequency `f_n` relative to the sampler Nyquist frequency
 * `fN = Fs / 2`, reusing Phase 4's `calculateNyquistFrequency()` and
 * `getFrequencyTolerance()`.
 */
export function classifyHarmonicAgainstNyquist(
  harmonicFrequencyHz: number,
  samplingFrequencyHz: number,
): HarmonicSpectrumNyquistStatus {
  if (!Number.isFinite(harmonicFrequencyHz) || harmonicFrequencyHz < 0) {
    throw new RangeError(
      `Harmonic frequency must be a finite non-negative number. Received: ${harmonicFrequencyHz}`,
    );
  }
  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);
  const tolerance = getFrequencyTolerance(harmonicFrequencyHz, nyquistFrequencyHz);

  if (Math.abs(harmonicFrequencyHz - nyquistFrequencyHz) <= tolerance) {
    return 'at';
  }
  return harmonicFrequencyHz > nyquistFrequencyHz ? 'above' : 'below';
}

/** Returns the human-readable badge/table label for a Nyquist status. */
export function getHarmonicNyquistLabel(status: HarmonicSpectrumNyquistStatus): string {
  return NYQUIST_STATUS_LABELS[status];
}

/**
 * Counts how many non-zero oscillating harmonic components exist up to
 * `maxHarmonicOrder` for a given periodic waveform definition.
 */
export function countNonZeroHarmonics(
  waveformType: WaveformType,
  maxHarmonicOrder: number,
  frequencyHz = 1,
  amplitude = 1,
): number {
  if (!Number.isFinite(maxHarmonicOrder) || !Number.isInteger(maxHarmonicOrder) || maxHarmonicOrder < 1) {
    throw new RangeError(
      `Maximum harmonic order must be a positive integer. Received: ${maxHarmonicOrder}`,
    );
  }
  if (!Number.isFinite(frequencyHz) || frequencyHz < 0) {
    throw new RangeError(`Frequency must be a finite non-negative number. Received: ${frequencyHz}`);
  }
  if (!Number.isFinite(amplitude)) {
    throw new RangeError(`Amplitude must be finite. Received: ${amplitude}`);
  }

  if (frequencyHz === 0 || amplitude === 0) {
    return 0;
  }

  switch (waveformType) {
    case 'sine':
    case 'cosine':
      return 1;
    case 'square':
    case 'triangular':
      // Odd integers in [1, N]: floor((N + 1) / 2)
      return Math.floor((maxHarmonicOrder + 1) / 2);
    case 'sawtooth':
      return maxHarmonicOrder;
    default: {
      const exhaustiveCheck: never = waveformType;
      throw new RangeError(`Unsupported waveform type: ${String(exhaustiveCheck)}.`);
    }
  }
}

/**
 * Builds an enriched spectrum entry list from Phase 5A's `FourierSeriesData`
 * and the current Phase 3 `samplingFrequency` (Hz).
 */
export function buildFourierSpectrumEntries(
  seriesData: FourierSeriesData,
  samplingFrequencyHz: number,
): FourierSpectrumEntry[] {
  // Validate Fs even when `terms` is empty (e.g., f0 = 0 or A = 0).
  calculateNyquistFrequency(samplingFrequencyHz);

  return seriesData.terms.map((term) => ({
    term,
    nyquistStatus: classifyHarmonicAgainstNyquist(term.frequencyHz, samplingFrequencyHz),
  }));
}

/**
 * Resolves the currently selected individual harmonic order gracefully:
 * returns `null` when no harmonic is selected or the previous order is no
 * longer present in `terms` (for example after lowering N or switching to DC/sine).
 */
export function resolveSelectedHarmonicOrder(
  selectedOrder: number | null,
  terms: readonly FourierSeriesTerm[],
): number | null {
  if (selectedOrder === null) {
    return null;
  }
  return terms.some((term) => term.order === selectedOrder) ? selectedOrder : null;
}

/**
 * Generates a short beginner-friendly explanation of a single harmonic term's
 * role in constructing the periodic waveform.
 */
export function describeHarmonicContribution(
  waveformType: WaveformType,
  term: FourierSeriesTerm,
): string {
  const role = term.order === 1 ? 'fundamental' : `${term.order}th harmonic`;
  const decayNote =
    waveformType === 'square'
      ? 'Odd harmonic (1/n decay) helping steepen the flat tops and vertical edges.'
      : waveformType === 'triangular'
        ? 'Odd harmonic (1/n² decay) refining the sharp symmetric corners smoothly.'
        : waveformType === 'sawtooth'
          ? 'Integer harmonic (1/n decay) shaping the rising linear ramp and reset edge.'
          : 'Single fundamental sinusoid that represents this pure waveform completely.';

  if (term.order === 1 && (waveformType === 'sine' || waveformType === 'cosine')) {
    return `This ${role} at ${formatFrequencyHz(term.frequencyHz)} carries the entire oscillation. ${decayNote}`;
  }

  return `This ${role} oscillates at ${formatFrequencyHz(term.frequencyHz)} with amplitude ${formatAmplitudeValue(term.amplitude)}. ${decayNote}`;
}

/**
 * Computes vertical axis bounds across original, Fourier approximation, and
 * optional selected harmonic curves so Gibbs overshoot is never clipped.
 */
export function calculateFourierYAxisBounds(
  originalPoints: readonly ChartXYPoint[],
  approximationPoints: readonly ChartXYPoint[],
  selectedHarmonicPoints?: readonly ChartXYPoint[],
): YAxisBounds {
  let minVal = Number.POSITIVE_INFINITY;
  let maxVal = Number.NEGATIVE_INFINITY;

  const inspect = (pts: readonly ChartXYPoint[] | undefined): void => {
    if (!pts) {
      return;
    }
    for (let i = 0; i < pts.length; i++) {
      const y = pts[i]?.y;
      if (typeof y === 'number' && Number.isFinite(y)) {
        if (y < minVal) minVal = y;
        if (y > maxVal) maxVal = y;
      }
    }
  };

  inspect(originalPoints);
  inspect(approximationPoints);
  inspect(selectedHarmonicPoints);

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return { yMin: -1.2, yMax: 1.2 };
  }

  const span = maxVal - minVal;
  const padding = span === 0 ? Math.max(Math.abs(maxVal) * 0.2, 0.5) : Math.max(span * 0.12, 0.18);
  return {
    yMin: minVal - padding,
    yMax: maxVal + padding,
  };
}
