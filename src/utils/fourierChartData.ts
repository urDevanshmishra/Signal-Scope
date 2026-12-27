/**
 * SignalScope Phase 5B Fourier Chart Data Adapter
 *
 * Prepares the original ideal periodic waveform, smooth truncated Fourier
 * Series approximation, and optional selected individual harmonic on a shared
 * time axis for Chart.js rendering.
 *
 * CRITICAL DISCONTINUITY RULE:
 *   - Original ideal waveforms (`square`, `sawtooth`, `triangular`) pass through
 *     the existing `convertSignalPlotDataToChartPoints()` so vertical jumps and
 *     corners remain exact.
 *   - Fourier partial sums and individual harmonics are smooth everywhere and
 *     NEVER pass through discontinuity injection.
 */

import {
  generateFourierSeriesPoints,
  type FourierSeriesData,
  type FourierSeriesTerm,
} from '../logic/fourierSeries.ts';
import {
  generateSignalPlotData,
  type PlotResolutionInfo,
  type TimeRange,
} from '../logic/plotData.ts';
import { MIN_PLOT_POINTS, type SignalParameters } from '../logic/waveforms.ts';
import {
  convertSignalPlotDataToChartPoints,
  type ChartXYPoint,
} from './chartData.ts';
import { calculateFourierYAxisBounds } from './fourierDisplay.ts';

/** Hard upper bound on points generated for Fourier approximation and harmonic curves. */
export const MAX_FOURIER_PLOT_POINTS = 3_000;

/** Target points per cycle of the highest included non-zero harmonic. */
export const POINTS_PER_HIGHEST_HARMONIC_CYCLE = 24;

/** Baseline horizontal point density target relative to plot width in CSS pixels. */
export const FOURIER_POINTS_PER_PIXEL = 1.5;

/** Independent plotting payload for the original ideal reference waveform. */
export interface FourierOriginalPlotPayload {
  points: ChartXYPoint[];
  pointCount: number;
  resolutionLimited: boolean;
}

/** Independent plotting payload for the smooth truncated Fourier approximation. */
export interface FourierApproximationPlotPayload {
  points: ChartXYPoint[];
  resolution: PlotResolutionInfo;
  highestHarmonicFrequencyHz: number;
}

/** Combined multi-curve payload passed into `FourierComparisonChart`. */
export interface FourierComparisonChartData {
  originalPoints: ChartXYPoint[];
  approximationPoints: ChartXYPoint[];
  selectedHarmonicPoints?: ChartXYPoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** Always false: original and Fourier datasets use distinct coordinates and possible duplicate x-values. */
  isNormalizedSafe: false;
}

