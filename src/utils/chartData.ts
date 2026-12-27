/**
 * Chart.js Data Conversion Helpers
 *
 * Keeps chart-specific `{ x, y }` formatting and discontinuity transition
 * insertion separate from the pure mathematical engine (`waveforms.ts`) and
 * plot-data layer (`plotData.ts`).
 */

import type {
  NonPeriodicCriticalPoint,
  NonPeriodicPlotData,
} from '../logic/nonPeriodicPlotData.ts';
import type { SignalPlotData } from '../logic/plotData.ts';
import {
  MAX_PLOT_POINTS,
  WAVEFORM_TYPES,
  isWaveformType,
  type SignalParameters,
} from '../logic/waveforms.ts';

/** Upper bound on injected discontinuity/corner boundary events per plot. */
export const MAX_TRANSITION_EVENTS = 5_000;

/** XY coordinate format expected by Chart.js linear line charts. */
export interface ChartXYPoint {
  x: number;
  y: number;
}

/** Validated Chart.js-ready point array plus ordering metadata. */
export interface ConvertedChartData {
  points: ChartXYPoint[];
  /** True when all `x` values are non-decreasing (`x[i] >= x[i - 1]`). */
  isSortedAscending: boolean;
  /** True when all `x` values are sorted and unique (`x[i] > x[i - 1]`), required for Chart.js `normalized: true`. */
  isStrictlyIncreasing: boolean;
}

interface BoundaryEvent {
  time: number;
  values: readonly number[];
}

function validatePlotDataStructure(plotData: SignalPlotData): void {
  const { startTime, endTime } = plotData.timeRange;
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || startTime > endTime) {
    throw new RangeError(
      `Invalid plot time range: [${startTime}, ${endTime}]. Expected finite startTime <= endTime.`,
    );
  }

  if (!Array.isArray(plotData.points) || plotData.points.length < 2) {
    throw new RangeError('Plot data must contain at least 2 points.');
  }
}

function validateSignalParametersForChart(parameters: SignalParameters): void {
  if (!isWaveformType(parameters.waveformType)) {
    throw new RangeError(
      `Unsupported waveform type: ${String(parameters.waveformType)}. Expected one of: ${WAVEFORM_TYPES.join(', ')}.`,
    );
  }
  if (!Number.isFinite(parameters.amplitude)) {
    throw new RangeError(`Amplitude must be a finite number. Received: ${parameters.amplitude}`);
  }
  if (!Number.isFinite(parameters.frequency) || parameters.frequency < 0) {
    throw new RangeError(
      `Frequency must be a finite non-negative number. Received: ${parameters.frequency}`,
    );
  }
  if (!Number.isFinite(parameters.phaseDegrees)) {
    throw new RangeError(
      `Phase (degrees) must be a finite number. Received: ${parameters.phaseDegrees}`,
    );
  }
  if (!Number.isFinite(parameters.dcOffset)) {
    throw new RangeError(`DC offset must be a finite number. Received: ${parameters.dcOffset}`);
  }
}

