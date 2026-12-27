/**
 * Lightweight mathematical landmark summaries displayed beneath the SignalScope
 * visualization for both non-periodic (reusing `criticalPoints` / impulse data)
 * and periodic signals (transitions, corners, extrema, and level crossings).
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js dependencies.
 */

import type {
  NonPeriodicCriticalPoint,
  NonPeriodicPlotData,
  UnitImpulsePlotData,
} from '../logic/nonPeriodicPlotData.ts';
import type { NonPeriodicSignalParameters } from '../logic/nonPeriodicSignals.ts';
import type { TimeRange } from '../logic/plotData.ts';
import { calculateSignalValue, type SignalParameters } from '../logic/waveforms.ts';

export interface SignalLandmarkItem {
  readonly label: string;
  readonly value: string;
  readonly detail?: string;
}

export interface SignalLandmarkSummary {
  readonly heading: string;
  readonly note: string;
  readonly items: readonly SignalLandmarkItem[];
}

const EPSILON = 1e-9;
const MAX_ENUMERATED_EVENTS = 250;

function normalizeZero(value: number): number {
  return Object.is(value, -0) || Math.abs(value) < 1e-12 ? 0 : value;
}

function fmt(value: number, maxDecimals = 3): string {
  const clean = normalizeZero(value);
  return clean.toFixed(maxDecimals).replace(/\.?0+$/, '');
}

function countGridEvents(
  startTime: number,
  endTime: number,
  frequency: number,
  phaseCycles: number,
  eventsPerCycle: number,
  includeStart: boolean,
): { count: number; firstTime: number | null } {
  const duration = endTime - startTime;
  const approxCount = frequency * eventsPerCycle * duration;
  if (!Number.isFinite(approxCount) || approxCount > MAX_ENUMERATED_EVENTS * 4) {
    // Closed-form fallback without iterating when the interval spans many cycles.
    const scaledStart = eventsPerCycle * (frequency * startTime + phaseCycles);
    const scaledEnd = eventsPerCycle * (frequency * endTime + phaseCycles);
    if (!Number.isFinite(scaledStart) || !Number.isFinite(scaledEnd)) {
      return { count: 0, firstTime: null };
    }
    const kMin = includeStart
      ? Math.ceil(scaledStart - EPSILON)
      : Math.floor(scaledStart + EPSILON) + 1;
    const kMax = Math.floor(scaledEnd + EPSILON);
    const count = Math.max(0, kMax - kMin + 1);
    const firstTime =
      count > 0 ? (kMin / eventsPerCycle - phaseCycles) / frequency : null;
    return {
      count,
      firstTime: firstTime !== null && Number.isFinite(firstTime) ? firstTime : null,
    };
  }

  const scaledStart = eventsPerCycle * (frequency * startTime + phaseCycles);
  const scaledEnd = eventsPerCycle * (frequency * endTime + phaseCycles);
  const kMin = includeStart
    ? Math.ceil(scaledStart - EPSILON)
    : Math.floor(scaledStart + EPSILON) + 1;
  const kMax = Math.floor(scaledEnd + EPSILON);

  let count = 0;
  let firstTime: number | null = null;
  for (let k = kMin; k <= kMax; k++) {
    const t = (k / eventsPerCycle - phaseCycles) / frequency;
    if (!Number.isFinite(t)) {
      continue;
    }
    const afterStart = includeStart ? t >= startTime - EPSILON : t > startTime + EPSILON;
    if (afterStart && t <= endTime + EPSILON) {
      if (firstTime === null) {
        firstTime = t;
      }
      count++;
    }
  }
  return { count, firstTime };
}

function findFirstMatchOnGrid(
  startTime: number,
  endTime: number,
  frequency: number,
  phaseCycles: number,
  targetPhaseMod1: number,
): number | null {
  const startCycles = frequency * startTime + phaseCycles - targetPhaseMod1;
  const kMin = Math.ceil(startCycles - EPSILON);
  const candidate = (kMin + targetPhaseMod1 - phaseCycles) / frequency;
  if (!Number.isFinite(candidate) || candidate > endTime + EPSILON) {
    return null;
  }
  return Math.max(startTime, Math.min(endTime, candidate));
}

function getNonPeriodicCriticalPoints(
  plotData: NonPeriodicPlotData | null | undefined,
  predicate: (point: NonPeriodicCriticalPoint) => boolean,
): NonPeriodicCriticalPoint[] {
  if (!plotData) {
    return [];
  }
  return plotData.criticalPoints.filter(predicate);
}

