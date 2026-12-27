/**
 * SignalScope Phase 6 Equation Plot Data Generator
 *
 * Evaluates a parsed AST expression across an evenly spaced time grid while
 * gracefully preserving undefined/domain-error points and detected poles /
 * vertical asymptotes as `null` gaps (display layer only).
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js dependencies.
 */

import {
  evaluateExpression,
  type EvaluationResult,
  type ExpressionNode,
  type ParsedExpression,
} from './expressionParser.ts';
import type { TimeRange } from './plotData.ts';
import { MIN_PLOT_POINTS } from './waveforms.ts';

/** Hard upper bound on base plotted samples generated for a custom equation. */
export const MAX_EQUATION_PLOT_POINTS = 3_000;

/** Hard upper bound on inserted singularity gap points per plot window. */
export const MAX_DETECTED_SINGULARITIES = 200;

/** Hard cap on midpoint probes during the bounded numerical fallback pass. */
const MAX_FALLBACK_BISECTION_PROBES = 640;

/** Maximum bisection steps when verifying a single potential off-grid pole. */
const MAX_BISECTION_STEPS = 10;

/** Default visible time interval (seconds) for the Equation Builder. */
export const DEFAULT_EQUATION_TIME_RANGE: Readonly<TimeRange> = {
  startTime: -2,
  endTime: 2,
};

/** Default plotting point count balancing smoothness and low-end CPU performance. */
export const DEFAULT_EQUATION_POINT_COUNT = 800;

/** Classification for a detected vertical asymptote or pole. */
export type EquationSingularityKind = 'division-pole' | 'tan-asymptote' | 'numerical-pole';

/** Detected display-layer discontinuity/asymptote location within a plotting window. */
export interface EquationSingularity {
  time: number;
  kind: EquationSingularityKind;
}

/** Single coordinate returned for Chart.js plotting (`null` denotes an undefined gap). */
export interface EquationPlotPoint {
  time: number;
  value: number | null;
}

/** Complete plot payload plus sample validity, resolution, and singularity metadata. */
export interface EquationPlotData {
  points: EquationPlotPoint[];
  timeRange: TimeRange;
  validPointCount: number;
  invalidPointCount: number;
  totalPointCount: number;
  requestedPointCount: number;
  resolutionLimited: boolean;
  /** True when at least one pole or vertical asymptote was detected inside the plot window. */
  hasSingularities: boolean;
  /** Number of unique poles/asymptotes inserted as `null` gaps (display layer). */
  singularityCount: number;
  /** Sorted singularity timestamps inserted into `points` as `null` gaps. */
  singularities: EquationSingularity[];
  /** True when the interval contained more analytical singularities than `MAX_DETECTED_SINGULARITIES`. */
  singularityLimitReached: boolean;
}

interface AffineForm {
  slope: number;
  intercept: number;
}

/**
 * Evaluates a parsed equation at a single time instant `t`.
 * Never applies display-layer suppression or clamping.
 */
export function evaluateEquationAtTime(
  expression: ParsedExpression,
  time: number,
): EvaluationResult {
  return evaluateExpression(expression, time);
}

/** Returns true when a subtree contains no reference to variable `t`. */
function isConstantSubtree(node: ExpressionNode): boolean {
  switch (node.type) {
    case 'number':
    case 'constant':
      return true;
    case 'variable':
      return false;
    case 'unary':
      return isConstantSubtree(node.operand);
    case 'binary':
      return isConstantSubtree(node.left) && isConstantSubtree(node.right);
    case 'call':
      return isConstantSubtree(node.argument);
  }
}

function tryEvaluateConstantSubtree(node: ExpressionNode): number | null {
  if (!isConstantSubtree(node)) {
    return null;
  }
  const result = evaluateExpression(
    {
      rawInput: '',
      normalizedExpression: '',
      lhsLabel: null,
      root: node,
      nodeCount: 1,
      tokenCount: 1,
      maxDepth: 1,
    },
    0,
  );
  return result.ok && Number.isFinite(result.value) ? result.value : null;
}

