/**
 * Chart.js data-conversion and tooltip-formatting helpers for Phase 3
 * Discrete-Time stem charts and Continuous/Discrete comparison plots.
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js runtime imports.
 */

import type { DiscreteTimeSignalData, DiscreteUnitSampleData } from '../logic/discreteTime.ts';
import { formatAmplitudeValue, formatTimeValue, type ChartXYPoint } from './chartData.ts';

/** XY coordinate enriched with discrete integer index and physical sample time. */
export interface StemChartPoint {
  /** Horizontal chart coordinate (`sample.index` in stem mode, `sample.time` in compare mode). */
  x: number;
  /** Signal sample amplitude x[n]. */
  y: number;
  /** Exact integer sample index n. */
  sampleIndex: number;
  /** Physical timestamp tn = n / Fs in seconds. */
  sampleTime: number;
}

/** Prepared Chart.js payload for a discrete-time stem plot. */
export interface StemChartData {
  points: StemChartPoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  isEmpty: boolean;
  isStrictlyIncreasing: boolean;
}

/** Prepared Chart.js payload for a shared time-axis continuous vs. discrete comparison plot. */
export interface ComparisonChartData {
  continuousPoints: ChartXYPoint[];
  discretePoints: StemChartPoint[];
  /** Optional phase-correct alias reference curve for undersampled pure sine/cosine tones. */
  aliasPoints?: ChartXYPoint[];
  /** Optional finite-window Lanczos-sinc reconstruction curve computed strictly from x[n]. */
  reconstructedPoints?: ChartXYPoint[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** Always false in comparison mode because datasets have distinct coordinate sets. */
  isNormalizedSafe: boolean;
}

export interface ComparisonOverlayOptions {
  aliasPoints?: readonly ChartXYPoint[];
  reconstructedPoints?: readonly ChartXYPoint[];
}

export interface FormattedTooltipContent {
  title: string;
  lines: string[];
}

interface YBoundsAccumulator {
  minY: number;
  maxY: number;
}

function finalizeZeroInclusiveYBounds(minY: number, maxY: number): { yMin: number; yMax: number } {
  if (minY === maxY) {
    return { yMin: -1, yMax: 1 };
  }

  const span = maxY - minY;
  const padding = Math.max(span * 0.14, 0.2);
  return {
    yMin: minY < 0 ? minY - padding : Math.min(-0.2, minY - padding * 0.35),
    yMax: maxY > 0 ? maxY + padding : Math.max(0.2, maxY + padding * 0.35),
  };
}

function accumulateYBounds(points: readonly { y: number }[], bounds: YBoundsAccumulator): void {
  for (let i = 0; i < points.length; i++) {
    const value = points[i]!.y;
    if (!Number.isFinite(value)) {
      throw new RangeError('Discrete chart data contains a non-finite amplitude value.');
    }
    if (value < bounds.minY) bounds.minY = value;
    if (value > bounds.maxY) bounds.maxY = value;
  }
}

function computeZeroInclusiveYBounds(values: readonly number[]): { yMin: number; yMax: number } {
  let minY = 0;
  let maxY = 0;

  for (const value of values) {
    if (!Number.isFinite(value)) {
      throw new RangeError('Discrete chart data contains a non-finite amplitude value.');
    }
    if (value < minY) minY = value;
    if (value > maxY) maxY = value;
  }

  return finalizeZeroInclusiveYBounds(minY, maxY);
}

/** Converts a sampled `DiscreteTimeSignalData` sequence to index-based stem chart coordinates. */
export function convertDiscreteSamplesToStemData(data: DiscreteTimeSignalData): StemChartData {
  if (data.samples.length === 0) {
    return {
      points: [],
      xMin: -1,
      xMax: 1,
      yMin: -1,
      yMax: 1,
      isEmpty: true,
      isStrictlyIncreasing: true,
    };
  }

  const points: StemChartPoint[] = new Array<StemChartPoint>(data.samples.length);
  const values: number[] = new Array<number>(data.samples.length);
  let previousX = Number.NEGATIVE_INFINITY;
  let isStrictlyIncreasing = true;

  for (let i = 0; i < data.samples.length; i++) {
    const sample = data.samples[i]!;
    if (
      !Number.isSafeInteger(sample.index) ||
      !Number.isFinite(sample.time) ||
      !Number.isFinite(sample.value)
    ) {
      throw new RangeError(`Invalid discrete sample encountered at array position ${i}.`);
    }

    if (sample.index <= previousX) {
      isStrictlyIncreasing = false;
    }
    previousX = sample.index;

    points[i] = {
      x: sample.index,
      y: sample.value,
      sampleIndex: sample.index,
      sampleTime: sample.time,
    };
    values[i] = sample.value;
  }

  const firstIndex = points[0]!.x;
  const lastIndex = points[points.length - 1]!.x;
  const xPad = firstIndex === lastIndex ? 1 : Math.max(0.6, (lastIndex - firstIndex) * 0.04);
  const { yMin, yMax } = computeZeroInclusiveYBounds(values);

  return {
    points,
    xMin: firstIndex - xPad,
    xMax: lastIndex + xPad,
    yMin,
    yMax,
    isEmpty: false,
    isStrictlyIncreasing,
  };
}

/**
 * Converts a native discrete-time unit-sample sequence `K δ[n - n0]` to
 * index-based stem coordinates. Keeps `sampleTime = n / Fs` purely for tooltip
 * context when displayed alongside the lab sampling frequency.
 */
export function convertDiscreteUnitSampleToStemData(
  data: DiscreteUnitSampleData,
  samplingFrequency: number,
): StemChartData {
  if (!Number.isFinite(samplingFrequency) || samplingFrequency <= 0) {
    throw new RangeError(
      `Sampling frequency must be finite and positive. Received: ${samplingFrequency}`,
    );
  }

  if (data.samples.length === 0) {
    return {
      points: [],
      xMin: -1,
      xMax: 1,
      yMin: -1,
      yMax: 1,
      isEmpty: true,
      isStrictlyIncreasing: true,
    };
  }

  const points: StemChartPoint[] = new Array<StemChartPoint>(data.samples.length);
  const values: number[] = new Array<number>(data.samples.length);
  let previousX = Number.NEGATIVE_INFINITY;
  let isStrictlyIncreasing = true;

  for (let i = 0; i < data.samples.length; i++) {
    const sample = data.samples[i]!;
    if (!Number.isSafeInteger(sample.index) || !Number.isFinite(sample.value)) {
      throw new RangeError(`Invalid discrete unit sample at position ${i}.`);
    }
    if (sample.index <= previousX) {
      isStrictlyIncreasing = false;
    }
    previousX = sample.index;

    const rawTime = sample.index / samplingFrequency;
    const sampleTime = Math.abs(rawTime) < 1e-15 ? 0 : rawTime;

    points[i] = {
      x: sample.index,
      y: sample.value,
      sampleIndex: sample.index,
      sampleTime,
    };
    values[i] = sample.value;
  }

  const firstIndex = points[0]!.x;
  const lastIndex = points[points.length - 1]!.x;
  const xPad = firstIndex === lastIndex ? 1 : Math.max(0.6, (lastIndex - firstIndex) * 0.04);
  const { yMin, yMax } = computeZeroInclusiveYBounds(values);

  return {
    points,
    xMin: firstIndex - xPad,
    xMax: lastIndex + xPad,
    yMin,
    yMax,
    isEmpty: false,
    isStrictlyIncreasing,
  };
}

/**
 * Prepares shared **time-axis** comparison data overlaying the continuous-time
 * curve (`x = t`) with discrete-time samples (`x = sample.time`, preserving `sampleIndex`).
 *
 * Always sets `isNormalizedSafe: false` because multiple datasets with distinct
 * coordinate sets (and potential discontinuity pairs) do not satisfy Chart.js
 * normalization assumptions together.
 */
export function convertToComparisonChartData(
  continuousPoints: readonly ChartXYPoint[],
  discreteData: DiscreteTimeSignalData,
  overlays?: ComparisonOverlayOptions,
): ComparisonChartData {
  if (continuousPoints.length < 2) {
    throw new RangeError('Continuous comparison dataset must contain at least 2 points.');
  }

  const discretePoints: StemChartPoint[] = discreteData.samples.map((sample) => ({
    x: sample.time,
    y: sample.value,
    sampleIndex: sample.index,
    sampleTime: sample.time,
  }));

  const rawAliasPoints = overlays?.aliasPoints;
  const rawReconstructedPoints = overlays?.reconstructedPoints;

  const bounds: YBoundsAccumulator = { minY: 0, maxY: 0 };
  accumulateYBounds(continuousPoints, bounds);
  accumulateYBounds(discretePoints, bounds);
  if (rawAliasPoints) {
    accumulateYBounds(rawAliasPoints, bounds);
  }
  if (rawReconstructedPoints) {
    accumulateYBounds(rawReconstructedPoints, bounds);
  }

  const { yMin, yMax } = finalizeZeroInclusiveYBounds(bounds.minY, bounds.maxY);

  return {
    continuousPoints: [...continuousPoints],
    discretePoints,
    ...(rawAliasPoints && rawAliasPoints.length >= 2 ? { aliasPoints: [...rawAliasPoints] } : {}),
    ...(rawReconstructedPoints && rawReconstructedPoints.length >= 2
      ? { reconstructedPoints: [...rawReconstructedPoints] }
      : {}),
    xMin: discreteData.timeRange.startTime,
    xMax: discreteData.timeRange.endTime,
    yMin,
    yMax,
    isNormalizedSafe: false,
  };
}

/** Formats tooltip text for a discrete stem chart marker (`n`, `t`, and `x[n]`). */
export function formatDiscreteTooltipContent(point: StemChartPoint): FormattedTooltipContent {
  return {
    title: `Index: n = ${point.sampleIndex}`,
    lines: [
      `Time: ${formatTimeValue(point.sampleTime)}`,
      `Value: x[${point.sampleIndex}] = ${formatAmplitudeValue(point.y)}`,
    ],
  };
}

/** Formats tooltip text for a discrete marker inside the shared time-axis comparison plot. */
export function formatComparisonDiscreteTooltipContent(
  point: StemChartPoint,
): FormattedTooltipContent {
  return {
    title: `Sample x[${point.sampleIndex}]`,
    lines: [
      `Time: ${formatTimeValue(point.sampleTime)}`,
      `Value: ${formatAmplitudeValue(point.y)}`,
    ],
  };
}