/**
 * Generates concise landmark details for any non-periodic signal, reusing
 * `NonPeriodicPlotData.criticalPoints` and `UnitImpulsePlotData` when provided.
 */
export function getNonPeriodicLandmarks(
  parameters: NonPeriodicSignalParameters,
  timeRange: TimeRange,
  plotData?: NonPeriodicPlotData | null,
  impulseData?: UnitImpulsePlotData | null,
): SignalLandmarkSummary {
  const { startTime, endTime } = timeRange;

  switch (parameters.signalType) {
    case 'unit-step': {
      const t0 = parameters.timeShift;
      const leftPoints = getNonPeriodicCriticalPoints(
        plotData,
        (pt) => pt.kind === 'discontinuity-left',
      );
      const rightPoints = getNonPeriodicCriticalPoints(
        plotData,
        (pt) => pt.kind === 'discontinuity-right',
      );
      const leftValue = leftPoints[0]?.value ?? parameters.dcOffset;
      const rightValue = rightPoints[0]?.value ?? parameters.amplitude + parameters.dcOffset;
      const inWindow = t0 >= startTime - EPSILON && t0 <= endTime + EPSILON;
      const atStartEdge = Math.abs(t0 - startTime) <= EPSILON;

      if (parameters.amplitude === 0) {
        return {
          heading: 'Key Landmarks',
          note: 'Step height A = 0, so the signal stays constant with no jump discontinuity.',
          items: [
            { label: 'Constant value', value: `x(t) = ${fmt(parameters.dcOffset)}` },
            { label: 'Configured shift', value: `t₀ = ${fmt(t0)} s` },
          ],
        };
      }

      const note = !inWindow
        ? `Transition t₀ = ${fmt(t0)} s lies outside the visible [${fmt(startTime)}, ${fmt(endTime)}] s window.`
        : atStartEdge
          ? `Transition sits at the window start; only the right-continuous value x(t₀) = ${fmt(rightValue)} lies inside.`
          : 'Right-continuous step: x(t₀) takes the post-step value A + D.';

      return {
        heading: 'Key Landmarks',
        note,
        items: [
          {
            label: 'Transition time',
            value: `t₀ = ${fmt(t0)} s`,
            detail: inWindow ? 'Visible in window' : 'Outside window',
          },
          { label: 'Before (t < t₀)', value: `D = ${fmt(leftValue)}` },
          { label: 'At & after (t ≥ t₀)', value: `A + D = ${fmt(rightValue)}` },
        ],
      };
    }

    case 'ramp': {
      const t0 = parameters.timeShift;
      const cornerPoints = getNonPeriodicCriticalPoints(plotData, (pt) => pt.kind === 'corner');
      const cornerValue = cornerPoints[0]?.value ?? parameters.dcOffset;
      const inWindow =
        cornerPoints.length > 0 || (t0 >= startTime - EPSILON && t0 <= endTime + EPSILON);

      if (parameters.slope === 0) {
        return {
          heading: 'Key Landmarks',
          note: 'Slope m = 0 units/s, so the signal stays flat with no corner change.',
          items: [
            { label: 'Constant value', value: `x(t) = ${fmt(parameters.dcOffset)}` },
            { label: 'Configured shift', value: `t₀ = ${fmt(t0)} s` },
          ],
        };
      }

      return {
        heading: 'Key Landmarks',
        note: inWindow
          ? 'Continuous corner at t₀: value stays D while slope changes from 0 to m.'
          : `Corner t₀ = ${fmt(t0)} s lies outside the visible [${fmt(startTime)}, ${fmt(endTime)}] s window.`,
        items: [
          {
            label: 'Corner time',
            value: `t₀ = ${fmt(t0)} s`,
            detail: inWindow ? 'Visible in window' : 'Outside window',
          },
          { label: 'Corner value', value: `x(t₀) = ${fmt(cornerValue)}` },
          { label: 'Slope change', value: `0 → ${fmt(parameters.slope)} units/s` },
        ],
      };
    }

    case 'exponential': {
      const refValue = parameters.amplitude + parameters.dcOffset;
      const behavior =
        parameters.amplitude === 0 || parameters.ratePerSecond === 0
          ? 'Constant'
          : parameters.ratePerSecond > 0
            ? 'Growing as t increases'
            : 'Decaying as t increases';
      const inWindow =
        parameters.referenceTime >= startTime - EPSILON &&
        parameters.referenceTime <= endTime + EPSILON;

      return {
        heading: 'Key Landmarks',
        note: 'Two-sided exponential is smooth everywhere — no artificial critical-point marker is needed.',
        items: [
          { label: 'Behaviour', value: behavior },
          {
            label: 'Reference point',
            value: `x(${fmt(parameters.referenceTime)} s) = ${fmt(refValue)}`,
            detail: inWindow ? 'Visible in window' : 'Outside window',
          },
          { label: 'Horizontal asymptote', value: `y = ${fmt(parameters.dcOffset)}` },
        ],
      };
    }

    case 'sinc': {
      const tc = parameters.centerTime;
      const centerPoints = getNonPeriodicCriticalPoints(plotData, (pt) => pt.kind === 'center');
      const centerValue = centerPoints[0]?.value ?? parameters.amplitude + parameters.dcOffset;
      const inWindow =
        centerPoints.length > 0 || (tc >= startTime - EPSILON && tc <= endTime + EPSILON);

      if (parameters.amplitude === 0 || parameters.scaleHz === 0) {
        return {
          heading: 'Key Landmarks',
          note: 'With A = 0 or scale B = 0 Hz, sinc stays constant across all time.',
          items: [
            { label: 'Constant value', value: `x(t) = ${fmt(centerValue)}` },
            { label: 'Centre time', value: `t꜀ = ${fmt(tc)} s` },
          ],
        };
      }

      const firstNullOffset = 1 / parameters.scaleHz;
      return {
        heading: 'Key Landmarks',
        note: inWindow
          ? 'Normalized sinc(z) = sin(πz)/(πz) reaches its exact centre peak A + D at t꜀.'
          : `Centre t꜀ = ${fmt(tc)} s lies outside the visible [${fmt(startTime)}, ${fmt(endTime)}] s window.`,
        items: [
          {
            label: 'Centre time',
            value: `t꜀ = ${fmt(tc)} s`,
            detail: inWindow ? 'Visible in window' : 'Outside window',
          },
          { label: 'Centre value', value: `x(t꜀) = ${fmt(centerValue)}` },
          {
            label: 'First DC crossings',
            value: `${fmt(tc - firstNullOffset)} s, ${fmt(tc + firstNullOffset)} s`,
            detail: `Offset ±${fmt(firstNullOffset)} s from t꜀`,
          },
        ],
      };
    }

    case 'unit-impulse': {
      const visibleImpulse = impulseData
        ? impulseData.impulse
        : parameters.location >= startTime - EPSILON && parameters.location <= endTime + EPSILON
          ? { time: parameters.location, area: parameters.area }
          : null;

      return {
        heading: 'Key Landmarks',
        note: visibleImpulse
          ? 'Ideal Dirac delta distribution: defined by integral area K, not a finite peak amplitude. Arrow height is illustrative.'
          : `Impulse location t₀ = ${fmt(parameters.location)} s lies outside the visible [${fmt(startTime)}, ${fmt(endTime)}] s window.`,
        items: [
          {
            label: 'Impulse location',
            value: `t₀ = ${fmt(parameters.location)} s`,
            detail: visibleImpulse ? 'Visible in window' : 'Outside window',
          },
          {
            label: 'Integral area',
            value: `K = ${fmt(parameters.area)}`,
            detail:
              parameters.area === 0
                ? 'Zero strength'
                : parameters.area > 0
                  ? 'Positive impulse (upward arrow)'
                  : 'Negative impulse (downward arrow)',
          },
        ],
      };
    }
  }
}