/**
 * Recognizes expressions strictly affine in `t` (`a * t + b`) directly from the AST.
 * Supports nested addition, subtraction, multiplication by constants, unary +/-,
 * and division by non-zero constants.
 */
function tryExtractAffine(node: ExpressionNode): AffineForm | null {
  const constVal = tryEvaluateConstantSubtree(node);
  if (constVal !== null) {
    return { slope: 0, intercept: constVal };
  }

  switch (node.type) {
    case 'number':
    case 'constant':
      return { slope: 0, intercept: node.value };
    case 'variable':
      return { slope: 1, intercept: 0 };
    case 'unary': {
      const inner = tryExtractAffine(node.operand);
      if (!inner) return null;
      return node.operator === '-'
        ? { slope: -inner.slope, intercept: -inner.intercept }
        : inner;
    }
    case 'binary': {
      if (node.operator === '+' || node.operator === '-') {
        const left = tryExtractAffine(node.left);
        const right = tryExtractAffine(node.right);
        if (!left || !right) return null;
        return node.operator === '+'
          ? { slope: left.slope + right.slope, intercept: left.intercept + right.intercept }
          : { slope: left.slope - right.slope, intercept: left.intercept - right.intercept };
      }
      if (node.operator === '*') {
        const leftConst = tryEvaluateConstantSubtree(node.left);
        if (leftConst !== null) {
          const right = tryExtractAffine(node.right);
          return right
            ? { slope: leftConst * right.slope, intercept: leftConst * right.intercept }
            : null;
        }
        const rightConst = tryEvaluateConstantSubtree(node.right);
        if (rightConst !== null) {
          const left = tryExtractAffine(node.left);
          return left
            ? { slope: left.slope * rightConst, intercept: left.intercept * rightConst }
            : null;
        }
        return null;
      }
      if (node.operator === '/') {
        const rightConst = tryEvaluateConstantSubtree(node.right);
        if (rightConst !== null && rightConst !== 0) {
          const left = tryExtractAffine(node.left);
          return left
            ? { slope: left.slope / rightConst, intercept: left.intercept / rightConst }
            : null;
        }
        return null;
      }
      return null;
    }
    case 'call':
      return null;
  }
}

