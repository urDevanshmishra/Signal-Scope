import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createAliasToneParameters } from './aliasing.ts';
import { generateDiscreteTimeSamples, type DiscreteTimeSample } from './discreteTime.ts';
import {
  DEFAULT_RECONSTRUCTION_RADIUS,
  MAX_RECONSTRUCTION_POINTS,
  MAX_RECONSTRUCTION_RADIUS,
  MIN_RECONSTRUCTION_RADIUS,
  generateReconstructedSignalPoints,
  reconstructValueAtTime,
} from './reconstruction.ts';
import { calculateSignalValue, type SignalParameters } from './waveforms.ts';

describe('reconstructValueAtTime and generateReconstructedSignalPoints', () => {
  it('reproduces original sample values at exact sample instants', () => {
    const fs = 10;
    const params: SignalParameters = {
      waveformType: 'sine',
      amplitude: 2,
      frequency: 1.5,
      phaseDegrees: 25,
      dcOffset: 0.5,
    };
    const discrete = generateDiscreteTimeSamples({ family: 'periodic', parameters: params }, fs, {
      startTime: -5,
      endTime: 5,
    });

    for (let n = -20; n <= 20; n++) {
      const t = n / fs;
      const expected = calculateSignalValue(t, params);
      const reconstructed = reconstructValueAtTime(t, discrete.samples, discrete.samplingInterval);
      assert.ok(Math.abs(reconstructed - expected) < 1e-10);
    }
  });

  it('reconstructs constant sample sequences closely in the interior', () => {
    const fs = 10;
    const constantParams: SignalParameters = {
      waveformType: 'sine',
      amplitude: 0,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 3.5,
    };
    const discrete = generateDiscreteTimeSamples(
      { family: 'periodic', parameters: constantParams },
      fs,
      { startTime: -6, endTime: 6 },
    );

    const result = generateReconstructedSignalPoints({
      samples: discrete.samples,
      samplingInterval: discrete.samplingInterval,
      timeRange: { startTime: -1, endTime: 1 },
      pointCount: 81,
    });

    assert.equal(result.isApproximation, true);
    assert.equal(result.hasEdgeTruncation, false);
    for (const pt of result.points) {
      assert.ok(Math.abs(pt.value - 3.5) < 0.03);
    }
  });

  it('reconstructs an adequately sampled sine closely in the interior', () => {
    const fs = 20;
    const params: SignalParameters = {
      waveformType: 'sine',
      amplitude: 1.5,
      frequency: 2,
      phaseDegrees: 30,
      dcOffset: -0.25,
    };
    const discrete = generateDiscreteTimeSamples({ family: 'periodic', parameters: params }, fs, {
      startTime: -4,
      endTime: 4,
    });

    const result = generateReconstructedSignalPoints({
      samples: discrete.samples,
      samplingInterval: discrete.samplingInterval,
      timeRange: { startTime: -1, endTime: 1 },
      pointCount: 201,
    });

    assert.equal(result.hasEdgeTruncation, false);
    for (const pt of result.points) {
      const exact = calculateSignalValue(pt.time, params);
      assert.ok(
        Math.abs(pt.value - exact) < 0.02,
        `Interior error too large at t=${pt.time}: ${pt.value} vs ${exact}`,
      );
    }
  });

  it('reconstructs the sampled alias rather than the original high-frequency tone when undersampled', () => {
    const fs = 10;
    const original: SignalParameters = {
      waveformType: 'sine',
      amplitude: 1,
      frequency: 6,
      phaseDegrees: 20,
      dcOffset: 0,
    };
    const alias = createAliasToneParameters(original, fs);
    assert.ok(alias !== null);

    const discrete = generateDiscreteTimeSamples(
      { family: 'periodic', parameters: original },
      fs,
      { startTime: -6, endTime: 6 },
    );

    const result = generateReconstructedSignalPoints({
      samples: discrete.samples,
      samplingInterval: discrete.samplingInterval,
      timeRange: { startTime: -0.5, endTime: 0.5 },
      pointCount: 101,
    });

    let maxErrorToAlias = 0;
    let maxErrorToOriginal = 0;
    for (const pt of result.points) {
      maxErrorToAlias = Math.max(
        maxErrorToAlias,
        Math.abs(pt.value - calculateSignalValue(pt.time, alias)),
      );
      maxErrorToOriginal = Math.max(
        maxErrorToOriginal,
        Math.abs(pt.value - calculateSignalValue(pt.time, original)),
      );
    }

    assert.ok(maxErrorToAlias < 0.02, `Expected close match to 4 Hz alias, got ${maxErrorToAlias}`);
    assert.ok(
      maxErrorToOriginal > 0.5,
      `Expected reconstruction to diverge from 6 Hz original, got ${maxErrorToOriginal}`,
    );
  });

  it('flags finite-window edge truncation and handles empty sample arrays safely', () => {
    const discrete = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: { waveformType: 'sine', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      },
      10,
      { startTime: 0, endTime: 2 },
    );

    const edgeResult = generateReconstructedSignalPoints({
      samples: discrete.samples,
      samplingInterval: discrete.samplingInterval,
      timeRange: { startTime: 0, endTime: 2 },
      pointCount: 51,
      radius: DEFAULT_RECONSTRUCTION_RADIUS,
    });
    assert.equal(edgeResult.hasEdgeTruncation, true);
    assert.equal(edgeResult.points.length, 51);
    assert.ok(edgeResult.points.every((pt) => Number.isFinite(pt.value)));

    const emptyResult = generateReconstructedSignalPoints({
      samples: [],
      samplingInterval: 0.1,
      timeRange: { startTime: 0, endTime: 1 },
      pointCount: 10,
    });
    assert.deepEqual(emptyResult.points, []);
    assert.equal(emptyResult.sourceSampleCount, 0);
    assert.equal(emptyResult.hasEdgeTruncation, true);

    assert.throws(() => reconstructValueAtTime(0, [], 0.1), RangeError);
  });

  it('rejects non-finite, duplicate, unordered, non-uniform samples and invalid limits', () => {
    const unordered: DiscreteTimeSample[] = [
      { index: 1, time: 0.1, value: 1 },
      { index: 0, time: 0, value: 0 },
    ];
    assert.throws(() => reconstructValueAtTime(0.05, unordered, 0.1), RangeError);

    const duplicate: DiscreteTimeSample[] = [
      { index: 0, time: 0, value: 0 },
      { index: 1, time: 0, value: 1 },
    ];
    assert.throws(() => reconstructValueAtTime(0, duplicate, 0.1), RangeError);

    const nonUniform: DiscreteTimeSample[] = [
      { index: 0, time: 0, value: 0 },
      { index: 1, time: 0.15, value: 1 },
    ];
    assert.throws(() => reconstructValueAtTime(0.05, nonUniform, 0.1), RangeError);

    const valid: DiscreteTimeSample[] = [
      { index: 0, time: 0, value: 0 },
      { index: 1, time: 0.1, value: 1 },
    ];
    assert.throws(() => reconstructValueAtTime(Number.NaN, valid, 0.1), RangeError);
    assert.throws(() => reconstructValueAtTime(0, valid, 0), RangeError);
    assert.throws(
      () => reconstructValueAtTime(0, valid, 0.1, MIN_RECONSTRUCTION_RADIUS - 1),
      RangeError,
    );
    assert.throws(
      () => reconstructValueAtTime(0, valid, 0.1, MAX_RECONSTRUCTION_RADIUS + 1),
      RangeError,
    );
    assert.throws(
      () =>
        generateReconstructedSignalPoints({
          samples: valid,
          samplingInterval: 0.1,
          timeRange: { startTime: 0, endTime: 1 },
          pointCount: MAX_RECONSTRUCTION_POINTS + 1,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        generateReconstructedSignalPoints({
          samples: valid,
          samplingInterval: 0.1,
          timeRange: { startTime: 1, endTime: 0 },
          pointCount: 10,
        }),
      RangeError,
    );
  });
});
