import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SINE_PARAMETERS,
  areDefaultSineParameters,
  calculateDynamicYAxisBounds,
  formatPhaseRadians,
  formatSubstitutedSineEquation,
  getSignalProperties,
  resetSineParameters,
} from './sineDisplay.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-10): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

describe('formatPhaseRadians', () => {
  it('formats common degree angles as reduced fractions of π', () => {
    assert.equal(formatPhaseRadians(0), '0');
    assert.equal(formatPhaseRadians(15), 'π/12');
    assert.equal(formatPhaseRadians(30), 'π/6');
    assert.equal(formatPhaseRadians(45), 'π/4');
    assert.equal(formatPhaseRadians(60), 'π/3');
    assert.equal(formatPhaseRadians(90), 'π/2');
    assert.equal(formatPhaseRadians(120), '2π/3');
    assert.equal(formatPhaseRadians(135), '3π/4');
    assert.equal(formatPhaseRadians(150), '5π/6');
    assert.equal(formatPhaseRadians(180), 'π');
    assert.equal(formatPhaseRadians(270), '3π/2');
    assert.equal(formatPhaseRadians(360), '2π');
  });

  it('formats non-standard angles as clean decimal radians', () => {
    assert.equal(formatPhaseRadians(10), '0.175');
    assert.equal(formatPhaseRadians(37), '0.646');
    assert.equal(formatPhaseRadians(180 / Math.PI), '1');
  });
});

describe('formatSubstitutedSineEquation', () => {
  it('formats substituted equation with phase in radians and positive DC offset', () => {
    const eq = formatSubstitutedSineEquation({
      amplitude: 2,
      frequency: 1.5,
      phaseDegrees: 90,
      dcOffset: 1,
    });
    assert.equal(eq, 'x(t) = 2 sin(2π × 1.5t + π/2) + 1');
  });

  it('formats negative phase and non-standard angles cleanly without "+ -"', () => {
    const negativePhase = formatSubstitutedSineEquation({
      amplitude: 1,
      frequency: 2,
      phaseDegrees: -45,
      dcOffset: 0,
    });
    assert.equal(negativePhase, 'x(t) = 1 sin(2π × 2t - π/4)');
    assert.equal(negativePhase.includes('+ -'), false);

    const decimalPhase = formatSubstitutedSineEquation({
      amplitude: 3,
      frequency: 1,
      phaseDegrees: 37,
      dcOffset: -0.5,
    });
    assert.equal(decimalPhase, 'x(t) = 3 sin(2π × 1t + 0.646) - 0.5');
  });

  it('formats zero and negative DC offsets cleanly without "+ -"', () => {
    assert.equal(
      formatSubstitutedSineEquation({
        amplitude: 1,
        frequency: 1,
        phaseDegrees: 0,
        dcOffset: 0,
      }),
      'x(t) = 1 sin(2π × 1t)',
    );

    const negativeOffsetEq = formatSubstitutedSineEquation({
      amplitude: 1,
      frequency: 2,
      phaseDegrees: 0,
      dcOffset: -2,
    });
    assert.equal(negativeOffsetEq, 'x(t) = 1 sin(2π × 2t) - 2');
    assert.equal(negativeOffsetEq.includes('+ -'), false);
  });
});

describe('getSignalProperties', () => {
  it('calculates fundamental period T = 1/f for periodic sinusoidal signals', () => {
    const oneHz = getSignalProperties({
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.equal(oneHz.isConstant, false);
    assert.equal(oneHz.signalType, 'Continuous-time periodic signal');
    assert.equal(oneHz.fundamentalPeriodSeconds, 1);
    assert.equal(oneHz.fundamentalPeriodLabel, 'T = 1 s');

    const twoHz = getSignalProperties({
      amplitude: 3,
      frequency: 2,
      phaseDegrees: 45,
      dcOffset: -1,
    });
    assert.equal(twoHz.fundamentalPeriodSeconds, 0.5);
    assert.equal(twoHz.fundamentalPeriodLabel, 'T = 0.5 s');

    const threeHz = getSignalProperties({
      amplitude: 2,
      frequency: 3,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assertCloseTo(threeHz.fundamentalPeriodSeconds ?? 0, 1 / 3);
    assert.equal(threeHz.fundamentalPeriodLabel, 'T = 0.333 s');
  });

  it('classifies zero-amplitude signals as constant regardless of frequency', () => {
    const info = getSignalProperties({
      amplitude: 0,
      frequency: 5,
      phaseDegrees: 90,
      dcOffset: 2,
    });
    assert.equal(info.isConstant, true);
    assert.equal(info.signalType, 'Constant signal');
    assert.equal(info.fundamentalPeriodSeconds, null);
    assert.equal(info.fundamentalPeriodLabel, 'Not uniquely defined');
  });

  it('classifies zero-frequency signals as constant regardless of amplitude', () => {
    const info = getSignalProperties({
      amplitude: 4,
      frequency: 0,
      phaseDegrees: 30,
      dcOffset: 0,
    });
    assert.equal(info.isConstant, true);
    assert.equal(info.signalType, 'Constant signal');
    assert.equal(info.fundamentalPeriodSeconds, null);
    assert.equal(info.fundamentalPeriodLabel, 'Not uniquely defined');
  });
});

describe('calculateDynamicYAxisBounds', () => {
  it('returns [-1.2, 1.2] for the default parameters (A=1, D=0)', () => {
    const bounds = calculateDynamicYAxisBounds(DEFAULT_SINE_PARAMETERS);
    assertCloseTo(bounds.yMin, -1.2);
    assertCloseTo(bounds.yMax, 1.2);
  });

  it('scales envelope and padding accurately for zero amplitude and shifted offsets', () => {
    const flatShifted = calculateDynamicYAxisBounds({
      amplitude: 0,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 3,
    });
    assertCloseTo(flatShifted.yMin, 2.8);
    assertCloseTo(flatShifted.yMax, 3.2);

    const largeNegative = calculateDynamicYAxisBounds({
      amplitude: 5,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: -2,
    });
    assertCloseTo(largeNegative.yMin, -8);
    assertCloseTo(largeNegative.yMax, 4);
  });

  it('rejects non-finite or overflowing amplitude/offset bounds', () => {
    assert.throws(
      () =>
        calculateDynamicYAxisBounds({
          amplitude: Number.NaN,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        calculateDynamicYAxisBounds({
          amplitude: Number.MAX_VALUE,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: Number.MAX_VALUE,
        }),
      RangeError,
    );
  });
});

describe('resetSineParameters', () => {
  it('returns a fresh copy matching the expected default configuration', () => {
    const reset = resetSineParameters();
    assert.deepEqual(reset, {
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.notEqual(reset, DEFAULT_SINE_PARAMETERS);
    assert.equal(areDefaultSineParameters(reset), true);
    assert.equal(
      areDefaultSineParameters({ ...reset, frequency: 2.5 }),
      false,
    );
  });
});
