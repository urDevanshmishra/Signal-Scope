import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_SAMPLING_FREQUENCY_HZ,
  MAX_DISCRETE_SAMPLES,
  MAX_SAMPLING_FREQUENCY_HZ,
  MIN_SAMPLING_FREQUENCY_HZ,
  SAMPLING_FREQUENCY_PRESETS,
  generateDiscreteTimeSamples,
  generateDiscreteUnitSampleData,
  getDiscreteIndexRange,
  type ContinuousSignalSource,
  type DiscreteIndexRange,
  type DiscreteUnitSampleParameters,
} from './discreteTime.ts';
import { calculateNonPeriodicSignalValue } from './nonPeriodicSignals.ts';
import { calculateSignalValue, type SignalParameters } from './waveforms.ts';

describe('discreteTime constants', () => {
  it('defines bounded defaults and presets safely within MAX_DISCRETE_SAMPLES', () => {
    assert.equal(MAX_DISCRETE_SAMPLES, 10_000);
    assert.equal(DEFAULT_SAMPLING_FREQUENCY_HZ, 10);
    assert.equal(MIN_SAMPLING_FREQUENCY_HZ, 0.1);
    assert.equal(MAX_SAMPLING_FREQUENCY_HZ, 200);
    assert.deepEqual(SAMPLING_FREQUENCY_PRESETS, [2, 4, 10, 20, 50]);

    const maxWindowRange = getDiscreteIndexRange(
      { startTime: -20, endTime: 20 },
      MAX_SAMPLING_FREQUENCY_HZ,
    );
    assert.equal(maxWindowRange.sampleCount, 8_001);
    assert.ok(maxWindowRange.sampleCount <= MAX_DISCRETE_SAMPLES);
  });
});

