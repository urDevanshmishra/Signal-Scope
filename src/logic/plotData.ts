/**
 * SignalScope Plot Data & Adaptive Resolution Layer
 *
 * Bridges the pure mathematical periodic waveform engine (`waveforms.ts`) and
 * visualization components without introducing any React, DOM, or charting
 * library dependencies.
 */

import {
  MAX_PLOT_POINTS,
  MIN_PLOT_POINTS,
  WAVEFORM_TYPES,
  generateSignalPoints,
  isWaveformType,
  type SignalParameters,
  type SignalPoint,
  type SineParameters,
} from './waveforms.ts';

/** Display-density target in points per horizontal CSS pixel (visualization only). */
export const POINTS_PER_PIXEL = 2;

/** Minimum target points per full waveform cycle for smooth rendering. */
export const POINTS_PER_CYCLE = 32;

// Exact binary64 thresholds for comparing against MAX_PLOT_POINTS without risking
// intermediate multiplication overflow (49999 / 2 = 24999.5, 49999 / 32 = 1562.46875).
const MAX_INTERVALS = MAX_PLOT_POINTS - 1;
const MAX_WIDTH_BEFORE_LIMIT = MAX_INTERVALS / POINTS_PER_PIXEL;
const MAX_CYCLES_BEFORE_LIMIT = MAX_INTERVALS / POINTS_PER_CYCLE;

/** Time interval in seconds over which a waveform is plotted. */
export interface TimeRange {
  /** Start of the plotted interval in seconds. */
  startTime: number;
  /** End of the plotted interval in seconds. */
  endTime: number;
}

/** Metadata describing the chosen plotting resolution for a waveform. */
export interface PlotResolutionInfo {
  /** Number of evenly spaced plotting points to generate. */
  pointCount: number;
  /** True when the desired plotting resolution exceeded MAX_PLOT_POINTS. */
  resolutionLimited: boolean;
}

/** Graph-library-independent plotting payload for a single signal. */
export interface SignalPlotData {
  /** Generated (time, value) plotting points from `waveforms.ts`. */
  points: SignalPoint[];
  /** Exact requested time interval in seconds. */
  timeRange: TimeRange;
  /** Resolution metadata used to generate `points`. */
  resolution: PlotResolutionInfo;
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number. Received: ${value}`);
  }
}

function validateInputs(
  parameters: SignalParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): number {
  if (!isWaveformType(parameters.waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(parameters.waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }

  assertFiniteNumber(parameters.amplitude, 'Amplitude');
  assertFiniteNumber(parameters.frequency, 'Frequency');
  if (parameters.frequency < 0) {
    throw new RangeError(`Frequency must be non-negative. Received: ${parameters.frequency}`);
  }
  assertFiniteNumber(parameters.phaseDegrees, 'Phase (degrees)');
  assertFiniteNumber(parameters.dcOffset, 'DC offset');

  assertFiniteNumber(timeRange.startTime, 'Start time');
  assertFiniteNumber(timeRange.endTime, 'End time');
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }

  assertFiniteNumber(plotWidthPx, 'Plot width (px)');
  if (plotWidthPx <= 0) {
    throw new RangeError(`Plot width must be positive. Received: ${plotWidthPx}`);
  }

  const duration = timeRange.endTime - timeRange.startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Time interval duration overflowed for startTime=${timeRange.startTime}, endTime=${timeRange.endTime}.`,
    );
  }

  return duration;
}

/**
 * Computes a deterministic plotting point count based on graph width,
 * signal frequency, and requested time duration for any supported waveform.
 *
 * Note: The returned point count is for visual rendering smoothness only.
 * It is NOT a physical sampling frequency (fs) for discrete-time or aliasing analysis.
 */
export function getRecommendedSignalPointCount(
  parameters: SignalParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): PlotResolutionInfo {
  const duration = validateInputs(parameters, timeRange, plotWidthPx);

  if (duration === 0) {
    return {
      pointCount: MIN_PLOT_POINTS,
      resolutionLimited: false,
    };
  }

  const cycles = parameters.frequency * duration;
  if (!Number.isFinite(cycles)) {
    throw new RangeError(
      `Cycle count overflowed for frequency=${parameters.frequency}, duration=${duration}.`,
    );
  }

  // Compare against pre-divided thresholds before multiplying so extremely large
  // widths or cycle counts never overflow during arithmetic.
  if (plotWidthPx > MAX_WIDTH_BEFORE_LIMIT || cycles > MAX_CYCLES_BEFORE_LIMIT) {
    return {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: true,
    };
  }

  const pixelBasedCount = Math.ceil(plotWidthPx * POINTS_PER_PIXEL) + 1;
  const cycleBasedCount = Math.ceil(cycles * POINTS_PER_CYCLE) + 1;
  const desiredCount = Math.max(MIN_PLOT_POINTS, pixelBasedCount, cycleBasedCount);

  if (desiredCount > MAX_PLOT_POINTS) {
    return {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: true,
    };
  }

  return {
    pointCount: desiredCount,
    resolutionLimited: false,
  };
}

/**
 * Generates graph-ready periodic waveform data using adaptive plotting resolution.
 * Reuses `generateSignalPoints()` from `waveforms.ts` directly.
 */
export function generateSignalPlotData(
  parameters: SignalParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): SignalPlotData {
  const resolution = getRecommendedSignalPointCount(parameters, timeRange, plotWidthPx);
  const points = generateSignalPoints(
    parameters,
    timeRange.startTime,
    timeRange.endTime,
    resolution.pointCount,
  );

  return {
    points,
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    resolution,
  };
}

/**
 * Backwards-compatible wrapper that computes adaptive plotting resolution
 * for a sine wave.
 */
export function getRecommendedSinePointCount(
  parameters: SineParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): PlotResolutionInfo {
  return getRecommendedSignalPointCount(
    {
      ...parameters,
      waveformType: 'sine',
    },
    timeRange,
    plotWidthPx,
  );
}

/**
 * Backwards-compatible wrapper that generates graph-ready sine waveform data
 * using adaptive plotting resolution.
 */
export function generateSinePlotData(
  parameters: SineParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): SignalPlotData {
  return generateSignalPlotData(
    {
      ...parameters,
      waveformType: 'sine',
    },
    timeRange,
    plotWidthPx,
  );
}