function assertFiniteValue(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} overflowed to a non-finite value.`);
  }
  return value;
}

function computeBoundaryEpsilon(startTime: number, endTime: number): number {
  const duration = endTime - startTime;
  const scale = Math.max(1, Math.abs(startTime), Math.abs(endTime));
  return Math.min(duration * 1e-6, scale * 1e-12);
}

function buildBoundaryEvents(
  parameters: SignalParameters,
  startTime: number,
  endTime: number,
  boundaryEpsilon: number,
): BoundaryEvent[] {
  const { waveformType, amplitude, frequency, phaseDegrees, dcOffset } = parameters;
  const phaseCycles = phaseDegrees / 360;
  const startCycles = frequency * startTime;
  const endCycles = frequency * endTime;
  if (!Number.isFinite(startCycles) || !Number.isFinite(endCycles)) {
    throw new RangeError(
      `Cycle count overflowed while computing waveform transitions for frequency=${frequency}.`,
    );
  }

  const startPhase = startCycles + phaseCycles;
  const endPhase = endCycles + phaseCycles;
  if (!Number.isFinite(startPhase) || !Number.isFinite(endPhase)) {
    throw new RangeError('Phase-shifted cycle count overflowed while computing transitions.');
  }

  // Square and triangular have critical points every half cycle (k / 2).
  // Rising sawtooth resets at integer cycles (k).
  const divisor = waveformType === 'sawtooth' ? 1 : 2;
  const scaledStart = divisor * startPhase;
  const scaledEnd = divisor * endPhase;
  if (!Number.isFinite(scaledStart) || !Number.isFinite(scaledEnd)) {
    throw new RangeError('Scaled boundary index overflowed while computing transitions.');
  }

  const kStart = Math.floor(scaledStart) - 1;
  const kEnd = Math.ceil(scaledEnd) + 1;
  const candidateSpan = kEnd - kStart + 1;
  if (!Number.isFinite(candidateSpan) || candidateSpan < 0) {
    throw new RangeError('Transition boundary range overflowed.');
  }
  if (candidateSpan > MAX_TRANSITION_EVENTS + 4) {
    throw new RangeError(
      `Too many waveform transitions in [${startTime}, ${endTime}] s (limit: ${MAX_TRANSITION_EVENTS}). Reduce frequency or narrow the time window.`,
    );
  }

  const highValue = assertFiniteValue(amplitude + dcOffset, 'Upper waveform bound');
  const lowValue = assertFiniteValue(-amplitude + dcOffset, 'Lower waveform bound');
  const events: BoundaryEvent[] = [];

  for (let k = kStart; k <= kEnd; k++) {
    const rawTime = (k / divisor - phaseCycles) / frequency;
    if (!Number.isFinite(rawTime)) {
      throw new RangeError('Calculated transition timestamp overflowed.');
    }

    if (rawTime < startTime - boundaryEpsilon || rawTime > endTime + boundaryEpsilon) {
      continue;
    }

    const isAtStart = Math.abs(rawTime - startTime) <= boundaryEpsilon;
    const isAtEnd = Math.abs(rawTime - endTime) <= boundaryEpsilon;
    const time = isAtStart ? startTime : isAtEnd ? endTime : rawTime;
    const isEven = Math.abs(k % 2) === 0;

    let values: readonly number[];
    if (waveformType === 'square') {
      const leftValue = isEven ? lowValue : highValue;
      const rightValue = isEven ? highValue : lowValue;
      // At the left edge of the plot window only the right-continuous value lies inside.
      values = isAtStart ? [rightValue] : [leftValue, rightValue];
    } else if (waveformType === 'sawtooth') {
      // Rising sawtooth approaches +A + D from the left and resets to -A + D.
      values = isAtStart ? [lowValue] : [highValue, lowValue];
    } else {
      // Triangular wave is continuous with exact sharp corners at half cycles.
      values = [isEven ? lowValue : highValue];
    }

    events.push({ time, values });
    if (events.length > MAX_TRANSITION_EVENTS) {
      throw new RangeError(
        `Too many waveform transitions in [${startTime}, ${endTime}] s (limit: ${MAX_TRANSITION_EVENTS}). Reduce frequency or narrow the time window.`,
      );
    }
  }

  return events;
}

/**
 * Converts a `SignalPlotData` payload into Chart.js `{ x, y }` points and verifies
 * that every coordinate and time bound is finite.
 */
export function convertPlotDataToChartPoints(plotData: SignalPlotData): ConvertedChartData {
  validatePlotDataStructure(plotData);

  const chartPoints: ChartXYPoint[] = new Array<ChartXYPoint>(plotData.points.length);
  let isSortedAscending = true;
  let isStrictlyIncreasing = true;
  let previousX = Number.NEGATIVE_INFINITY;

  for (let index = 0; index < plotData.points.length; index++) {
    const point = plotData.points[index];
    if (!point || !Number.isFinite(point.time) || !Number.isFinite(point.value)) {
      throw new RangeError(`Invalid signal point encountered at index ${index}.`);
    }

    if (point.time < previousX) {
      isSortedAscending = false;
      isStrictlyIncreasing = false;
    } else if (point.time === previousX) {
      isStrictlyIncreasing = false;
    }
    previousX = point.time;

    chartPoints[index] = {
      x: point.time,
      y: point.value,
    };
  }

  return {
    points: chartPoints,
    isSortedAscending,
    isStrictlyIncreasing,
  };
}

function mergePointsWithBoundaries(
  samples: readonly { time: number; value: number }[],
  boundaries: readonly BoundaryEvent[],
  boundaryEpsilon: number,
): ConvertedChartData {
  const chartPoints: ChartXYPoint[] = [];
  let isSortedAscending = true;
  let isStrictlyIncreasing = true;
  let previousX = Number.NEGATIVE_INFINITY;

  const pushPoint = (x: number, y: number): void => {
    if (chartPoints.length >= MAX_PLOT_POINTS) {
      throw new RangeError(
        `Transition-adjusted point count exceeds safety limit (${MAX_PLOT_POINTS}). Reduce frequency or window width.`,
      );
    }
    if (x < previousX) {
      isSortedAscending = false;
      isStrictlyIncreasing = false;
    } else if (x === previousX) {
      isStrictlyIncreasing = false;
    }
    previousX = x;
    chartPoints.push({ x, y });
  };

  let pointIndex = 0;
  let boundaryIndex = 0;

  while (pointIndex < samples.length && boundaryIndex < boundaries.length) {
    const sample = samples[pointIndex]!;
    const boundary = boundaries[boundaryIndex]!;

    if (sample.time < boundary.time - boundaryEpsilon) {
      pushPoint(sample.time, sample.value);
      pointIndex++;
    } else if (Math.abs(sample.time - boundary.time) <= boundaryEpsilon) {
      // Skip ordinary samples landing on a critical boundary so they never
      // collide with or invert the exact left/right transition pair.
      pointIndex++;
    } else {
      for (const value of boundary.values) {
        pushPoint(boundary.time, value);
      }
      boundaryIndex++;
    }
  }

  while (boundaryIndex < boundaries.length) {
    const boundary = boundaries[boundaryIndex]!;
    while (
      pointIndex < samples.length &&
      samples[pointIndex]!.time <= boundary.time + boundaryEpsilon
    ) {
      pointIndex++;
    }
    for (const value of boundary.values) {
      pushPoint(boundary.time, value);
    }
    boundaryIndex++;
  }

  while (pointIndex < samples.length) {
    const sample = samples[pointIndex]!;
    pushPoint(sample.time, sample.value);
    pointIndex++;
  }

  return {
    points: chartPoints,
    isSortedAscending,
    isStrictlyIncreasing,
  };
}

/**
 * Converts a `SignalPlotData` payload into discontinuity-aware Chart.js `{ x, y }`
 * points based on the active periodic waveform parameters.
 */
export function convertSignalPlotDataToChartPoints(
  plotData: SignalPlotData,
  parameters: SignalParameters,
): ConvertedChartData {
  validatePlotDataStructure(plotData);
  validateSignalParametersForChart(parameters);

  const { startTime, endTime } = plotData.timeRange;
  const { waveformType, amplitude, frequency } = parameters;

  if (
    waveformType === 'sine' ||
    waveformType === 'cosine' ||
    amplitude === 0 ||
    frequency === 0 ||
    startTime === endTime
  ) {
    return convertPlotDataToChartPoints(plotData);
  }

  // Verify input points are valid and non-decreasing before merging transitions.
  let previousInputX = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < plotData.points.length; index++) {
    const point = plotData.points[index];
    if (!point || !Number.isFinite(point.time) || !Number.isFinite(point.value)) {
      throw new RangeError(`Invalid signal point encountered at index ${index}.`);
    }
    if (point.time < previousInputX) {
      throw new RangeError(
        `Signal points must be sorted in ascending time order to insert waveform transitions (index ${index}).`,
      );
    }
    previousInputX = point.time;
  }

  const boundaryEpsilon = computeBoundaryEpsilon(startTime, endTime);
  const boundaries = buildBoundaryEvents(parameters, startTime, endTime, boundaryEpsilon);
  return mergePointsWithBoundaries(plotData.points, boundaries, boundaryEpsilon);
}

function groupCriticalPointsIntoBoundaries(
  criticalPoints: readonly NonPeriodicCriticalPoint[],
): BoundaryEvent[] {
  const sorted = [...criticalPoints].sort((a, b) => {
    if (a.time !== b.time) {
      return a.time - b.time;
    }
    // Always place discontinuity-left before discontinuity-right at identical timestamps.
    const kindOrder = (kind: NonPeriodicCriticalPoint['kind']): number => {
      if (kind === 'discontinuity-left') return 0;
      if (kind === 'discontinuity-right') return 1;
      return 2;
    };
    return kindOrder(a.kind) - kindOrder(b.kind);
  });

  const grouped: BoundaryEvent[] = [];
  for (const point of sorted) {
    if (!Number.isFinite(point.time) || !Number.isFinite(point.value)) {
      throw new RangeError('Non-periodic critical point contains a non-finite coordinate.');
    }

    const lastGroup = grouped[grouped.length - 1];
    if (lastGroup && lastGroup.time === point.time) {
      (lastGroup.values as number[]).push(point.value);
    } else {
      grouped.push({ time: point.time, values: [point.value] });
    }
  }

  return grouped;
}

/**
 * Converts a `NonPeriodicPlotData` payload into Chart.js `{ x, y }` points by
 * merging uniformly sampled points with exact mathematical critical points:
 *
 * - `unit-step`: inserts ordered `(t0, D)` then `(t0, A + D)` for vertical transitions.
 * - `ramp`: inserts exact corner vertex without duplicating timestamps.
 * - `sinc`: inserts exact center peak without duplicating timestamps.
 * - `exponential`: uses ordinary samples directly.
 */
export function convertNonPeriodicPlotDataToChartPoints(
  plotData: NonPeriodicPlotData,
): ConvertedChartData {
  const { startTime, endTime } = plotData.timeRange;
  if (!Number.isFinite(startTime) || !Number.isFinite(endTime) || startTime > endTime) {
    throw new RangeError(
      `Invalid plot time range: [${startTime}, ${endTime}]. Expected finite startTime <= endTime.`,
    );
  }
  if (!Array.isArray(plotData.points) || plotData.points.length < 2) {
    throw new RangeError('Plot data must contain at least 2 points.');
  }

  let previousInputX = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < plotData.points.length; index++) {
    const point = plotData.points[index];
    if (!point || !Number.isFinite(point.time) || !Number.isFinite(point.value)) {
      throw new RangeError(`Invalid signal point encountered at index ${index}.`);
    }
    if (point.time < previousInputX) {
      throw new RangeError(
        `Non-periodic signal points must be sorted ascending (index ${index}).`,
      );
    }
    previousInputX = point.time;
  }

  if (plotData.criticalPoints.length === 0 || startTime === endTime) {
    return mergePointsWithBoundaries(plotData.points, [], 0);
  }

  const boundaryEpsilon = computeBoundaryEpsilon(startTime, endTime);
  const boundaries = groupCriticalPointsIntoBoundaries(plotData.criticalPoints);
  return mergePointsWithBoundaries(plotData.points, boundaries, boundaryEpsilon);
}

/** Formats a time coordinate cleanly for tooltips. */
export function formatTimeValue(timeSeconds: number): string {
  return `${timeSeconds.toFixed(3)} s`;
}

/** Formats an amplitude value cleanly for tooltips, avoiding `-0.000`. */
export function formatAmplitudeValue(amplitude: number): string {
  const normalized = Math.abs(amplitude) < 1e-12 ? 0 : amplitude;
  return normalized.toFixed(3);
}