describe('getDiscreteIndexRange', () => {
  it('computes inclusive boundaries for aligned windows', () => {
    const range = getDiscreteIndexRange({ startTime: 0, endTime: 1 }, 10);
    assert.deepEqual(range, {
      startIndex: 0,
      endIndex: 10,
      sampleCount: 11,
    });
  });

  it('supports negative indices and zero-crossing windows', () => {
    const range = getDiscreteIndexRange({ startTime: -1, endTime: 1 }, 4);
    assert.deepEqual(range, {
      startIndex: -4,
      endIndex: 4,
      sampleCount: 9,
    });

    const negativeOnly = getDiscreteIndexRange({ startTime: -1.5, endTime: -0.5 }, 2);
    assert.deepEqual(negativeOnly, {
      startIndex: -3,
      endIndex: -1,
      sampleCount: 3,
    });
  });

  it('handles non-aligned windows and empty ranges cleanly', () => {
    const partial = getDiscreteIndexRange({ startTime: 0.15, endTime: 0.35 }, 10);
    assert.deepEqual(partial, {
      startIndex: 2,
      endIndex: 3,
      sampleCount: 2,
    });

    const empty = getDiscreteIndexRange({ startTime: 0.11, endTime: 0.19 }, 10);
    assert.deepEqual(empty, {
      startIndex: null,
      endIndex: null,
      sampleCount: 0,
    });
  });

  it('handles binary64 rounding at exact integer instants without admitting out-of-range points', () => {
    // In IEEE-754 binary64: 0.14 * 100 === 14.000000000000002 and 0.29 * 100 === 28.999999999999996
    const exact = getDiscreteIndexRange({ startTime: 0.14, endTime: 0.29 }, 100);
    assert.deepEqual(exact, {
      startIndex: 14,
      endIndex: 29,
      sampleCount: 16,
    });

    const strictlyInside = getDiscreteIndexRange(
      { startTime: 0.140001, endTime: 0.289999 },
      100,
    );
    assert.deepEqual(strictlyInside, {
      startIndex: 15,
      endIndex: 28,
      sampleCount: 14,
    });
  });

  it('handles single-instant windows and normalizes negative zero', () => {
    assert.deepEqual(getDiscreteIndexRange({ startTime: 0.2, endTime: 0.2 }, 10), {
      startIndex: 2,
      endIndex: 2,
      sampleCount: 1,
    });
    assert.deepEqual(getDiscreteIndexRange({ startTime: 0.25, endTime: 0.25 }, 10), {
      startIndex: null,
      endIndex: null,
      sampleCount: 0,
    });

    const zero = getDiscreteIndexRange({ startTime: -0, endTime: 0 }, 10);
    assert.equal(Object.is(zero.startIndex, -0), false);
    assert.equal(Object.is(zero.endIndex, -0), false);
    assert.deepEqual(zero, { startIndex: 0, endIndex: 0, sampleCount: 1 });
  });

  it('throws RangeError for invalid sampling frequencies and time ranges', () => {
    for (const badFs of [0, -1, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.throws(() => getDiscreteIndexRange({ startTime: 0, endTime: 1 }, badFs), RangeError);
    }

    assert.throws(() => getDiscreteIndexRange({ startTime: 2, endTime: 1 }, 10), RangeError);
    assert.throws(() => getDiscreteIndexRange({ startTime: Number.NaN, endTime: 1 }, 10), RangeError);
    assert.throws(
      () => getDiscreteIndexRange({ startTime: 0, endTime: Number.POSITIVE_INFINITY }, 10),
      RangeError,
    );
  });

  it('enforces safe integer bounds and MAX_DISCRETE_SAMPLES', () => {
    assert.throws(() => getDiscreteIndexRange({ startTime: 0, endTime: 1e16 }, 10), RangeError);
    assert.throws(() => getDiscreteIndexRange({ startTime: 0, endTime: 2000 }, 10), RangeError);

    const atCap = getDiscreteIndexRange({ startTime: 0, endTime: 999.9 }, 10);
    assert.equal(atCap.sampleCount, MAX_DISCRETE_SAMPLES);
  });
});

describe('generateDiscreteTimeSamples — periodic waveforms', () => {
  it('samples all five periodic signals using calculateSignalValue as the source of truth', () => {
    const waveforms: SignalParameters[] = [
      { waveformType: 'sine', amplitude: 2, frequency: 1.5, phaseDegrees: 30, dcOffset: 0.5 },
      { waveformType: 'cosine', amplitude: 1.5, frequency: 2, phaseDegrees: -45, dcOffset: -0.25 },
      { waveformType: 'square', amplitude: 3, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      { waveformType: 'triangular', amplitude: 2, frequency: 1, phaseDegrees: 90, dcOffset: 1 },
      { waveformType: 'sawtooth', amplitude: 2, frequency: 1, phaseDegrees: 0, dcOffset: 0.5 },
    ];

    for (const parameters of waveforms) {
      const source: ContinuousSignalSource = { family: 'periodic', parameters };
      const data = generateDiscreteTimeSamples(source, 8, { startTime: -0.5, endTime: 1 });

      assert.equal(data.samplingFrequency, 8);
      assert.equal(data.samplingInterval, 0.125);
      assert.equal(data.samples.length, 13);
      assert.equal(data.indexRange.startIndex, -4);
      assert.equal(data.indexRange.endIndex, 8);

      for (const sample of data.samples) {
        const expectedTime = sample.index / 8;
        assert.equal(sample.time, expectedTime === 0 ? 0 : expectedTime);
        assert.equal(sample.value, calculateSignalValue(sample.time, parameters));
      }
    }
  });

  it('preserves right-continuous values at exact square and sawtooth discontinuities', () => {
    const square = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'square',
          amplitude: 2,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 1,
        },
      },
      2,
      { startTime: 0, endTime: 1 },
    );

    assert.deepEqual(
      square.samples.map((s) => [s.index, s.time, s.value]),
      [
        [0, 0, 3],
        [1, 0.5, -1],
        [2, 1, 3],
      ],
    );

    const sawtooth = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sawtooth',
          amplitude: 2,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      4,
      { startTime: 0, endTime: 1 },
    );

    assert.deepEqual(
      sawtooth.samples.map((s) => [s.index, s.time, s.value]),
      [
        [0, 0, -2],
        [1, 0.25, -1],
        [2, 0.5, 0],
        [3, 0.75, 1],
        [4, 1, -2],
      ],
    );
  });

  it('returns an empty sequence cleanly when no sample index falls in the window', () => {
    const data = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      10,
      { startTime: 0.11, endTime: 0.19 },
    );

    assert.deepEqual(data.samples, []);
    assert.deepEqual(data.indexRange, {
      startIndex: null,
      endIndex: null,
      sampleCount: 0,
    });
    assert.equal(data.samplingFrequency, 10);
    assert.equal(data.samplingInterval, 0.1);
  });
});

