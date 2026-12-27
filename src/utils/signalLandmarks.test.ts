import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateNonPeriodicPlotData,
  generateUnitImpulsePlotData,
} from '../logic/nonPeriodicPlotData.ts';
import { getNonPeriodicLandmarks, getPeriodicLandmarks } from './signalLandmarks.ts';

describe('Non-periodic landmark summaries', () => {
  it('summarizes unit-step transition, left/right values, and out-of-window behaviour', () => {
    const params = { signalType: 'unit-step' as const, amplitude: 2, timeShift: 0.5, dcOffset: -1 };
    const plotData = generateNonPeriodicPlotData(params, { startTime: -2, endTime: 2 }, 600);
    const summary = getNonPeriodicLandmarks(params, plotData.timeRange, plotData);

    assert.equal(summary.items[0]?.value, 't₀ = 0.5 s');
    assert.equal(summary.items[1]?.value, 'D = -1');
    assert.equal(summary.items[2]?.value, 'A + D = 1');

    const outOfRange = getNonPeriodicLandmarks(params, { startTime: 1, endTime: 3 }, null);
    assert.ok(outOfRange.note.toLowerCase().includes('outside'));
  });

  it('summarizes ramp corner and sinc centre from criticalPoints metadata', () => {
    const rampParams = { signalType: 'ramp' as const, slope: -2, timeShift: 0.5, dcOffset: 1 };
    const rampPlot = generateNonPeriodicPlotData(rampParams, { startTime: -2, endTime: 2 }, 600);
    const rampSummary = getNonPeriodicLandmarks(rampParams, rampPlot.timeRange, rampPlot);
    assert.equal(rampSummary.items[0]?.value, 't₀ = 0.5 s');
    assert.equal(rampSummary.items[1]?.value, 'x(t₀) = 1');

    const sincParams = {
      signalType: 'sinc' as const,
      amplitude: 2,
      scaleHz: 2,
      centerTime: 0,
      dcOffset: 1,
    };
    const sincPlot = generateNonPeriodicPlotData(sincParams, { startTime: -2, endTime: 2 }, 600);
    const sincSummary = getNonPeriodicLandmarks(sincParams, sincPlot.timeRange, sincPlot);
    assert.equal(sincSummary.items[0]?.value, 't꜀ = 0 s');
    assert.equal(sincSummary.items[1]?.value, 'x(t꜀) = 3');
    assert.equal(sincSummary.items[2]?.value, '-0.5 s, 0.5 s');
  });

  it('explains smooth exponential without artificial critical points and impulse area/location safely', () => {
    const expParams = {
      signalType: 'exponential' as const,
      amplitude: 1,
      ratePerSecond: -1,
      referenceTime: 0,
      dcOffset: 0,
    };
    const expSummary = getNonPeriodicLandmarks(expParams, { startTime: -2, endTime: 2 });
    assert.ok(expSummary.note.toLowerCase().includes('no artificial critical-point'));

    const impulseParams = { signalType: 'unit-impulse' as const, area: -2, location: 0.5 };
    const visibleData = generateUnitImpulsePlotData(impulseParams, { startTime: -2, endTime: 2 });
    const visibleSummary = getNonPeriodicLandmarks(
      impulseParams,
      visibleData.timeRange,
      null,
      visibleData,
    );
    assert.equal(visibleSummary.items[0]?.value, 't₀ = 0.5 s');
    assert.equal(visibleSummary.items[1]?.value, 'K = -2');
    assert.ok(visibleSummary.note.toLowerCase().includes('not a finite peak amplitude'));

    const hiddenData = generateUnitImpulsePlotData(impulseParams, { startTime: 2, endTime: 5 });
    const hiddenSummary = getNonPeriodicLandmarks(
      impulseParams,
      hiddenData.timeRange,
      null,
      hiddenData,
    );
    assert.ok(hiddenSummary.note.toLowerCase().includes('outside'));
  });
});

describe('Periodic landmark summaries', () => {
  it('calculates transition, reset, corner, and extrema summaries accurately', () => {
    const sine = getPeriodicLandmarks(
      { waveformType: 'sine', amplitude: 2, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
    );
    assert.equal(sine.items[0]?.value, 'First at t = 0.25 s');
    assert.equal(sine.items[1]?.value, 'First at t = 0.75 s');
    assert.equal(sine.items[2]?.value, '5');

    const square = getPeriodicLandmarks(
      { waveformType: 'square', amplitude: 1, frequency: 2, phaseDegrees: 0, dcOffset: 0 },
      { startTime: 0, endTime: 1 },
    );
    assert.ok(square.note.includes('T/2 = 0.25 s'));
    assert.equal(square.items[1]?.value, '4');

    const sawtooth = getPeriodicLandmarks(
      { waveformType: 'sawtooth', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
    );
    assert.ok(sawtooth.note.includes('T = 1 s'));
    assert.equal(sawtooth.items[1]?.value, '2');

    const triangular = getPeriodicLandmarks(
      { waveformType: 'triangular', amplitude: 2, frequency: 1, phaseDegrees: 0, dcOffset: 1 },
      { startTime: 0, endTime: 2 },
    );
    assert.equal(triangular.items[0]?.value, '-1 to 3');
    assert.equal(triangular.items[1]?.value, '5');
  });

  it('handles zero-amplitude and zero-frequency constant waveforms safely', () => {
    const zeroFreqSquare = getPeriodicLandmarks(
      { waveformType: 'square', amplitude: 2, frequency: 0, phaseDegrees: 0, dcOffset: 1 },
      { startTime: 0, endTime: 2 },
    );
    assert.equal(zeroFreqSquare.items[0]?.value, 'Constant (3)');
    assert.equal(zeroFreqSquare.items[1]?.value, 'Not uniquely defined');
  });
});
