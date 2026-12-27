/**
 * SignalScope Non-Periodic Plot Data & Adaptive Resolution Layer
 *
 * Generates library-independent plotting payloads for `unit-step`, `ramp`,
 * `exponential`, and `sinc` signals with exact critical-point metadata, and
 * keeps the Dirac delta impulse (`UnitImpulsePlotData`) completely separate
 * from finite-valued `SignalPoint` arrays.
 *
 * Pure TypeScript module with zero React, DOM, Chart.js, or browser API dependencies.
 */

import { POINTS_PER_PIXEL, type TimeRange } from './plotData.ts';
import {
  assertValidContinuousNonPeriodicParameters,
  assertValidUnitImpulseParameters,
  generateNonPeriodicSignalPoints,
  type ContinuousNonPeriodicParameters,
  type UnitImpulseParameters,
} from './nonPeriodicSignals.ts';
import { MAX_PLOT_POINTS, MIN_PLOT_POINTS, type SignalPoint } from './waveforms.ts';

/** Baseline visual plotting density in points per horizontal CSS pixel. */
export const NON_PERIODIC_POINTS_PER_PIXEL = POINTS_PER_PIXEL;

/** Visual density target in points per exponential e-fold change across the interval. */
export const POINTS_PER_EXPONENTIAL_EFOLD = 16;

/** Visual density target in points per normalized sinc lobe (width = 1 / scaleHz). */
export const POINTS_PER_SINC_LOBE = 24;

/** Mathematical landmark classification attached alongside uniform plot samples. */
export type NonPeriodicCriticalPointKind =
  | 'discontinuity-left'
  | 'discontinuity-right'
  | 'corner'
  | 'center';

/** Exact mathematical feature point preserved independently of the uniform sample grid. */
export interface NonPeriodicCriticalPoint {
  time: number;
  value: number;
  kind: NonPeriodicCriticalPointKind;
}

/** Resolution metadata distinguishing uniform samples, critical landmarks, and combined cap. */
export interface NonPeriodicPlotResolutionInfo {
  /** Number of uniformly generated finite sample points. */
  samplePointCount: number;
  /** Number of exact critical points preserved in `criticalPoints`. */
  criticalPointCount: number;
  /** Combined count (`samplePointCount + criticalPointCount`), always <= MAX_PLOT_POINTS. */
  totalPointCount: number;
  /** True when requested plotting density exceeded available sample budget under MAX_PLOT_POINTS. */
  resolutionLimited: boolean;
}

/** Graph-library-independent plotting payload for a finite-valued non-periodic signal. */
export interface NonPeriodicPlotData {
  signalType: ContinuousNonPeriodicParameters['signalType'];
  points: SignalPoint[];
  criticalPoints: NonPeriodicCriticalPoint[];
  timeRange: TimeRange;
  resolution: NonPeriodicPlotResolutionInfo;
}

/**
 * Distinct plotting representation for a Dirac delta impulse `K * δ(t - t0)`.
 *
 * No finite `SignalPoint` array is produced because δ(t) is a distribution, not
 * an ordinary function with a finite peak value.
 */
export interface UnitImpulsePlotData {
  signalType: 'unit-impulse';
  timeRange: TimeRange;
  impulse: {
    time: number;
    area: number;
  } | null;
}

