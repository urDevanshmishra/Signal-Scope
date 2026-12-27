import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  POINTS_PER_CYCLE,
  POINTS_PER_PIXEL,
  generateSinePlotData,
  getRecommendedSinePointCount,
  type TimeRange,
} from './plotData.ts';
import {
  MAX_PLOT_POINTS,
  MIN_PLOT_POINTS,
  calculateSineValue,
  type SineParameters,
} from './waveforms.ts';

const TOLERANCE = 1e-10;

function assertCloseTo(actual: number, expected: number, tolerance = TOLERANCE): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

const baseParams: SineParameters = {
  amplitude: 2,
  frequency: 1,
  phaseDegrees: 0,
  dcOffset: 0,
};

describe('getRecommendedSinePointCount', () => {
  it('uses pixel density for ordinary mobile graph widths with low cycle counts', () => {
    const timeRange: TimeRange = { startTime: 0, endTime: 1 };
    const plotWidthPx = 320;
    const result = getRecommendedSinePointCount(baseParams, timeRange, plotWidthPx);

    assert.deepEqual(result, {
      pointCount: Math.ceil(plotWidthPx * POINTS_PER_PIXEL) + 1,
      resolutionLimited: false,
    });
  });

  it('uses pixel density for ordinary desktop graph widths with low cycle counts', () => {
    const timeRange: TimeRange = { startTime: 0, endTime: 2 };
    const plotWidthPx = 1200;
    const result = getRecommendedSinePointCount(baseParams, timeRange, plotWidthPx);

    assert.deepEqual(result, {
      pointCount: Math.ceil(plotWidthPx * POINTS_PER_PIXEL) + 1,
      resolutionLimited: false,
    });
  });

  it('switches to cycle-based density when higher frequency needs more points', () => {
    const params: SineParameters = { ...baseParams, frequency: 100 };
    const timeRange: TimeRange = { startTime: 0, endTime: 1 };
    const plotWidthPx = 600;
    const result = getRecommendedSinePointCount(params, timeRange, plotWidthPx);

    assert.deepEqual(result, {
      pointCount: Math.ceil(100 * POINTS_PER_CYCLE) + 1,
      resolutionLimited: false,
    });
  });

  it('scales appropriately across different time durations', () => {
    const params: SineParameters = { ...baseParams, frequency: 50 };
    const shortRange: TimeRange = { startTime: 0, endTime: 0.2 }; // 10 cycles -> 321 pts
    const longRange: TimeRange = { startTime: 0, endTime: 2 }; // 100 cycles -> 3201 pts

    const shortResult = getRecommendedSinePointCount(params, shortRange, 400); // pixel req = 801
    const longResult = getRecommendedSinePointCount(params, longRange, 400); // cycle req = 3201

    assert.deepEqual(shortResult, { pointCount: 801, resolutionLimited: false });
    assert.deepEqual(longResult, { pointCount: 3201, resolutionLimited: false });
  });

  it('handles zero frequency using pixel-based resolution', () => {
    const params: SineParameters = { ...baseParams, frequency: 0, dcOffset: 3 };
    const timeRange: TimeRange = { startTime: 0, endTime: 10 };
    const result = getRecommendedSinePointCount(params, timeRange, 500);

    assert.deepEqual(result, {
      pointCount: Math.ceil(500 * POINTS_PER_PIXEL) + 1,
      resolutionLimited: false,
    });
  });

  it('returns MIN_PLOT_POINTS for zero-duration intervals', () => {
    const timeRange: TimeRange = { startTime: 1.5, endTime: 1.5 };
    const result = getRecommendedSinePointCount(baseParams, timeRange, 800);

    assert.deepEqual(result, {
      pointCount: MIN_PLOT_POINTS,
      resolutionLimited: false,
    });
  });

  it('returns MAX_PLOT_POINTS with resolutionLimited=false when hitting the exact limit', () => {
    const exactWidth = (MAX_PLOT_POINTS - 1) / POINTS_PER_PIXEL;
    const widthResult = getRecommendedSinePointCount(
      { ...baseParams, frequency: 0 },
      { startTime: 0, endTime: 1 },
      exactWidth,
    );
    assert.deepEqual(widthResult, {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: false,
    });

    const exactCycles = (MAX_PLOT_POINTS - 1) / POINTS_PER_CYCLE;
    const cycleResult = getRecommendedSinePointCount(
      { ...baseParams, frequency: exactCycles },
      { startTime: 0, endTime: 1 },
      400,
    );
    assert.deepEqual(cycleResult, {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: false,
    });
  });

  it('caps at MAX_PLOT_POINTS and sets resolutionLimited=true when exceeding the limit', () => {
    const highFreqResult = getRecommendedSinePointCount(
      { ...baseParams, frequency: 5_000 },
      { startTime: 0, endTime: 1 },
      800,
    );
    assert.deepEqual(highFreqResult, {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: true,
    });

    // Huge finite frequency and width that would overflow naive multiplication
    const extremeResult = getRecommendedSinePointCount(
      { ...baseParams, frequency: 1e307 },
      { startTime: 0, endTime: 1 },
      Number.MAX_VALUE,
    );
    assert.deepEqual(extremeResult, {
      pointCount: MAX_PLOT_POINTS,
      resolutionLimited: true,
    });
  });

  it('rejects negative frequency, invalid plot width, non-finite values, and overflows', () => {
    const validRange: TimeRange = { startTime: 0, endTime: 1 };

    // Negative frequency
    assert.throws(
      () => getRecommendedSinePointCount({ ...baseParams, frequency: -1 }, validRange, 400),
      RangeError,
    );

    // Invalid plot widths
    assert.throws(() => getRecommendedSinePointCount(baseParams, validRange, 0), RangeError);
    assert.throws(() => getRecommendedSinePointCount(baseParams, validRange, -300), RangeError);
    assert.throws(
      () => getRecommendedSinePointCount(baseParams, validRange, Number.NaN),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount(baseParams, validRange, Number.POSITIVE_INFINITY),
      RangeError,
    );

    // Non-finite parameters and time bounds
    assert.throws(
      () => getRecommendedSinePointCount({ ...baseParams, amplitude: Number.NaN }, validRange, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount({ ...baseParams, frequency: Number.POSITIVE_INFINITY }, validRange, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount({ ...baseParams, phaseDegrees: Number.NaN }, validRange, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount({ ...baseParams, dcOffset: Number.NEGATIVE_INFINITY }, validRange, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount(baseParams, { startTime: Number.NaN, endTime: 1 }, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount(baseParams, { startTime: 0, endTime: Number.POSITIVE_INFINITY }, 400),
      RangeError,
    );
    assert.throws(
      () => getRecommendedSinePointCount(baseParams, { startTime: 2, endTime: 1 }, 400),
      RangeError,
    );

    // Time-duration overflow
    assert.throws(
      () =>
        getRecommendedSinePointCount(
          baseParams,
          { startTime: -Number.MAX_VALUE, endTime: Number.MAX_VALUE },
          400,
        ),
      RangeError,
    );

    // Frequency-duration overflow
    assert.throws(
      () =>
        getRecommendedSinePointCount(
          { ...baseParams, frequency: 1e308 },
          { startTime: 0, endTime: 10 },
          400,
        ),
      RangeError,
    );
  });
});

describe('generateSinePlotData', () => {
  it('returns SignalPlotData with accurate points, exact timeRange, and resolution metadata', () => {
    const params: SineParameters = {
      amplitude: 3,
      frequency: 50,
      phaseDegrees: 90,
      dcOffset: 1,
    };
    const timeRange: TimeRange = { startTime: 0, endTime: 1 };
    const plotWidthPx = 400; // pixel req = 801; cycle req = 1601

    const plotData = generateSinePlotData(params, timeRange, plotWidthPx);

    assert.deepEqual(plotData.timeRange, timeRange);
    assert.notEqual(plotData.timeRange, timeRange, 'Should clone timeRange to avoid aliasing');
    assert.deepEqual(plotData.resolution, {
      pointCount: 1601,
      resolutionLimited: false,
    });
    assert.equal(plotData.points.length, 1601);
    assert.equal(plotData.points[0]?.time, timeRange.startTime);
    assert.equal(plotData.points[plotData.points.length - 1]?.time, timeRange.endTime);

    // Verify exact reuse of waveforms.ts mathematical engine
    for (const point of [
      plotData.points[0],
      plotData.points[400],
      plotData.points[800],
      plotData.points[1200],
      plotData.points[1600],
    ]) {
      assert.ok(point !== undefined);
      assertCloseTo(point.value, calculateSineValue(point.time, params));
    }

    // At t = 0 with phase = 90 deg, A = 3, D = 1 -> value = 4
    assertCloseTo(plotData.points[0]?.value ?? 0, 4);
  });

  it('caps resolution cleanly for high-frequency plots and marks resolutionLimited=true', () => {
    const params: SineParameters = { ...baseParams, frequency: 10_000 };
    const plotData = generateSinePlotData(params, { startTime: 0, endTime: 1 }, 600);

    assert.equal(plotData.resolution.pointCount, MAX_PLOT_POINTS);
    assert.equal(plotData.resolution.resolutionLimited, true);
    assert.equal(plotData.points.length, MAX_PLOT_POINTS);
    assert.equal(plotData.points[0]?.time, 0);
    assert.equal(plotData.points[MAX_PLOT_POINTS - 1]?.time, 1);
  });

  it('propagates validation errors from the resolution and waveform engine', () => {
    assert.throws(
      () =>
        generateSinePlotData(
          { ...baseParams, frequency: -2 },
          { startTime: 0, endTime: 1 },
          400,
        ),
      RangeError,
    );
    assert.throws(
      () => generateSinePlotData(baseParams, { startTime: 0, endTime: 1 }, 0),
      RangeError,
    );
    assert.throws(
      () =>
        generateSinePlotData(
          { ...baseParams, amplitude: Number.MAX_VALUE, phaseDegrees: 90, dcOffset: Number.MAX_VALUE },
          { startTime: 0, endTime: 1 },
          400,
        ),
      RangeError,
    );
  });
});
