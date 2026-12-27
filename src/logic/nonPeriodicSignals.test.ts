import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  NON_PERIODIC_SIGNAL_TYPES,
  calculateNonPeriodicSignalValue,
  generateNonPeriodicSignalPoints,
  isNonPeriodicSignalType,
  type ContinuousNonPeriodicParameters,
  type ExponentialParameters,
  type RampParameters,
  type SincParameters,
  type UnitImpulseParameters,
  type UnitStepParameters,
} from './nonPeriodicSignals.ts';
import { MAX_PLOT_POINTS } from './waveforms.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-12): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

describe('Non-periodic signal type metadata', () => {
  it('lists all five non-periodic signal types and validates them at runtime', () => {
    assert.deepEqual(NON_PERIODIC_SIGNAL_TYPES, [
      'unit-step',
      'ramp',
      'exponential',
      'sinc',
      'unit-impulse',
    ]);
    for (const type of NON_PERIODIC_SIGNAL_TYPES) {
      assert.equal(isNonPeriodicSignalType(type), true);
    }
    assert.equal(isNonPeriodicSignalType('sine'), false);
    assert.equal(isNonPeriodicSignalType('gaussian'), false);
    assert.equal(isNonPeriodicSignalType(null), false);
  });

  it('rejects unit-impulse at runtime if passed improperly to scalar evaluation', () => {
    const impulse: UnitImpulseParameters = {
      signalType: 'unit-impulse',
      area: 1,
      location: 0,
    };
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(
          0,
          impulse as unknown as ContinuousNonPeriodicParameters,
        ),
      RangeError,
    );
    assert.throws(
      () =>
        generateNonPeriodicSignalPoints(
          impulse as unknown as ContinuousNonPeriodicParameters,
          -1,
          1,
          10,
        ),
      RangeError,
    );
  });
});