/** Returns true if the AST contains any operator or function capable of producing a pole/asymptote. */
function hasPotentialSingularityNode(node: ExpressionNode): boolean {
  switch (node.type) {
    case 'number':
    case 'constant':
    case 'variable':
      return false;
    case 'unary':
      return hasPotentialSingularityNode(node.operand);
    case 'binary':
      if (node.operator === '/') {
        return true;
      }
      if (node.operator === '^') {
        const expConst = tryEvaluateConstantSubtree(node.right);
        if (expConst !== null && expConst < 0) {
          return true;
        }
        if (expConst === null && !isConstantSubtree(node.right)) {
          return true;
        }
      }
      return hasPotentialSingularityNode(node.left) || hasPotentialSingularityNode(node.right);
    case 'call':
      if (node.name === 'tan') {
        return true;
      }
      return hasPotentialSingularityNode(node.argument);
  }
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Analytically extracts division poles, negative-power poles, and tangent
 * asymptotes for affine-in-time subexpressions within `[startTime, endTime]`.
 */
function collectAnalyticalSingularities(
  root: ExpressionNode,
  startTime: number,
  endTime: number,
  duration: number,
): { singularities: EquationSingularity[]; limitReached: boolean } {
  const raw: EquationSingularity[] = [];
  let limitReached = false;
  const edgeTolerance = Math.max(duration * 1e-12, 1e-12);

  const pushSingularity = (time: number, kind: EquationSingularityKind): void => {
    if (!Number.isFinite(time)) {
      return;
    }
    if (time < startTime - edgeTolerance || time > endTime + edgeTolerance) {
      return;
    }
    const clamped =
      time <= startTime ? startTime : time >= endTime ? endTime : normalizeZero(time);
    if (raw.length >= MAX_DETECTED_SINGULARITIES) {
      limitReached = true;
      return;
    }
    raw.push({ time: clamped, kind });
  };

  const walk = (node: ExpressionNode): void => {
    switch (node.type) {
      case 'number':
      case 'constant':
      case 'variable':
        return;
      case 'unary':
        walk(node.operand);
        return;
      case 'binary': {
        if (node.operator === '/') {
          const denomAffine = tryExtractAffine(node.right);
          if (denomAffine && denomAffine.slope !== 0 && Number.isFinite(denomAffine.slope)) {
            const rootTime = -denomAffine.intercept / denomAffine.slope;
            pushSingularity(rootTime, 'division-pole');
          }
        } else if (node.operator === '^') {
          const expConst = tryEvaluateConstantSubtree(node.right);
          if (expConst !== null && expConst < 0) {
            const baseAffine = tryExtractAffine(node.left);
            if (baseAffine && baseAffine.slope !== 0 && Number.isFinite(baseAffine.slope)) {
              const rootTime = -baseAffine.intercept / baseAffine.slope;
              pushSingularity(rootTime, 'division-pole');
            }
          }
        }
        walk(node.left);
        walk(node.right);
        return;
      }
      case 'call': {
        if (node.name === 'tan') {
          const argAffine = tryExtractAffine(node.argument);
          if (argAffine && argAffine.slope !== 0 && Number.isFinite(argAffine.slope)) {
            const kStartRaw =
              (argAffine.slope * startTime + argAffine.intercept - Math.PI / 2) / Math.PI;
            const kEndRaw =
              (argAffine.slope * endTime + argAffine.intercept - Math.PI / 2) / Math.PI;
            if (Number.isFinite(kStartRaw) && Number.isFinite(kEndRaw)) {
              const kMin = Math.ceil(Math.min(kStartRaw, kEndRaw) - 1e-12);
              const kMax = Math.floor(Math.max(kStartRaw, kEndRaw) + 1e-12);
              const span = kMax - kMin + 1;
              if (span > 0) {
                const remainingBudget = Math.max(0, MAX_DETECTED_SINGULARITIES - raw.length);
                if (span > remainingBudget) {
                  limitReached = true;
                }
                const countToEmit = Math.min(span, remainingBudget);
                for (let offset = 0; offset < countToEmit; offset++) {
                  const k = kMin + offset;
                  const rootTime = (Math.PI / 2 + k * Math.PI - argAffine.intercept) / argAffine.slope;
                  pushSingularity(rootTime, 'tan-asymptote');
                }
              }
            }
          }
        }
        walk(node.argument);
        return;
      }
    }
  };

  walk(root);
  return { singularities: deduplicateSingularities(raw, duration), limitReached };
}

function deduplicateSingularities(
  items: EquationSingularity[],
  duration: number,
): EquationSingularity[] {
  if (items.length <= 1) {
    return items;
  }
  const sorted = [...items].sort((a, b) => a.time - b.time);
  const dedupeTolerance = Math.max(duration * 1e-9, 1e-12);
  const result: EquationSingularity[] = [sorted[0]!];
  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i]!;
    const prev = result[result.length - 1]!;
    if (Math.abs(current.time - prev.time) > dedupeTolerance) {
      result.push(current);
    }
  }
  return result;
}

/** Computes median absolute difference between consecutive finite samples. */
function computeMedianAdjacentJump(points: readonly EquationPlotPoint[]): number {
  const jumps: number[] = [];
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1]!.value;
    const curr = points[i]!.value;
    if (prev !== null && curr !== null && Number.isFinite(prev) && Number.isFinite(curr)) {
      jumps.push(Math.abs(curr - prev));
    }
  }
  if (jumps.length === 0) {
    return 0;
  }
  jumps.sort((a, b) => a - b);
  return jumps[Math.floor(jumps.length / 2)]!;
}

