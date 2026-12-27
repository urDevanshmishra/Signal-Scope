import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NON_PERIODIC_POINTS_PER_PIXEL,
  POINTS_PER_EXPONENTIAL_EFOLD,
  POINTS_PER_SINC_LOBE,
  generateNonPeriodicPlotData,
  generateUnitImpulsePlotData,
  getRecommendedNonPeriodicPointCount,
} from './nonPeriodicPlotData.ts';
import { MAX_PLOT_POINTS } from './waveforms.ts';

describe('Non-periodic adaptive plotting resolution', () => {
  it('uses pixel density for unit-step and ramp without inflating around a single event', () => {
    const stepRes = getRecommendedNonPeriodicPointCount(
      { signalType: 'unit-step', amplitude: 1, timeShift: 0.5, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      300,
    );
    assert.equal(stepRes.samplePointCount, Math.ceil(300 * NON_PERIODIC_POINTS_PER_PIXEL) + 1);
    assert.equal(stepRes.criticalPointCount, 2);
    assert.equal(stepRes.totalPointCount, stepRes.samplePointCount + 2);
    assert.equal(stepRes.resolutionLimited, false);

    const rampRes = getRecommendedNonPeriodicPointCount(
      { signalType: 'ramp', slope: 1, timeShift: 0.5, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      300,
    );
    assert.equal(rampRes.samplePointCount, Math.ceil(300 * NON_PERIODIC_POINTS_PER_PIXEL) + 1);
    assert.equal(rampRes.criticalPointCount, 1);
    assert.equal(rampRes.totalPointCount, rampRes.samplePointCount + 1);
  });

  it('scales sample resolution with exponential e-folds and sinc lobes', () => {
    // 20 e-folds * 16 pts/e-fold + 1 = 321 (> 100 px * 2 + 1 = 201)
    const expRes = getRecommendedNonPeriodicPointCount(
      { signalType: 'exponential', amplitude: 1, ratePerSecond: -10, referenceTime: 0, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      100,
    );
    assert.equal(expRes.samplePointCount, Math.ceil(20 * POINTS_PER_EXPONENTIAL_EFOLD) + 1);
    assert.equal(expRes.criticalPointCount, 0);
    assert.equal(expRes.resolutionLimited, false);

    // 10 lobes * 24 pts/lobe + 1 = 241 (> 100 px * 2 + 1 = 201)
    const sincRes = getRecommendedNonPeriodicPointCount(
      { signalType: 'sinc', amplitude: 1, scaleHz: 5, centerTime: 1, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      100,
    );
    assert.equal(sincRes.samplePointCount, Math.ceil(10 * POINTS_PER_SINC_LOBE) + 1);
    assert.equal(sincRes.criticalPointCount, 1);
    assert.equal(sincRes.totalPointCount, sincRes.samplePointCount + 1);
    assert.equal(sincRes.resolutionLimited, false);
  });

  it('caps total prepared points at MAX_PLOT_POINTS while reserving space for critical points', () => {
    const sincCapped = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 1, scaleHz: 5000, centerTime: 1, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      600,
    );
    assert.equal(sincCapped.resolution.resolutionLimited, true);
    assert.equal(sincCapped.resolution.criticalPointCount, 1);
    assert.equal(sincCapped.resolution.samplePointCount, MAX_PLOT_POINTS - 1);
    assert.equal(sincCapped.resolution.totalPointCount, MAX_PLOT_POINTS);
    assert.equal(sincCapped.points.length, MAX_PLOT_POINTS - 1);
    assert.equal(sincCapped.criticalPoints.length, 1);
    assert.equal(sincCapped.criticalPoints[0]?.kind, 'center');

    const stepCapped = getRecommendedNonPeriodicPointCount(
      { signalType: 'unit-step', amplitude: 1, timeShift: 1, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      MAX_PLOT_POINTS,
    );
    assert.equal(stepCapped.resolutionLimited, true);
    assert.equal(stepCapped.criticalPointCount, 2);
    assert.equal(stepCapped.samplePointCount, MAX_PLOT_POINTS - 2);
    assert.equal(stepCapped.totalPointCount, MAX_PLOT_POINTS);
  });
});

describe('Non-periodic critical-point metadata and plot generation', () => {
  it('attaches ordered discontinuity-left and discontinuity-right points for unit step', () => {
    const interior = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 3, timeShift: 0.5, dcOffset: 1 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(interior.criticalPoints, [
      { time: 0.5, value: 1, kind: 'discontinuity-left' },
      { time: 0.5, value: 4, kind: 'discontinuity-right' },
    ]);
    assert.equal(interior.points[0]?.time, 0);
    assert.equal(interior.points[interior.points.length - 1]?.time, 2);

    // At startTime, the first sample already has A + D -> no extra critical points
    const atStart = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 3, timeShift: 0, dcOffset: 1 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(atStart.criticalPoints, []);
    assert.equal(atStart.points[0]?.value, 4);

    // At endTime, both left and right values are preserved in metadata
    const atEnd = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 3, timeShift: 2, dcOffset: 1 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(atEnd.criticalPoints, [
      { time: 2, value: 1, kind: 'discontinuity-left' },
      { time: 2, value: 4, kind: 'discontinuity-right' },
    ]);
  });

  it('attaches corner for ramp, center for sinc, and no landmarks for exponential', () => {
    const ramp = generateNonPeriodicPlotData(
      { signalType: 'ramp', slope: 2, timeShift: 0.75, dcOffset: -1 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(ramp.criticalPoints, [{ time: 0.75, value: -1, kind: 'corner' }]);

    const sinc = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 2, scaleHz: 3, centerTime: 0.333, dcOffset: 0.5 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(sinc.criticalPoints, [{ time: 0.333, value: 2.5, kind: 'center' }]);

    const exp = generateNonPeriodicPlotData(
      { signalType: 'exponential', amplitude: 2, ratePerSecond: -1, referenceTime: 0.5, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(exp.criticalPoints, []);

    // Outside interval yields no critical points
    const outsideRamp = generateNonPeriodicPlotData(
      { signalType: 'ramp', slope: 1, timeShift: 5, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(outsideRamp.criticalPoints, []);

    // Degenerate constant signals omit artificial critical points
    const flatStep = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 0, timeShift: 1, dcOffset: 2 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(flatStep.criticalPoints, []);

    const flatRamp = generateNonPeriodicPlotData(
      { signalType: 'ramp', slope: 0, timeShift: 1, dcOffset: -1 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(flatRamp.criticalPoints, []);

    const flatSincZeroScale = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 2, scaleHz: 0, centerTime: 1, dcOffset: 0.5 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(flatSincZeroScale.criticalPoints, []);

    const flatSincZeroAmp = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 0, scaleHz: 3, centerTime: 1, dcOffset: 0.5 },
      { startTime: 0, endTime: 2 },
      200,
    );
    assert.deepEqual(flatSincZeroAmp.criticalPoints, []);
  });
});

describe('Unit impulse separate plot representation', () => {
  it('returns exact time and area when inside the closed interval (unit, scaled, negative, zero)', () => {
    const unit = generateUnitImpulsePlotData(
      { signalType: 'unit-impulse', area: 1, location: 0.5 },
      { startTime: 0, endTime: 2 },
    );
    assert.deepEqual(unit, {
      signalType: 'unit-impulse',
      timeRange: { startTime: 0, endTime: 2 },
      impulse: { time: 0.5, area: 1 },
    });
    assert.equal('points' in unit, false);

    // Boundary inclusion (closed interval)
    const atStart = generateUnitImpulsePlotData(
      { signalType: 'unit-impulse', area: -2.5, location: 0 },
      { startTime: 0, endTime: 2 },
    );
    assert.deepEqual(atStart.impulse, { time: 0, area: -2.5 });

    const atEndZeroArea = generateUnitImpulsePlotData(
      { signalType: 'unit-impulse', area: 0, location: 2 },
      { startTime: 0, endTime: 2 },
    );
    assert.deepEqual(atEndZeroArea.impulse, { time: 2, area: 0 });
  });

  it('returns impulse: null when outside the interval and rejects invalid parameters', () => {
    const outside = generateUnitImpulsePlotData(
      { signalType: 'unit-impulse', area: 3, location: 2.5 },
      { startTime: 0, endTime: 2 },
    );
    assert.equal(outside.impulse, null);

    assert.throws(
      () =>
        generateUnitImpulsePlotData(
          { signalType: 'unit-impulse', area: Number.POSITIVE_INFINITY, location: 0 },
          { startTime: -1, endTime: 1 },
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateUnitImpulsePlotData(
          { signalType: 'unit-impulse', area: 1, location: Number.NaN },
          { startTime: -1, endTime: 1 },
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateUnitImpulsePlotData(
          { signalType: 'unit-impulse', area: 1, location: 0 },
          { startTime: 2, endTime: 1 },
        ),
      RangeError,
    );
  });
});
