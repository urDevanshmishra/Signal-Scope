import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  assessNonBandLimitedSampling,
  assessSampling,
  calculateNyquistFrequency,
  calculateNyquistRate,
  getNonPeriodicBandwidthGuidance,
  isApproximatelyEqualFrequency,
} from './samplingTheory.ts';

describe('calculateNyquistFrequency and calculateNyquistRate', () => {
  it('computes Nyquist frequency (Fs/2) and Nyquist rate (2*fmax) without confusing them', () => {
    assert.equal(calculateNyquistFrequency(20), 10);
    assert.equal(calculateNyquistFrequency(10), 5);
    assert.equal(calculateNyquistFrequency(0.5), 0.25);

    assert.equal(calculateNyquistRate(5), 10);
    assert.equal(calculateNyquistRate(6), 12);
    assert.equal(calculateNyquistRate(0), 0);
    assert.equal(Object.is(calculateNyquistRate(-0), -0), false);
  });

  it('rejects zero, negative, non-finite, and overflowing inputs', () => {
    for (const badFs of [0, -1, -20, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.throws(() => calculateNyquistFrequency(badFs), RangeError);
    }

    for (const badFreq of [-0.01, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      assert.throws(() => calculateNyquistRate(badFreq), RangeError);
    }

    assert.throws(() => calculateNyquistRate(Number.MAX_VALUE), RangeError);
  });
});

describe('assessSampling', () => {
  it('classifies above-nyquist, at-nyquist, and below-nyquist accurately', () => {
    const above = assessSampling(4, 10);
    assert.equal(above.status, 'above-nyquist');
    assert.equal(above.nyquistFrequencyHz, 5);
    assert.equal(above.nyquistRateHz, 8);

    const exact = assessSampling(5, 10);
    assert.equal(exact.status, 'at-nyquist');
    assert.equal(exact.nyquistFrequencyHz, 5);
    assert.equal(exact.nyquistRateHz, 10);
    assert.match(exact.explanation, /ambiguity|phase/i);

    const below = assessSampling(6, 10);
    assert.equal(below.status, 'below-nyquist');
    assert.equal(below.nyquistFrequencyHz, 5);
    assert.equal(below.nyquistRateHz, 12);
  });

  it('handles floating-point boundary tolerance and zero-frequency constant signals', () => {
    const boundary = assessSampling(0.1 + 0.2, 0.6);
    assert.equal(boundary.status, 'at-nyquist');
    assert.equal(isApproximatelyEqualFrequency(0.1 + 0.2, 0.3), true);
    assert.equal(isApproximatelyEqualFrequency(0.3, 0.31), false);

    const dcOnly = assessSampling(0, 10);
    assert.equal(dcOnly.status, 'above-nyquist');
    assert.equal(dcOnly.nyquistRateHz, 0);
  });

  it('returns unknown when bandwidth is null and not-band-limited for ideal non-band-limited signals', () => {
    const unknown = assessSampling(null, 10);
    assert.equal(unknown.status, 'unknown');
    assert.equal(unknown.nyquistRateHz, null);
    assert.equal(unknown.nyquistFrequencyHz, 5);

    const nonBandLimited = assessNonBandLimitedSampling(10, 'Unit Step');
    assert.equal(nonBandLimited.status, 'not-band-limited');
    assert.equal(nonBandLimited.nyquistRateHz, null);
    assert.match(nonBandLimited.explanation, /not strictly band-limited/i);
  });

  it('rejects invalid frequencies passed into assessSampling', () => {
    assert.throws(() => assessSampling(-2, 10), RangeError);
    assert.throws(() => assessSampling(2, 0), RangeError);
    assert.throws(() => assessSampling(Number.NaN, 10), RangeError);
    assert.throws(() => assessSampling(2, Number.POSITIVE_INFINITY), RangeError);
  });
});

describe('getNonPeriodicBandwidthGuidance', () => {
  it('classifies unit-step, ramp, exponential, and unit-impulse as not strictly band-limited', () => {
    const nonBandLimitedSignals = [
      { signalType: 'unit-step' as const, amplitude: 1, timeShift: 0, dcOffset: 0 },
      { signalType: 'ramp' as const, slope: 1, timeShift: 0, dcOffset: 0 },
      {
        signalType: 'exponential' as const,
        amplitude: 1,
        ratePerSecond: -1,
        referenceTime: 0,
        dcOffset: 0,
      },
      { signalType: 'unit-impulse' as const, area: 1, location: 0 },
    ];

    for (const parameters of nonBandLimitedSignals) {
      const guidance = getNonPeriodicBandwidthGuidance(parameters);
      assert.equal(guidance.isBandLimited, false);
      assert.equal(guidance.maxFrequencyHz, null);
      assert.equal(guidance.nyquistRateHz, null);
      assert.match(guidance.explanation, /not strictly band-limited/i);
    }
  });

  it('computes exact bandwidth fmax = |B|/2 for the normalized sinc signal', () => {
    const sincGuidance = getNonPeriodicBandwidthGuidance({
      signalType: 'sinc',
      amplitude: 2,
      scaleHz: 6,
      centerTime: 0,
      dcOffset: 0,
    });
    assert.equal(sincGuidance.isBandLimited, true);
    assert.equal(sincGuidance.maxFrequencyHz, 3);
    assert.equal(sincGuidance.nyquistRateHz, 6);

    const zeroScaleSinc = getNonPeriodicBandwidthGuidance({
      signalType: 'sinc',
      amplitude: 2,
      scaleHz: 0,
      centerTime: 0,
      dcOffset: 1,
    });
    assert.equal(zeroScaleSinc.isBandLimited, true);
    assert.equal(zeroScaleSinc.maxFrequencyHz, 0);
    assert.equal(zeroScaleSinc.nyquistRateHz, 0);
  });
});