/** Computes a robust magnitude scale (90th percentile of |y|) for display-layer outlier detection. */
function computeRobustMagnitudeScale(points: readonly EquationPlotPoint[]): number {
  const magnitudes: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const val = points[i]!.value;
    if (val !== null && Number.isFinite(val)) {
      magnitudes.push(Math.abs(val));
    }
  }
  if (magnitudes.length === 0) {
    return 1;
  }
  magnitudes.sort((a, b) => a - b);
  const p90Index = Math.min(magnitudes.length - 1, Math.floor(magnitudes.length * 0.9));
  return Math.max(magnitudes[p90Index]!, 1e-6);
}

/**
 * Bounded numerical fallback for non-affine singularities (e.g. `1/(t^2 - 1)`
 * or `tan(t^2)`). Only runs when the AST contains division, tangent, or a
 * negative/variable exponent, and uses bounded midpoint bisection to distinguish
 * blowing-up poles from continuous zero crossings.
 */
function detectFallbackSingularities(
  expression: ParsedExpression,
  basePoints: readonly EquationPlotPoint[],
  existing: readonly EquationSingularity[],
  duration: number,
): { singularities: EquationSingularity[]; limitReached: boolean } {
  if (!hasPotentialSingularityNode(expression.root) || existing.length >= MAX_DETECTED_SINGULARITIES) {
    return { singularities: [], limitReached: false };
  }

  const medianJump = computeMedianAdjacentJump(basePoints);
  const jumpThreshold = Math.max(medianJump * 12, 8);
  const matchTolerance = duration / Math.max(1, basePoints.length - 1);
  const detected: EquationSingularity[] = [];
  let probesUsed = 0;
  let limitReached = false;

  const isAlreadyCovered = (leftTime: number, rightTime: number): boolean => {
    for (let i = 0; i < existing.length; i++) {
      const t = existing[i]!.time;
      if (t >= leftTime - matchTolerance * 1e-6 && t <= rightTime + matchTolerance * 1e-6) {
        return true;
      }
    }
    return false;
  };

  for (let i = 0; i < basePoints.length - 1; i++) {
    if (existing.length + detected.length >= MAX_DETECTED_SINGULARITIES) {
      limitReached = true;
      break;
    }
    if (probesUsed >= MAX_FALLBACK_BISECTION_PROBES) {
      break;
    }

    const leftPt = basePoints[i]!;
    const rightPt = basePoints[i + 1]!;
    if (leftPt.value === null || rightPt.value === null) {
      continue;
    }
    // Check opposite-sign jump only — steep monotonic curves (like exp) never flip sign.
    if (leftPt.value * rightPt.value >= 0) {
      continue;
    }
    const jump = Math.abs(rightPt.value - leftPt.value);
    if (jump < jumpThreshold) {
      continue;
    }
    if (isAlreadyCovered(leftPt.time, rightPt.time)) {
      continue;
    }

    // Bounded bisection: poles grow (or error) as the bracket shrinks; continuous zero crossings shrink toward 0.
    let loT = leftPt.time;
    let loV = leftPt.value;
    let hiT = rightPt.time;
    let hiV = rightPt.value;
    let confirmedPoleTime: number | null = null;
    const initialMaxMag = Math.max(Math.abs(loV), Math.abs(hiV));
    let peakMag = initialMaxMag;

    for (let step = 0; step < MAX_BISECTION_STEPS && probesUsed < MAX_FALLBACK_BISECTION_PROBES; step++) {
      const midT = 0.5 * (loT + hiT);
      if (midT <= loT || midT >= hiT) {
        confirmedPoleTime = midT;
        break;
      }
      const res = evaluateExpression(expression, midT);
      probesUsed++;

      if (!res.ok || !Number.isFinite(res.value)) {
        confirmedPoleTime = midT;
        break;
      }

      const midV = res.value;
      const midMag = Math.abs(midV);
      if (midMag > peakMag) {
        peakMag = midMag;
      }

      // Narrow the opposite-sign bracket.
      if (loV * midV < 0) {
        hiT = midT;
        hiV = midV;
      } else if (midV * hiV < 0) {
        loT = midT;
        loV = midV;
      } else {
        // Landed on an exact zero of a continuous function.
        break;
      }

      if (midMag < Math.min(Math.abs(loV), Math.abs(hiV)) * 0.5 && step >= 1 && peakMag <= initialMaxMag * 1.1) {
        // Values are shrinking toward zero — continuous crossing, not a pole.
        break;
      }

      if (step >= 3 && peakMag >= initialMaxMag * 4) {
        confirmedPoleTime = 0.5 * (loT + hiT);
        break;
      }
    }

    if (confirmedPoleTime !== null) {
      detected.push({ time: normalizeZero(confirmedPoleTime), kind: 'numerical-pole' });
    }
  }

  return { singularities: detected, limitReached };
}