function assertFiniteNumber(value: number, name: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number. Received: ${value}`);
  }
}

function validateTimeRange(timeRange: TimeRange): number {
  assertFiniteNumber(timeRange.startTime, 'Start time');
  assertFiniteNumber(timeRange.endTime, 'End time');
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }
  const duration = timeRange.endTime - timeRange.startTime;
  assertFiniteNumber(duration, 'Time window duration');
  return duration;
}

/**
 * Recommends a harmonic-aware, bounded plotting point count capped at
 * `MAX_FOURIER_PLOT_POINTS` (`3000`).
 */
export function getRecommendedFourierPointCount(
  highestHarmonicFrequencyHz: number,
  timeRange: TimeRange,
  plotWidthPx: number,
): PlotResolutionInfo {
  assertFiniteNumber(highestHarmonicFrequencyHz, 'Highest harmonic frequency');
  if (highestHarmonicFrequencyHz < 0) {
    throw new RangeError(
      `Highest harmonic frequency must be non-negative. Received: ${highestHarmonicFrequencyHz}`,
    );
  }
  const duration = validateTimeRange(timeRange);
  assertFiniteNumber(plotWidthPx, 'Plot width (px)');
  if (plotWidthPx <= 0) {
    throw new RangeError(`Plot width must be positive. Received: ${plotWidthPx}`);
  }

  if (duration === 0) {
    return { pointCount: MIN_PLOT_POINTS, resolutionLimited: false };
  }

  const cycles = highestHarmonicFrequencyHz * duration;
  const maxIntervals = MAX_FOURIER_PLOT_POINTS - 1;
  if (!Number.isFinite(cycles) || cycles > maxIntervals / POINTS_PER_HIGHEST_HARMONIC_CYCLE) {
    return { pointCount: MAX_FOURIER_PLOT_POINTS, resolutionLimited: true };
  }

  if (plotWidthPx > maxIntervals / FOURIER_POINTS_PER_PIXEL) {
    return { pointCount: MAX_FOURIER_PLOT_POINTS, resolutionLimited: true };
  }

  const widthBasedCount = Math.ceil(plotWidthPx * FOURIER_POINTS_PER_PIXEL) + 1;
  const harmonicBasedCount = Math.ceil(cycles * POINTS_PER_HIGHEST_HARMONIC_CYCLE) + 1;
  const baselineCount = 120;
  const desiredCount = Math.max(MIN_PLOT_POINTS, baselineCount, widthBasedCount, harmonicBasedCount);

  if (desiredCount > MAX_FOURIER_PLOT_POINTS) {
    return { pointCount: MAX_FOURIER_PLOT_POINTS, resolutionLimited: true };
  }

  return { pointCount: desiredCount, resolutionLimited: false };
}

/**
 * Generates the original ideal waveform chart points by reusing the existing
 * adaptive generator and discontinuity-aware converter directly.
 *
 * Does NOT depend on Fourier harmonic order or sampling frequency.
 */
export function buildFourierOriginalChartPoints(
  parameters: SignalParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): FourierOriginalPlotPayload {
  const plotData = generateSignalPlotData(parameters, timeRange, plotWidthPx);
  const converted = convertSignalPlotDataToChartPoints(plotData, parameters);
  return {
    points: converted.points,
    pointCount: converted.points.length,
    resolutionLimited: plotData.resolution.resolutionLimited,
  };
}

/**
 * Generates raw, smooth Fourier partial-sum points directly from Phase 5A's
 * `generateFourierSeriesPoints()`. Never runs discontinuity injection.
 */
export function buildFourierApproximationChartPoints(
  seriesData: FourierSeriesData,
  timeRange: TimeRange,
  plotWidthPx: number,
): FourierApproximationPlotPayload {
  const highestTerm =
    seriesData.terms.length > 0 ? seriesData.terms[seriesData.terms.length - 1]! : null;
  const highestHarmonicFrequencyHz = highestTerm ? highestTerm.frequencyHz : 0;

  const resolution = getRecommendedFourierPointCount(
    highestHarmonicFrequencyHz,
    timeRange,
    plotWidthPx,
  );
  const rawPoints = generateFourierSeriesPoints(seriesData, timeRange, resolution.pointCount);
  const points: ChartXYPoint[] = rawPoints.map((pt) => ({ x: pt.time, y: pt.value }));

  return {
    points,
    resolution,
    highestHarmonicFrequencyHz,
  };
}

/**
 * Generates a single individual harmonic curve directly from its stored
 * Phase 5A coefficients:
 *
 *   x_n(t) = a_n cos(2π f_n t) + b_n sin(2π f_n t)
 *
 * Never calls `calculateSignalValue()` or discontinuity injection.
 */
export function generateSingleHarmonicPoints(
  term: FourierSeriesTerm,
  timeRange: TimeRange,
  pointCount: number,
): ChartXYPoint[] {
  assertFiniteNumber(term.frequencyHz, 'Harmonic frequency');
  assertFiniteNumber(term.cosineCoefficient, 'Harmonic cosine coefficient');
  assertFiniteNumber(term.sineCoefficient, 'Harmonic sine coefficient');

  const duration = validateTimeRange(timeRange);
  assertFiniteNumber(pointCount, 'Point count');
  if (!Number.isInteger(pointCount) || pointCount < MIN_PLOT_POINTS || pointCount > MAX_FOURIER_PLOT_POINTS) {
    throw new RangeError(
      `Point count must be an integer between ${MIN_PLOT_POINTS} and ${MAX_FOURIER_PLOT_POINTS}. Received: ${pointCount}`,
    );
  }

  const intervals = pointCount - 1;
  const points: ChartXYPoint[] = new Array<ChartXYPoint>(pointCount);

  for (let index = 0; index < pointCount; index++) {
    let time: number;
    if (duration === 0 || index === 0) {
      time = timeRange.startTime;
    } else if (index === intervals) {
      time = timeRange.endTime;
    } else {
      time = timeRange.startTime + (index / intervals) * duration;
    }

    const angle = 2 * Math.PI * term.frequencyHz * time;
    assertFiniteNumber(angle, 'Harmonic angular argument');
    const rawValue = term.cosineCoefficient * Math.cos(angle) + term.sineCoefficient * Math.sin(angle);
    assertFiniteNumber(rawValue, 'Harmonic value');
    const value = Object.is(rawValue, -0) ? 0 : rawValue;

    points[index] = { x: time, y: value };
  }

  return points;
}

/**
 * Assembles independently memoized original, approximation, and optional
 * individual harmonic datasets into a unified Chart.js payload with
 * `isNormalizedSafe: false`.
 */
export function assembleFourierComparisonData(
  originalPoints: ChartXYPoint[],
  approximationPoints: ChartXYPoint[],
  timeRange: TimeRange,
  selectedHarmonicPoints?: ChartXYPoint[],
): FourierComparisonChartData {
  validateTimeRange(timeRange);
  if (originalPoints.length < 2) {
    throw new RangeError('Original waveform points must contain at least 2 points.');
  }
  if (approximationPoints.length < 2) {
    throw new RangeError('Fourier approximation points must contain at least 2 points.');
  }

  const { yMin, yMax } = calculateFourierYAxisBounds(
    originalPoints,
    approximationPoints,
    selectedHarmonicPoints,
  );

  return {
    originalPoints,
    approximationPoints,
    selectedHarmonicPoints:
      selectedHarmonicPoints && selectedHarmonicPoints.length >= 2
        ? selectedHarmonicPoints
        : undefined,
    xMin: timeRange.startTime,
    xMax: timeRange.endTime,
    yMin,
    yMax,
    isNormalizedSafe: false,
  };
}