function assertValidTimeRange(timeRange: TimeRange): number {
  if (!Number.isFinite(timeRange.startTime)) {
    throw new RangeError(`Start time must be a finite number. Received: ${timeRange.startTime}`);
  }
  if (!Number.isFinite(timeRange.endTime)) {
    throw new RangeError(`End time must be a finite number. Received: ${timeRange.endTime}`);
  }
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }

  const duration = timeRange.endTime - timeRange.startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Time interval duration overflowed for startTime=${timeRange.startTime}, endTime=${timeRange.endTime}.`,
    );
  }

  return duration;
}

function assertValidPlotWidth(plotWidthPx: number): void {
  if (!Number.isFinite(plotWidthPx) || plotWidthPx <= 0) {
    throw new RangeError(`Plot width must be a positive finite number. Received: ${plotWidthPx}`);
  }
}

function buildCriticalPoints(
  parameters: ContinuousNonPeriodicParameters,
  timeRange: TimeRange,
): NonPeriodicCriticalPoint[] {
  const { startTime, endTime } = timeRange;

  switch (parameters.signalType) {
    case 'unit-step': {
      if (parameters.amplitude === 0) {
        return [];
      }
      const t0 = parameters.timeShift;
      // When t0 equals startTime, the uniform starting point already holds A + D.
      if (t0 > startTime && t0 <= endTime) {
        const rightValue = parameters.amplitude + parameters.dcOffset;
        if (!Number.isFinite(rightValue)) {
          throw new RangeError(
            `Unit-step transition value overflowed (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset}).`,
          );
        }
        return [
          { time: t0, value: parameters.dcOffset, kind: 'discontinuity-left' },
          { time: t0, value: rightValue, kind: 'discontinuity-right' },
        ];
      }
      return [];
    }
    case 'ramp': {
      if (parameters.slope === 0) {
        return [];
      }
      const t0 = parameters.timeShift;
      if (t0 >= startTime && t0 <= endTime) {
        return [{ time: t0, value: parameters.dcOffset, kind: 'corner' }];
      }
      return [];
    }
    case 'sinc': {
      if (parameters.amplitude === 0 || parameters.scaleHz === 0) {
        return [];
      }
      const tc = parameters.centerTime;
      if (tc >= startTime && tc <= endTime) {
        const centerValue = parameters.amplitude + parameters.dcOffset;
        if (!Number.isFinite(centerValue)) {
          throw new RangeError(
            `Sinc center value overflowed (amplitude=${parameters.amplitude}, dcOffset=${parameters.dcOffset}).`,
          );
        }
        return [{ time: tc, value: centerValue, kind: 'center' }];
      }
      return [];
    }
    case 'exponential':
      // Two-sided exponential is smooth everywhere; no extra landmark points needed.
      return [];
  }
}

/**
 * Computes deterministic adaptive plotting resolution for a finite-valued
 * non-periodic signal while reserving space in `MAX_PLOT_POINTS` for exact
 * mathematical critical points.
 */
export function getRecommendedNonPeriodicPointCount(
  parameters: ContinuousNonPeriodicParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): NonPeriodicPlotResolutionInfo {
  assertValidContinuousNonPeriodicParameters(parameters);
  const duration = assertValidTimeRange(timeRange);
  assertValidPlotWidth(plotWidthPx);

  const criticalPointCount = buildCriticalPoints(parameters, timeRange).length;
  const maxSampleBudget = MAX_PLOT_POINTS - criticalPointCount;
  const maxIntervals = maxSampleBudget - 1;

  if (duration === 0) {
    return {
      samplePointCount: MIN_PLOT_POINTS,
      criticalPointCount,
      totalPointCount: MIN_PLOT_POINTS + criticalPointCount,
      resolutionLimited: false,
    };
  }

  const maxWidthBeforeLimit = maxIntervals / NON_PERIODIC_POINTS_PER_PIXEL;
  if (plotWidthPx > maxWidthBeforeLimit) {
    return {
      samplePointCount: maxSampleBudget,
      criticalPointCount,
      totalPointCount: maxSampleBudget + criticalPointCount,
      resolutionLimited: true,
    };
  }

  let featureCount = MIN_PLOT_POINTS;
  if (parameters.signalType === 'exponential') {
    const eFolds = Math.abs(parameters.ratePerSecond) * duration;
    if (!Number.isFinite(eFolds)) {
      throw new RangeError(
        `Exponential e-fold count overflowed (ratePerSecond=${parameters.ratePerSecond}, duration=${duration}).`,
      );
    }
    if (eFolds > maxIntervals / POINTS_PER_EXPONENTIAL_EFOLD) {
      return {
        samplePointCount: maxSampleBudget,
        criticalPointCount,
        totalPointCount: maxSampleBudget + criticalPointCount,
        resolutionLimited: true,
      };
    }
    featureCount = Math.ceil(eFolds * POINTS_PER_EXPONENTIAL_EFOLD) + 1;
  } else if (parameters.signalType === 'sinc') {
    const lobes = parameters.scaleHz * duration;
    if (!Number.isFinite(lobes)) {
      throw new RangeError(
        `Sinc lobe count overflowed (scaleHz=${parameters.scaleHz}, duration=${duration}).`,
      );
    }
    if (lobes > maxIntervals / POINTS_PER_SINC_LOBE) {
      return {
        samplePointCount: maxSampleBudget,
        criticalPointCount,
        totalPointCount: maxSampleBudget + criticalPointCount,
        resolutionLimited: true,
      };
    }
    featureCount = Math.ceil(lobes * POINTS_PER_SINC_LOBE) + 1;
  }

  const pixelCount = Math.ceil(plotWidthPx * NON_PERIODIC_POINTS_PER_PIXEL) + 1;
  const desiredCount = Math.max(MIN_PLOT_POINTS, pixelCount, featureCount);

  if (desiredCount > maxSampleBudget) {
    return {
      samplePointCount: maxSampleBudget,
      criticalPointCount,
      totalPointCount: maxSampleBudget + criticalPointCount,
      resolutionLimited: true,
    };
  }

  return {
    samplePointCount: desiredCount,
    criticalPointCount,
    totalPointCount: desiredCount + criticalPointCount,
    resolutionLimited: false,
  };
}

/**
 * Generates graph-ready data for a finite-valued non-periodic signal with
 * adaptive sample resolution and exact critical-point metadata.
 */
export function generateNonPeriodicPlotData(
  parameters: ContinuousNonPeriodicParameters,
  timeRange: TimeRange,
  plotWidthPx: number,
): NonPeriodicPlotData {
  assertValidContinuousNonPeriodicParameters(parameters);
  assertValidTimeRange(timeRange);
  assertValidPlotWidth(plotWidthPx);

  const criticalPoints = buildCriticalPoints(parameters, timeRange);
  const resolution = getRecommendedNonPeriodicPointCount(parameters, timeRange, plotWidthPx);
  const points = generateNonPeriodicSignalPoints(
    parameters,
    timeRange.startTime,
    timeRange.endTime,
    resolution.samplePointCount,
  );

  return {
    signalType: parameters.signalType,
    points,
    criticalPoints,
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    resolution,
  };
}

/**
 * Produces a dedicated plot representation for an ideal or scaled Dirac delta
 * impulse `K * δ(t - t0)` without fabricating finite `SignalPoint` samples.
 *
 * Returns `impulse: null` when `location` lies outside the closed `[startTime, endTime]` interval.
 */
export function generateUnitImpulsePlotData(
  parameters: UnitImpulseParameters,
  timeRange: TimeRange,
): UnitImpulsePlotData {
  assertValidUnitImpulseParameters(parameters);
  assertValidTimeRange(timeRange);

  const inRange =
    parameters.location >= timeRange.startTime && parameters.location <= timeRange.endTime;

  return {
    signalType: 'unit-impulse',
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    impulse: inRange
      ? {
          time: parameters.location,
          area: parameters.area,
        }
      : null,
  };
}