describe('generateDiscreteTimeSamples — ordinary non-periodic signals', () => {
  it('samples unit-step with right-continuous transition at t = t0', () => {
    const parameters = {
      signalType: 'unit-step' as const,
      amplitude: 3,
      timeShift: 0.5,
      dcOffset: -1,
    };
    const data = generateDiscreteTimeSamples(
      { family: 'non-periodic', parameters },
      4,
      { startTime: -0.5, endTime: 1 },
    );

    const atShift = data.samples.find((s) => s.time === 0.5);
    const beforeShift = data.samples.find((s) => s.time === 0.25);
    assert.equal(beforeShift?.value, -1);
    assert.equal(atShift?.value, 2);
    for (const sample of data.samples) {
      assert.equal(sample.value, calculateNonPeriodicSignalValue(sample.time, parameters));
    }
  });

  it('samples ramp, two-sided exponential, and sinc (including zero-scale sinc)', () => {
    const ramp = {
      signalType: 'ramp' as const,
      slope: 2,
      timeShift: 0.25,
      dcOffset: 1,
    };
    const rampData = generateDiscreteTimeSamples(
      { family: 'non-periodic', parameters: ramp },
      4,
      { startTime: -0.5, endTime: 1 },
    );
    assert.equal(rampData.samples.find((s) => s.time === 0)?.value, 1);
    assert.equal(rampData.samples.find((s) => s.time === 0.25)?.value, 1);
    assert.equal(rampData.samples.find((s) => s.time === 0.75)?.value, 2);

    const exponential = {
      signalType: 'exponential' as const,
      amplitude: 1.5,
      ratePerSecond: -1,
      referenceTime: 0,
      dcOffset: 0.5,
    };
    const expData = generateDiscreteTimeSamples(
      { family: 'non-periodic', parameters: exponential },
      2,
      { startTime: -1, endTime: 1 },
    );
    assert.ok(expData.samples[0]!.value > expData.samples[expData.samples.length - 1]!.value);
    for (const sample of expData.samples) {
      assert.equal(sample.value, calculateNonPeriodicSignalValue(sample.time, exponential));
    }

    const sinc = {
      signalType: 'sinc' as const,
      amplitude: 2,
      scaleHz: 2,
      centerTime: 0.5,
      dcOffset: 0.25,
    };
    const sincData = generateDiscreteTimeSamples(
      { family: 'non-periodic', parameters: sinc },
      4,
      { startTime: -0.5, endTime: 1.5 },
    );
    assert.equal(sincData.samples.find((s) => s.time === 0.5)?.value, 2.25);
    assert.ok(Math.abs(sincData.samples.find((s) => s.time === 0)!.value - 0.25) < 1e-12);
    assert.ok(Math.abs(sincData.samples.find((s) => s.time === 1)!.value - 0.25) < 1e-12);

    const zeroScaleSinc = generateDiscreteTimeSamples(
      {
        family: 'non-periodic',
        parameters: { signalType: 'sinc', amplitude: 2, scaleHz: 0, centerTime: 0, dcOffset: 1 },
      },
      2,
      { startTime: -1, endTime: 1 },
    );
    assert.ok(zeroScaleSinc.samples.every((s) => s.value === 3));
  });

  it('rejects unsupported families and Dirac unit-impulse parameters at runtime', () => {
    const forcedImpulse = {
      family: 'non-periodic',
      parameters: { signalType: 'unit-impulse', area: 1, location: 0 },
    } as unknown as ContinuousSignalSource;
    assert.throws(() => generateDiscreteTimeSamples(forcedImpulse, 10, { startTime: -1, endTime: 1 }));

    const invalidFamily = {
      family: 'other',
      parameters: {},
    } as unknown as ContinuousSignalSource;
    assert.throws(
      () => generateDiscreteTimeSamples(invalidFamily, 10, { startTime: -1, endTime: 1 }),
      RangeError,
    );
  });
});

describe('generateDiscreteUnitSampleData', () => {
  const indexRange: DiscreteIndexRange = {
    startIndex: -3,
    endIndex: 3,
    sampleCount: 7,
  };

  it('supports positive, negative, and zero weights K with exact delta placement', () => {
    for (const weight of [2.5, -1.5, 0]) {
      const data = generateDiscreteUnitSampleData(
        { signalType: 'discrete-unit-sample', weight, sampleIndex: 1 },
        indexRange,
      );

      assert.equal(data.signalType, 'discrete-unit-sample');
      assert.equal(data.impulseInRange, true);
      assert.equal(data.samples.length, 7);

      for (const point of data.samples) {
        assert.equal(point.value, point.index === 1 ? weight : 0);
      }
    }
  });

  it('reports impulseInRange = false when n0 lies outside indexRange and handles empty ranges', () => {
    const outside = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: 3, sampleIndex: 10 },
      indexRange,
    );
    assert.equal(outside.impulseInRange, false);
    assert.ok(outside.samples.every((p) => p.value === 0));

    const empty = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: 3, sampleIndex: 0 },
      { startIndex: null, endIndex: null, sampleCount: 0 },
    );
    assert.equal(empty.impulseInRange, false);
    assert.deepEqual(empty.samples, []);
  });

  it('normalizes negative zero weight and sample index', () => {
    const data = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: -0, sampleIndex: -0 },
      { startIndex: -1, endIndex: 1, sampleCount: 3 },
    );
    assert.equal(Object.is(data.parameters.weight, -0), false);
    assert.equal(Object.is(data.parameters.sampleIndex, -0), false);
    assert.equal(data.impulseInRange, true);
  });

  it('rejects invalid signalType, non-finite weight, non-integer n0, and malformed indexRange', () => {
    const wrongType = {
      signalType: 'unit-impulse',
      weight: 1,
      sampleIndex: 0,
    } as unknown as DiscreteUnitSampleParameters;
    assert.throws(() => generateDiscreteUnitSampleData(wrongType, indexRange), RangeError);

    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: Number.NaN, sampleIndex: 0 },
          indexRange,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: 1.5 },
          indexRange,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: Number.MAX_SAFE_INTEGER + 1 },
          indexRange,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: 0 },
          { startIndex: 0, endIndex: 5, sampleCount: 4 },
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: 0 },
          { startIndex: 4, endIndex: 1, sampleCount: 0 },
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateDiscreteUnitSampleData(
          { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: 0 },
          { startIndex: 0, endIndex: MAX_DISCRETE_SAMPLES, sampleCount: MAX_DISCRETE_SAMPLES + 1 },
        ),
      RangeError,
    );
  });
});