/**
 * Generates evenly spaced plotting samples directly from a parsed AST expression
 * and inserts display-layer `null` gaps at detected poles and vertical asymptotes.
 *
 * Domain errors, division by zero, and non-finite intermediate/final results are
 * stored as `value: null` so Chart.js draws gaps without crashing or clamping.
 * Mathematical evaluation via `evaluateEquationAtTime()` is never modified.
 */
export function generateEquationPlotData(
  expression: ParsedExpression,
  timeRange: TimeRange = DEFAULT_EQUATION_TIME_RANGE,
  pointCount: number = DEFAULT_EQUATION_POINT_COUNT,
): EquationPlotData {
  if (!Number.isFinite(timeRange.startTime) || !Number.isFinite(timeRange.endTime)) {
    throw new RangeError(
      `Time range bounds must be finite numbers. Received: [${timeRange.startTime}, ${timeRange.endTime}].`,
    );
  }
  if (timeRange.startTime > timeRange.endTime) {
    throw new RangeError(
      `Start time (${timeRange.startTime}) must not exceed end time (${timeRange.endTime}).`,
    );
  }

  const duration = timeRange.endTime - timeRange.startTime;
  if (!Number.isFinite(duration)) {
    throw new RangeError(
      `Time interval duration overflowed for [${timeRange.startTime}, ${timeRange.endTime}].`,
    );
  }

  if (!Number.isFinite(pointCount) || !Number.isInteger(pointCount)) {
    throw new RangeError(`Point count must be an integer. Received: ${pointCount}`);
  }
  if (pointCount < MIN_PLOT_POINTS) {
    throw new RangeError(
      `Point count must be at least ${MIN_PLOT_POINTS}. Received: ${pointCount}`,
    );
  }

  const resolutionLimited = pointCount > MAX_EQUATION_PLOT_POINTS;
  const effectivePointCount = resolutionLimited ? MAX_EQUATION_PLOT_POINTS : pointCount;
  const intervals = effectivePointCount - 1;
  const basePoints: EquationPlotPoint[] = new Array<EquationPlotPoint>(effectivePointCount);

  for (let index = 0; index < effectivePointCount; index++) {
    let time: number;
    if (duration === 0 || index === 0) {
      time = timeRange.startTime;
    } else if (index === intervals) {
      time = timeRange.endTime;
    } else {
      time = timeRange.startTime + (index / intervals) * duration;
    }

    const evalResult = evaluateExpression(expression, time);
    if (evalResult.ok && Number.isFinite(evalResult.value)) {
      basePoints[index] = { time, value: evalResult.value };
    } else {
      basePoints[index] = { time, value: null };
    }
  }

  // Degenerate zero-duration interval: skip singularity insertion.
  if (duration === 0) {
    let validPointCount = 0;
    let invalidPointCount = 0;
    for (const pt of basePoints) {
      if (pt.value !== null) validPointCount++;
      else invalidPointCount++;
    }
    return {
      points: basePoints,
      timeRange: { startTime: timeRange.startTime, endTime: timeRange.endTime },
      validPointCount,
      invalidPointCount,
      totalPointCount: basePoints.length,
      requestedPointCount: pointCount,
      resolutionLimited,
      hasSingularities: false,
      singularityCount: 0,
      singularities: [],
      singularityLimitReached: false,
    };
  }

  // Step 1: AST-aware analytical singularity detection (division poles, negative powers, tan asymptotes).
  const analytical = collectAnalyticalSingularities(
    expression.root,
    timeRange.startTime,
    timeRange.endTime,
    duration,
  );

  // Step 2: Bounded numerical fallback for non-affine poles/asymptotes.
  const fallback = detectFallbackSingularities(
    expression,
    basePoints,
    analytical.singularities,
    duration,
  );

  const singularities = deduplicateSingularities(
    [...analytical.singularities, ...fallback.singularities],
    duration,
  );
  const singularityLimitReached = analytical.limitReached || fallback.limitReached;

  if (singularities.length === 0) {
    let validPointCount = 0;
    let invalidPointCount = 0;
    for (const pt of basePoints) {
      if (pt.value !== null) validPointCount++;
      else invalidPointCount++;
    }
    return {
      points: basePoints,
      timeRange: { startTime: timeRange.startTime, endTime: timeRange.endTime },
      validPointCount,
      invalidPointCount,
      totalPointCount: basePoints.length,
      requestedPointCount: pointCount,
      resolutionLimited,
      hasSingularities: false,
      singularityCount: 0,
      singularities: [],
      singularityLimitReached,
    };
  }

  // Step 3: Suppress immediately adjacent extreme outlier samples next to detected poles
  // (display-layer only) so a single off-grid value does not crush the visible Y-axis.
  const gridStep = duration / intervals;
  const robustScale = computeRobustMagnitudeScale(basePoints);
  const extremeThreshold = Math.max(robustScale * 8, 25);
  const adjacentWindow = gridStep * 1.05;

  const displayBasePoints = basePoints.map((pt) => {
    if (pt.value === null) {
      return pt;
    }
    if (Math.abs(pt.value) > extremeThreshold) {
      for (let i = 0; i < singularities.length; i++) {
        if (Math.abs(pt.time - singularities[i]!.time) <= adjacentWindow) {
          return { time: pt.time, value: null };
        }
      }
    }
    return pt;
  });

  // Step 4: Merge base points and exact singularity null points in strictly ascending time order.
  const mergeTolerance = Math.max(gridStep * 1e-6, duration * 1e-9, 1e-12);
  const mergedPoints: EquationPlotPoint[] = [];
  let pIdx = 0;
  let sIdx = 0;

  while (pIdx < displayBasePoints.length && sIdx < singularities.length) {
    const pt = displayBasePoints[pIdx]!;
    const sing = singularities[sIdx]!;
    const diff = pt.time - sing.time;

    if (Math.abs(diff) <= mergeTolerance) {
      mergedPoints.push({ time: pt.time, value: null });
      pIdx++;
      sIdx++;
    } else if (diff < 0) {
      mergedPoints.push(pt);
      pIdx++;
    } else {
      mergedPoints.push({ time: sing.time, value: null });
      sIdx++;
    }
  }

  while (pIdx < displayBasePoints.length) {
    mergedPoints.push(displayBasePoints[pIdx]!);
    pIdx++;
  }

  while (sIdx < singularities.length) {
    mergedPoints.push({ time: singularities[sIdx]!.time, value: null });
    sIdx++;
  }

  let validPointCount = 0;
  let invalidPointCount = 0;
  for (let i = 0; i < mergedPoints.length; i++) {
    if (mergedPoints[i]!.value !== null) {
      validPointCount++;
    } else {
      invalidPointCount++;
    }
  }

  return {
    points: mergedPoints,
    timeRange: {
      startTime: timeRange.startTime,
      endTime: timeRange.endTime,
    },
    validPointCount,
    invalidPointCount,
    totalPointCount: mergedPoints.length,
    requestedPointCount: pointCount,
    resolutionLimited,
    hasSingularities: true,
    singularityCount: singularities.length,
    singularities,
    singularityLimitReached,
  };
}