describe('Unit Step signal', () => {
  it('implements right-continuous x(t) = A * u(t - t0) + D across negative and positive times', () => {
    const step: UnitStepParameters = {
      signalType: 'unit-step',
      amplitude: 3,
      timeShift: 0.5,
      dcOffset: 1,
    };

    assert.equal(calculateNonPeriodicSignalValue(-2, step), 1);
    assert.equal(calculateNonPeriodicSignalValue(0.499999, step), 1);
    assert.equal(calculateNonPeriodicSignalValue(0.5, step), 4);
    assert.equal(calculateNonPeriodicSignalValue(2, step), 4);

    // Negative amplitude and negative shift
    const inverted: UnitStepParameters = {
      signalType: 'unit-step',
      amplitude: -2,
      timeShift: -1,
      dcOffset: 0.5,
    };
    assert.equal(calculateNonPeriodicSignalValue(-1.5, inverted), 0.5);
    assert.equal(calculateNonPeriodicSignalValue(-1, inverted), -1.5);
    assert.equal(calculateNonPeriodicSignalValue(0, inverted), -1.5);
  });

  it('throws RangeError for non-finite inputs or overflowing A + D', () => {
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(1, {
          signalType: 'unit-step',
          amplitude: Number.MAX_VALUE,
          timeShift: 0,
          dcOffset: Number.MAX_VALUE,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(Number.NaN, {
          signalType: 'unit-step',
          amplitude: 1,
          timeShift: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
  });
});

describe('Ramp signal', () => {
  it('evaluates continuous causal ramp for positive, negative, and zero slopes', () => {
    const posRamp: RampParameters = {
      signalType: 'ramp',
      slope: 2,
      timeShift: 1,
      dcOffset: -0.5,
    };
    assert.equal(calculateNonPeriodicSignalValue(-2, posRamp), -0.5);
    assert.equal(calculateNonPeriodicSignalValue(1, posRamp), -0.5);
    assertCloseTo(calculateNonPeriodicSignalValue(1.5, posRamp), 0.5);
    assertCloseTo(calculateNonPeriodicSignalValue(3, posRamp), 3.5);

    const negRamp: RampParameters = {
      signalType: 'ramp',
      slope: -1.5,
      timeShift: -0.5,
      dcOffset: 2,
    };
    assert.equal(calculateNonPeriodicSignalValue(-1, negRamp), 2);
    assert.equal(calculateNonPeriodicSignalValue(-0.5, negRamp), 2);
    assertCloseTo(calculateNonPeriodicSignalValue(1.5, negRamp), -1);

    const flatRamp: RampParameters = {
      signalType: 'ramp',
      slope: 0,
      timeShift: 0,
      dcOffset: 3,
    };
    assert.equal(calculateNonPeriodicSignalValue(-5, flatRamp), 3);
    assert.equal(calculateNonPeriodicSignalValue(5, flatRamp), 3);
  });

  it('throws RangeError when time difference or product overflows', () => {
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(1e308, {
          signalType: 'ramp',
          slope: 1,
          timeShift: -1e308,
          dcOffset: 0,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(1e200, {
          signalType: 'ramp',
          slope: 1e200,
          timeShift: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
  });
});

describe('Exponential signal (two-sided time-shifted)', () => {
  it('supports growth, decay, constant zero rate, reference time, and DC offset', () => {
    const growth: ExponentialParameters = {
      signalType: 'exponential',
      amplitude: 2,
      ratePerSecond: 1,
      referenceTime: 1,
      dcOffset: 0.5,
    };
    assertCloseTo(calculateNonPeriodicSignalValue(1, growth), 2.5);
    assertCloseTo(calculateNonPeriodicSignalValue(2, growth), 2 * Math.E + 0.5);
    assertCloseTo(calculateNonPeriodicSignalValue(0, growth), 2 / Math.E + 0.5);

    const decay: ExponentialParameters = {
      signalType: 'exponential',
      amplitude: 3,
      ratePerSecond: -2,
      referenceTime: 0,
      dcOffset: -1,
    };
    assertCloseTo(calculateNonPeriodicSignalValue(0, decay), 2);
    assertCloseTo(calculateNonPeriodicSignalValue(1, decay), 3 * Math.exp(-2) - 1);
    assertCloseTo(calculateNonPeriodicSignalValue(-0.5, decay), 3 * Math.E - 1);

    const constant: ExponentialParameters = {
      signalType: 'exponential',
      amplitude: 4,
      ratePerSecond: 0,
      referenceTime: 2,
      dcOffset: -1,
    };
    assert.equal(calculateNonPeriodicSignalValue(-10, constant), 3);
    assert.equal(calculateNonPeriodicSignalValue(10, constant), 3);
  });

  it('allows normal underflow toward zero and rejects exponent overflow with RangeError', () => {
    const underflow: ExponentialParameters = {
      signalType: 'exponential',
      amplitude: 5,
      ratePerSecond: -1000,
      referenceTime: 0,
      dcOffset: 2,
    };
    assert.equal(calculateNonPeriodicSignalValue(1, underflow), 2);

    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(1, {
          signalType: 'exponential',
          amplitude: 1,
          ratePerSecond: 1000,
          referenceTime: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
  });
});

describe('Normalized Sinc signal', () => {
  it('evaluates exact center, near-zero Taylor stability, zeros, scale, and DC offset', () => {
    const sinc: SincParameters = {
      signalType: 'sinc',
      amplitude: 2,
      scaleHz: 2,
      centerTime: 1,
      dcOffset: 0.5,
    };

    // Exact center: sinc(0) = 1 -> A + D = 2.5
    assert.equal(calculateNonPeriodicSignalValue(1, sinc), 2.5);

    // Near-center stability (|πz| << 1e-4)
    const tinyOffset = 1e-7;
    const expectedNear =
      2 * (1 - (Math.PI * 2 * tinyOffset) ** 2 / 6) + 0.5;
    assertCloseTo(calculateNonPeriodicSignalValue(1 + tinyOffset, sinc), expectedNear, 1e-14);

    // Positive and negative first zeros occur at tc ± 1/scaleHz = 1 ± 0.5
    assertCloseTo(calculateNonPeriodicSignalValue(1.5, sinc), 0.5, 1e-12);
    assertCloseTo(calculateNonPeriodicSignalValue(0.5, sinc), 0.5, 1e-12);

    // Different scale value (B = 1 Hz, tc = 0, A = 1, D = 0)
    const unitSinc: SincParameters = {
      signalType: 'sinc',
      amplitude: 1,
      scaleHz: 1,
      centerTime: 0,
      dcOffset: 0,
    };
    assertCloseTo(calculateNonPeriodicSignalValue(0.5, unitSinc), 2 / Math.PI, 1e-12);
    assertCloseTo(calculateNonPeriodicSignalValue(-0.5, unitSinc), 2 / Math.PI, 1e-12);

    // Zero scale yields constant A + D
    const zeroScale: SincParameters = {
      signalType: 'sinc',
      amplitude: 3,
      scaleHz: 0,
      centerTime: 2,
      dcOffset: -1,
    };
    assert.equal(calculateNonPeriodicSignalValue(-5, zeroScale), 2);
    assert.equal(calculateNonPeriodicSignalValue(5, zeroScale), 2);
  });

  it('rejects negative scaleHz and overflowing πz arguments', () => {
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(0, {
          signalType: 'sinc',
          amplitude: 1,
          scaleHz: -1,
          centerTime: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        calculateNonPeriodicSignalValue(1, {
          signalType: 'sinc',
          amplitude: 1,
          scaleHz: 1e308,
          centerTime: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
  });
});

describe('generateNonPeriodicSignalPoints', () => {
  it('generates evenly spaced ascending points with exact endpoints and rejects invalid counts', () => {
    const step: UnitStepParameters = {
      signalType: 'unit-step',
      amplitude: 1,
      timeShift: 0,
      dcOffset: 0,
    };
    const points = generateNonPeriodicSignalPoints(step, -1, 1, 5);
    assert.equal(points.length, 5);
    assert.equal(points[0]?.time, -1);
    assert.equal(points[4]?.time, 1);
    assert.deepEqual(
      points.map((p) => p.value),
      [0, 0, 1, 1, 1],
    );

    assert.throws(() => generateNonPeriodicSignalPoints(step, 0, 1, MAX_PLOT_POINTS + 1), RangeError);
    assert.throws(() => generateNonPeriodicSignalPoints(step, 2, 1, 10), RangeError);
    assert.throws(() => generateNonPeriodicSignalPoints(step, 0, 1, 1), RangeError);
  });

  it('matches calculateNonPeriodicSignalValue identically across all four finite signal types', () => {
    const signals: ContinuousNonPeriodicParameters[] = [
      { signalType: 'unit-step', amplitude: 2.5, timeShift: 0.25, dcOffset: -0.5 },
      { signalType: 'ramp', slope: -1.5, timeShift: -0.25, dcOffset: 1 },
      { signalType: 'exponential', amplitude: 1.75, ratePerSecond: -0.8, referenceTime: 0.5, dcOffset: 0.25 },
      { signalType: 'sinc', amplitude: 3, scaleHz: 2.5, centerTime: 0, dcOffset: -1 },
    ];

    for (const parameters of signals) {
      const points = generateNonPeriodicSignalPoints(parameters, -1.5, 1.5, 31);
      assert.equal(points.length, 31);
      for (const point of points) {
        assert.equal(point.value, calculateNonPeriodicSignalValue(point.time, parameters));
      }
    }

    assert.throws(
      () =>
        generateNonPeriodicSignalPoints(
          { signalType: 'sinc', amplitude: 1, scaleHz: -2, centerTime: 0, dcOffset: 0 },
          -1,
          1,
          10,
        ),
      RangeError,
    );
  });
});
