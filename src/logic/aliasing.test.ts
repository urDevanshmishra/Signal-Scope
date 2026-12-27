import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  calculateAliasedFrequency,
  createAliasToneParameters,
  normalizePhaseDegrees,
} from './aliasing.ts';
import { calculateSignalValue, type SignalParameters } from './waveforms.ts';

describe('calculateAliasedFrequency', () => {
  it('computes 6 Hz sampled at 10 Hz as a 4 Hz alias (negative folded frequency)', () => {
    const result = calculateAliasedFrequency(6, 10);
    assert.equal(result.originalFrequencyHz, 6);
    assert.equal(result.samplingFrequencyHz, 10);
    assert.equal(result.nyquistFrequencyHz, 5);
    assert.ok(Math.abs(result.foldedFrequencyHz - -4) < 1e-12);
    assert.ok(Math.abs(result.aliasFrequencyHz - 4) < 1e-12);
    assert.equal(result.isAliased, true);
    assert.equal(result.isAtNyquist, false);
    assert.equal(result.status, 'below-nyquist');
  });

  it('computes 14 Hz sampled at 10 Hz as a 4 Hz alias (positive folded frequency)', () => {
    const result = calculateAliasedFrequency(14, 10);
    assert.ok(Math.abs(result.foldedFrequencyHz - 4) < 1e-12);
    assert.ok(Math.abs(result.aliasFrequencyHz - 4) < 1e-12);
    assert.equal(result.isAliased, true);
    assert.equal(result.status, 'below-nyquist');
  });

  it('leaves frequencies below Nyquist unchanged and marks exact Nyquist without folding', () => {
    const below = calculateAliasedFrequency(3, 10);
    assert.equal(below.isAliased, false);
    assert.equal(below.isAtNyquist, false);
    assert.equal(below.aliasFrequencyHz, 3);
    assert.equal(below.foldedFrequencyHz, 3);
    assert.equal(below.status, 'above-nyquist');

    const exact = calculateAliasedFrequency(5, 10);
    assert.equal(exact.isAliased, false);
    assert.equal(exact.isAtNyquist, true);
    assert.equal(exact.aliasFrequencyHz, 5);
    assert.equal(exact.foldedFrequencyHz, 5);
    assert.equal(exact.status, 'at-nyquist');
  });

  it('handles zero frequency and exact multiples of the sampling frequency', () => {
    const dc = calculateAliasedFrequency(0, 10);
    assert.equal(dc.isAliased, false);
    assert.equal(dc.aliasFrequencyHz, 0);
    assert.equal(dc.foldedFrequencyHz, 0);

    for (const freq of [10, 20, 30]) {
      const result = calculateAliasedFrequency(freq, 10);
      assert.equal(result.isAliased, true);
      assert.equal(result.foldedFrequencyHz, 0);
      assert.equal(result.aliasFrequencyHz, 0);
    }
  });

  it('always keeps alias frequency within [0, Fs/2] across high frequencies', () => {
    const fs = 12;
    for (let f = 0; f <= 100; f += 0.75) {
      const result = calculateAliasedFrequency(f, fs);
      assert.ok(result.aliasFrequencyHz >= 0);
      assert.ok(result.aliasFrequencyHz <= fs / 2 + 1e-12);
    }
  });

  it('rejects negative and non-finite inputs', () => {
    assert.throws(() => calculateAliasedFrequency(-1, 10), RangeError);
    assert.throws(() => calculateAliasedFrequency(Number.NaN, 10), RangeError);
    assert.throws(() => calculateAliasedFrequency(6, 0), RangeError);
    assert.throws(() => calculateAliasedFrequency(6, -10), RangeError);
    assert.throws(() => calculateAliasedFrequency(6, Number.POSITIVE_INFINITY), RangeError);
  });
});

