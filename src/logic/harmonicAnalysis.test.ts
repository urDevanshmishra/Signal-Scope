import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MAX_HARMONIC_COMPONENTS,
  analyzeWaveformHarmonics,
} from './harmonicAnalysis.ts';

describe('analyzeWaveformHarmonics', () => {
  it('returns only the fundamental component for pure sine and cosine waves', () => {
    for (const waveformType of ['sine', 'cosine'] as const) {
      const result = analyzeWaveformHarmonics(waveformType, 2, 10);
      assert.equal(result.isBandLimited, true);
      assert.equal(result.harmonics.length, 1);
      assert.deepEqual(result.harmonics[0], {
        order: 1,
        frequencyHz: 2,
        status: 'below-nyquist',
        aliasedFrequencyHz: null,
      });
      assert.equal(result.aliasedHarmonicCount, 0);
    }
  });

  it('generates odd harmonics for square and triangular waves up to MAX_HARMONIC_COMPONENTS', () => {
    for (const waveformType of ['square', 'triangular'] as const) {
      const result = analyzeWaveformHarmonics(waveformType, 1, 10);
      assert.equal(result.isBandLimited, false);
      assert.equal(result.harmonics.length, MAX_HARMONIC_COMPONENTS);
      assert.deepEqual(
        result.harmonics.map((h) => h.order),
        [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23],
      );
      assert.equal(result.harmonics[0]!.status, 'below-nyquist');
      assert.equal(result.harmonics[1]!.status, 'below-nyquist');
      assert.equal(result.harmonics[2]!.status, 'at-nyquist');
      assert.equal(result.harmonics[3]!.frequencyHz, 7);
      assert.equal(result.harmonics[3]!.status, 'above-nyquist');
      assert.ok(Math.abs(result.harmonics[3]!.aliasedFrequencyHz! - 3) < 1e-12);
      assert.equal(result.aliasedHarmonicCount, 9);
    }
  });

  it('generates all integer harmonics for sawtooth waves', () => {
    const result = analyzeWaveformHarmonics('sawtooth', 2, 10);
    assert.equal(result.isBandLimited, false);
    assert.equal(result.harmonics.length, MAX_HARMONIC_COMPONENTS);
    assert.deepEqual(
      result.harmonics.map((h) => h.order),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    );
    assert.deepEqual(
      result.harmonics.slice(0, 4).map((h) => [h.frequencyHz, h.status]),
      [
        [2, 'below-nyquist'],
        [4, 'below-nyquist'],
        [6, 'above-nyquist'],
        [8, 'above-nyquist'],
      ],
    );
    assert.ok(Math.abs(result.harmonics[2]!.aliasedFrequencyHz! - 4) < 1e-12);
    assert.ok(Math.abs(result.harmonics[3]!.aliasedFrequencyHz! - 2) < 1e-12);
  });

  it('handles zero fundamental frequency and respects custom maxComponents bounds', () => {
    const dc = analyzeWaveformHarmonics('square', 0, 10);
    assert.deepEqual(dc.harmonics, []);
    assert.equal(dc.aliasedHarmonicCount, 0);

    const bounded = analyzeWaveformHarmonics('sawtooth', 1, 10, 4);
    assert.equal(bounded.harmonics.length, 4);
  });

  it('rejects invalid frequencies and out-of-bounds maxComponents', () => {
    assert.throws(() => analyzeWaveformHarmonics('square', -1, 10), RangeError);
    assert.throws(() => analyzeWaveformHarmonics('square', 1, 0), RangeError);
    assert.throws(() => analyzeWaveformHarmonics('square', Number.NaN, 10), RangeError);
    assert.throws(() => analyzeWaveformHarmonics('square', 1, 10, 0), RangeError);
    assert.throws(() => analyzeWaveformHarmonics('square', 1, 10, MAX_HARMONIC_COMPONENTS + 1), RangeError);
  });
});