/**
 * Generates concise transition, corner, extrema, and crossing summaries for
 * any periodic waveform across the active visible time window.
 */
export function getPeriodicLandmarks(
  parameters: SignalParameters,
  timeRange: TimeRange,
): SignalLandmarkSummary {
  const { startTime, endTime } = timeRange;
  const { waveformType, amplitude, frequency, phaseDegrees, dcOffset } = parameters;

  if (amplitude === 0 || frequency === 0) {
    let constantLabel = `Constant (${fmt(dcOffset)})`;
    try {
      constantLabel = `Constant (${fmt(calculateSignalValue(startTime, parameters))})`;
    } catch {
      constantLabel = 'Constant';
    }

    return {
      heading: 'Key Landmarks',
      note:
        amplitude === 0
          ? 'Amplitude A = 0 produces a constant signal with no extrema or transitions.'
          : 'Frequency f = 0 Hz produces a constant signal with no repeating cycles.',
      items: [
        {
          label: 'Signal level',
          value: constantLabel,
        },
        { label: 'Fundamental period', value: 'Not uniquely defined' },
      ],
    };
  }

  const period = 1 / frequency;
  const halfPeriod = period / 2;
  const phaseCycles = phaseDegrees / 360;
  const high = Math.abs(amplitude) + dcOffset;
  const low = -Math.abs(amplitude) + dcOffset;

  switch (waveformType) {
    case 'square': {
      const transitions = countGridEvents(startTime, endTime, frequency, phaseCycles, 2, false);
      return {
        heading: 'Key Landmarks',
        note: `Discontinuous transitions occur every half-period (T/2 = ${fmt(halfPeriod)} s).`,
        items: [
          { label: 'Levels', value: `${fmt(amplitude + dcOffset)} / ${fmt(-amplitude + dcOffset)}` },
          {
            label: 'Transitions in window',
            value: `${transitions.count}`,
            detail:
              transitions.firstTime !== null
                ? `First interior jump at t = ${fmt(transitions.firstTime)} s`
                : 'No interior jump in window',
          },
          { label: 'Half-period', value: `T/2 = ${fmt(halfPeriod)} s` },
        ],
      };
    }

    case 'sawtooth': {
      const resets = countGridEvents(startTime, endTime, frequency, phaseCycles, 1, false);
      return {
        heading: 'Key Landmarks',
        note: `Instantaneous resets occur once every period (T = ${fmt(period)} s) from ${fmt(amplitude + dcOffset)} back to ${fmt(-amplitude + dcOffset)}.`,
        items: [
          { label: 'Reset jump', value: `${fmt(amplitude + dcOffset)} → ${fmt(-amplitude + dcOffset)}` },
          {
            label: 'Resets in window',
            value: `${resets.count}`,
            detail:
              resets.firstTime !== null
                ? `First reset at t = ${fmt(resets.firstTime)} s`
                : 'No interior reset in window',
          },
          { label: 'Slope', value: `${fmt(2 * amplitude * frequency)} units/s` },
        ],
      };
    }

    case 'triangular': {
      const corners = countGridEvents(startTime, endTime, frequency, phaseCycles, 2, true);
      return {
        heading: 'Key Landmarks',
        note: `Sharp corners occur at cycle boundaries and half-periods (every T/2 = ${fmt(halfPeriod)} s).`,
        items: [
          { label: 'Extrema range', value: `${fmt(low)} to ${fmt(high)}` },
          {
            label: 'Corners in window',
            value: `${corners.count}`,
            detail:
              corners.firstTime !== null
                ? `First corner at t = ${fmt(corners.firstTime)} s`
                : 'No corner in window',
          },
          { label: 'Slope magnitude', value: `${fmt(4 * Math.abs(amplitude) * frequency)} units/s` },
        ],
      };
    }

    case 'sine':
    case 'cosine': {
      const maxPhase =
        waveformType === 'sine'
          ? amplitude >= 0
            ? 0.25
            : 0.75
          : amplitude >= 0
            ? 0
            : 0.5;
      const minPhase = (maxPhase + 0.5) % 1;
      const crossingPhase = waveformType === 'sine' ? 0 : 0.25;

      const firstMax = findFirstMatchOnGrid(startTime, endTime, frequency, phaseCycles, maxPhase);
      const firstMin = findFirstMatchOnGrid(startTime, endTime, frequency, phaseCycles, minPhase);
      const crossings = countGridEvents(
        startTime,
        endTime,
        frequency,
        phaseCycles - crossingPhase,
        2,
        true,
      );
      const crossingLabel = dcOffset === 0 ? 'Zero crossings' : `Crossings at y = ${fmt(dcOffset)}`;

      return {
        heading: 'Key Landmarks',
        note: `Maxima and minima repeat every T = ${fmt(period)} s; ${dcOffset === 0 ? 'zero' : 'DC-level'} crossings occur every T/2 = ${fmt(halfPeriod)} s.`,
        items: [
          {
            label: `Maximum (${fmt(high)})`,
            value: firstMax !== null ? `First at t = ${fmt(firstMax)} s` : 'Not in window',
          },
          {
            label: `Minimum (${fmt(low)})`,
            value: firstMin !== null ? `First at t = ${fmt(firstMin)} s` : 'Not in window',
          },
          {
            label: crossingLabel,
            value: `${crossings.count}`,
            detail:
              crossings.firstTime !== null
                ? `First at t = ${fmt(crossings.firstTime)} s`
                : 'None in window',
          },
        ],
      };
    }
  }
}
