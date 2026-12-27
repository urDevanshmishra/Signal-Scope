import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_PLOT_POINTS,
  calculateSineValue,
  generateSinePoints,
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

describe('calculateSineValue', () => {
  it('calculates a standard sine wave (A=2, f=1 Hz, phi=0 deg, D=0)', () => {
    const params: SineParameters = {
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assertCloseTo(calculateSineValue(0, params), 0);
    assertCloseTo(calculateSineValue(0.25, params), 2);
    assertCloseTo(calculateSineValue(0.5, params), 0);
    assertCloseTo(calculateSineValue(0.75, params), -2);
    assertCloseTo(calculateSineValue(1, params), 0);
  });

  it('applies phase shift in degrees (phi=90 deg gives peak at t=0)', () => {
    const params: SineParameters = {
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 90,
      dcOffset: 0,
    };

    assertCloseTo(calculateSineValue(0, params), 2);
  });

  it('applies DC offset correctly (D=3 shifts waveform vertically)', () => {
    const params: SineParameters = {
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 3,
    };

    assertCloseTo(calculateSineValue(0, params), 3);
    assertCloseTo(calculateSineValue(0.25, params), 5);
  });

  it('returns the DC offset everywhere when amplitude is zero', () => {
    const params: SineParameters = {
      amplitude: 0,
      frequency: 5,
      phaseDegrees: 45,
      dcOffset: 4,
    };

    for (const time of [-1, 0, 0.13, 0.5, 2.75]) {
      assertCloseTo(calculateSineValue(time, params), 4);
    }
  });

  it('produces accurate periodic behaviour for f=2 Hz (period = 0.5 s)', () => {
    const params: SineParameters = {
      amplitude: 2,
      frequency: 2,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assertCloseTo(calculateSineValue(0, params), 0);
    assertCloseTo(calculateSineValue(0.125, params), 2);
    assertCloseTo(calculateSineValue(0.25, params), 0);
    assertCloseTo(calculateSineValue(0.375, params), -2);
    assertCloseTo(calculateSineValue(0.5, params), 0);
  });

  it('supports negative amplitude (inverts waveform)', () => {
    const params: SineParameters = {
      amplitude: -2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assertCloseTo(calculateSineValue(0.25, params), -2);
    assertCloseTo(calculateSineValue(0.75, params), 2);
  });

  it('rejects non-finite and invalid parameters', () => {
    const valid: SineParameters = {
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assert.throws(() => calculateSineValue(Number.NaN, valid), RangeError);
    assert.throws(() => calculateSineValue(Number.POSITIVE_INFINITY, valid), RangeError);
    assert.throws(
      () => calculateSineValue(0, { ...valid, amplitude: Number.NaN }),
      RangeError,
    );
    assert.throws(
      () => calculateSineValue(0, { ...valid, frequency: -1 }),
      RangeError,
    );
    assert.throws(
      () => calculateSineValue(0, { ...valid, frequency: Number.POSITIVE_INFINITY }),
      RangeError,
    );
    assert.throws(
      () => calculateSineValue(0, { ...valid, phaseDegrees: Number.NaN }),
      RangeError,
    );
    assert.throws(
      () => calculateSineValue(0, { ...valid, dcOffset: Number.NEGATIVE_INFINITY }),
      RangeError,
    );
  });

  it('evaluates balanced extreme frequency and time without intermediate overflow', () => {
    const params: SineParameters = {
      amplitude: 1,
      frequency: 1e308,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assertCloseTo(calculateSineValue(1e-308, params), 0);
  });

  it('throws RangeError when cycles or angular argument overflows to non-finite', () => {
    const params: SineParameters = {
      amplitude: 1,
      frequency: 1e308,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    // Overflows during frequency * time
    assert.throws(() => calculateSineValue(10, params), RangeError);
    // Finite cycles (1e308), overflows during 2 * Math.PI * cycles
    assert.throws(() => calculateSineValue(1, params), RangeError);
  });

  it('throws RangeError when amplitude + DC offset overflows to non-finite', () => {
    const positiveOverflow: SineParameters = {
      amplitude: Number.MAX_VALUE,
      frequency: 1,
      phaseDegrees: 90,
      dcOffset: Number.MAX_VALUE,
    };
    const negativeOverflow: SineParameters = {
      amplitude: -Number.MAX_VALUE,
      frequency: 1,
      phaseDegrees: 90,
      dcOffset: -Number.MAX_VALUE,
    };

    assert.throws(() => calculateSineValue(0, positiveOverflow), RangeError);
    assert.throws(() => calculateSineValue(0, negativeOverflow), RangeError);
  });
});

describe('generateSinePoints', () => {
  const baseParams: SineParameters = {
    amplitude: 2,
    frequency: 1,
    phaseDegrees: 0,
    dcOffset: 0,
  };

  it('generates the requested count with exact endpoints, even spacing, ascending order, and accurate values', () => {
    const startTime = 0;
    const endTime = 1;
    const pointCount = 5;
    const expectedStep = (endTime - startTime) / (pointCount - 1);

    const points = generateSinePoints(baseParams, startTime, endTime, pointCount);

    assert.equal(points.length, pointCount);
    assert.equal(points[0]?.time, startTime);
    assert.equal(points[points.length - 1]?.time, endTime);

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      assert.ok(point !== undefined);

      assertCloseTo(point.value, calculateSineValue(point.time, baseParams));

      if (i > 0) {
        const previous = points[i - 1];
        assert.ok(previous !== undefined);
        assert.ok(point.time > previous.time, 'Time values must be strictly ascending');
        assertCloseTo(point.time - previous.time, expectedStep);
      }
    }

    assertCloseTo(points[0]?.value ?? 0, 0);
    assertCloseTo(points[1]?.value ?? 0, 2);
    assertCloseTo(points[2]?.value ?? 0, 0);
    assertCloseTo(points[3]?.value ?? 0, -2);
    assertCloseTo(points[4]?.value ?? 0, 0);
  });

  it('allows startTime equal to endTime when pointCount >= 2', () => {
    const points = generateSinePoints(baseParams, 0.25, 0.25, 3);
    assert.equal(points.length, 3);
    for (const point of points) {
      assert.equal(point.time, 0.25);
      assertCloseTo(point.value, 2);
    }
  });

  it('rejects invalid time ranges and invalid or excessive point counts', () => {
    assert.throws(() => generateSinePoints(baseParams, 2, 1, 10), RangeError);
    assert.throws(() => generateSinePoints(baseParams, Number.NaN, 1, 10), RangeError);
    assert.throws(() => generateSinePoints(baseParams, 0, Number.POSITIVE_INFINITY, 10), RangeError);

    assert.throws(() => generateSinePoints(baseParams, 0, 1, 1), RangeError);
    assert.throws(() => generateSinePoints(baseParams, 0, 1, 0), RangeError);
    assert.throws(() => generateSinePoints(baseParams, 0, 1, -5), RangeError);
    assert.throws(() => generateSinePoints(baseParams, 0, 1, 4.5), RangeError);
    assert.throws(() => generateSinePoints(baseParams, 0, 1, Number.NaN), RangeError);
    assert.throws(
      () => generateSinePoints(baseParams, 0, 1, MAX_PLOT_POINTS + 1),
      RangeError,
    );
  });

  it('handles a large representable time interval with MAX_PLOT_POINTS without overflowing', () => {
    const startTime = 0;
    const endTime = 1e307;
    const params: SineParameters = {
      amplitude: 2,
      frequency: 1e-307,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    const points = generateSinePoints(params, startTime, endTime, MAX_PLOT_POINTS);

    assert.equal(points.length, MAX_PLOT_POINTS);
    assert.equal(points[0]?.time, startTime);
    assert.equal(points[points.length - 1]?.time, endTime);

    for (let i = 0; i < points.length; i++) {
      const point = points[i];
      assert.ok(point !== undefined);
      assert.ok(Number.isFinite(point.time), `Expected finite time at index ${i}`);
      assert.ok(Number.isFinite(point.value), `Expected finite value at index ${i}`);

      if (i > 0) {
        const previous = points[i - 1];
        assert.ok(previous !== undefined);
        assert.ok(point.time >= previous.time, 'Time values must remain non-decreasing');
      }
    }
  });

  it('throws RangeError when endTime - startTime overflows', () => {
    assert.throws(
      () => generateSinePoints(baseParams, -Number.MAX_VALUE, Number.MAX_VALUE, 10),
      RangeError,
    );
  });
});