describe('createAliasToneParameters and phase-correct sample matching', () => {
  it('normalizes phase angles cleanly into (-180, 180]', () => {
    assert.equal(normalizePhaseDegrees(0), 0);
    assert.equal(normalizePhaseDegrees(-0), 0);
    assert.equal(normalizePhaseDegrees(180), 180);
    assert.equal(normalizePhaseDegrees(-180), 180);
    assert.equal(normalizePhaseDegrees(270), -90);
    assert.equal(normalizePhaseDegrees(-270), 90);
    assert.equal(normalizePhaseDegrees(540), 180);
  });

  it('matches sine sample values across positive and negative indices for folded aliases', () => {
    const testCases: Array<{ freq: number; fs: number; phase: number }> = [
      { freq: 6, fs: 10, phase: 0 },
      { freq: 6, fs: 10, phase: 35 },
      { freq: 6, fs: 10, phase: -120 },
      { freq: 14, fs: 10, phase: 42 },
      { freq: 18, fs: 10, phase: 60 },
      { freq: 10, fs: 10, phase: 27 },
      { freq: 25, fs: 10, phase: -45 },
    ];

    for (const tc of testCases) {
      const original: SignalParameters = {
        waveformType: 'sine',
        amplitude: 2.5,
        frequency: tc.freq,
        phaseDegrees: tc.phase,
        dcOffset: -0.75,
      };
      const originalSnapshot = { ...original };
      const alias = createAliasToneParameters(original, tc.fs);

      assert.ok(alias !== null);
      assert.deepEqual(original, originalSnapshot);
      assert.equal(alias.amplitude, original.amplitude);
      assert.equal(alias.dcOffset, original.dcOffset);
      assert.equal(alias.waveformType, 'sine');

      for (let n = -30; n <= 30; n++) {
        const t = n / tc.fs;
        const origVal = calculateSignalValue(t, original);
        const aliasVal = calculateSignalValue(t, alias);
        assert.ok(
          Math.abs(origVal - aliasVal) < 1e-10,
          `Sine mismatch at f=${tc.freq}, Fs=${tc.fs}, φ=${tc.phase}, n=${n}: ${origVal} vs ${aliasVal}`,
        );
      }
    }
  });

  it('matches cosine sample values across positive and negative indices for folded aliases', () => {
    const testCases: Array<{ freq: number; fs: number; phase: number }> = [
      { freq: 6, fs: 10, phase: 0 },
      { freq: 6, fs: 10, phase: 40 },
      { freq: 6, fs: 10, phase: -75 },
      { freq: 14, fs: 10, phase: 110 },
      { freq: 17.5, fs: 10, phase: -30 },
      { freq: 20, fs: 10, phase: 15 },
    ];

    for (const tc of testCases) {
      const original: SignalParameters = {
        waveformType: 'cosine',
        amplitude: 1.8,
        frequency: tc.freq,
        phaseDegrees: tc.phase,
        dcOffset: 0.4,
      };
      const alias = createAliasToneParameters(original, tc.fs);
      assert.ok(alias !== null);
      assert.equal(alias.waveformType, 'cosine');

      for (let n = -30; n <= 30; n++) {
        const t = n / tc.fs;
        const origVal = calculateSignalValue(t, original);
        const aliasVal = calculateSignalValue(t, alias);
        assert.ok(
          Math.abs(origVal - aliasVal) < 1e-10,
          `Cosine mismatch at f=${tc.freq}, Fs=${tc.fs}, φ=${tc.phase}, n=${n}: ${origVal} vs ${aliasVal}`,
        );
      }
    }
  });

  it('returns null for non-sinusoidal waveforms and non-aliased tones', () => {
    for (const waveformType of ['square', 'triangular', 'sawtooth'] as const) {
      assert.equal(
        createAliasToneParameters(
          { waveformType, amplitude: 1, frequency: 8, phaseDegrees: 0, dcOffset: 0 },
          10,
        ),
        null,
      );
    }

    assert.equal(
      createAliasToneParameters(
        { waveformType: 'sine', amplitude: 1, frequency: 4, phaseDegrees: 0, dcOffset: 0 },
        10,
      ),
      null,
    );
    assert.equal(
      createAliasToneParameters(
        { waveformType: 'cosine', amplitude: 1, frequency: 5, phaseDegrees: 0, dcOffset: 0 },
        10,
      ),
      null,
    );
  });
});
