import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getFourierSeriesTerms } from '../logic/fourierSeries.ts';
import {
  buildFourierSpectrumEntries,
  calculateFourierYAxisBounds,
  classifyHarmonicAgainstNyquist,
  countNonZeroHarmonics,
  createInitialLabWorkspaceTabState,
  formatComponentAmplitude,
  formatComponentPhaseDegrees,
  formatFourierCoefficient,
  formatHarmonicFrequency,
  formatHarmonicOrder,
  resolveSelectedHarmonicOrder,
  updateLabWorkspaceTab,
} from './fourierDisplay.ts';

describe('Fourier display formatting helpers', () => {
  it('formats orders, frequencies, coefficients, amplitudes, and phases cleanly', () => {
    assert.equal(formatHarmonicOrder(1), 'n = 1');
    assert.equal(formatHarmonicOrder(19), 'n = 19');
    assert.equal(formatHarmonicFrequency(0), '0 Hz');
    assert.equal(formatHarmonicFrequency(7.5), '7.5 Hz');
    assert.equal(formatFourierCoefficient(-1e-15), '0.000');
    assert.equal(formatFourierCoefficient(1.2732), '1.273');
    assert.equal(formatComponentAmplitude(0.5), '0.500');
    assert.equal(formatComponentPhaseDegrees(-0), '0°');
    assert.equal(formatComponentPhaseDegrees(-90), '-90°');
    assert.equal(formatComponentPhaseDegrees(180), '180°');
  });

  it('rejects invalid formatting inputs', () => {
    assert.throws(() => formatHarmonicOrder(0), RangeError);
    assert.throws(() => formatHarmonicOrder(2.5), RangeError);
    assert.throws(() => formatHarmonicFrequency(-1), RangeError);
    assert.throws(() => formatFourierCoefficient(Number.NaN), RangeError);
    assert.throws(() => formatComponentAmplitude(-0.1), RangeError);
    assert.throws(() => formatComponentPhaseDegrees(Number.POSITIVE_INFINITY), RangeError);
  });
});

describe('Non-zero harmonic component counts', () => {
  it('distinguishes maximum harmonic order from actual non-zero component count', () => {
    assert.equal(countNonZeroHarmonics('sine', 50, 1, 1), 1);
    assert.equal(countNonZeroHarmonics('cosine', 50, 1, 1), 1);
    assert.equal(countNonZeroHarmonics('square', 9, 1, 1), 5);
    assert.equal(countNonZeroHarmonics('square', 10, 1, 1), 5);
    assert.equal(countNonZeroHarmonics('triangular', 9, 1, 1), 5);
    assert.equal(countNonZeroHarmonics('sawtooth', 9, 1, 1), 9);
    assert.equal(countNonZeroHarmonics('square', 50, 0, 1), 0);
    assert.equal(countNonZeroHarmonics('sawtooth', 50, 1, 0), 0);
  });
});

describe('Nyquist boundary classification and spectrum enrichment', () => {
  it('classifies below, at, and above Nyquist using scale-aware tolerance', () => {
    // Fs = 10 Hz -> fN = 5 Hz
    assert.equal(classifyHarmonicAgainstNyquist(1, 10), 'below');
    assert.equal(classifyHarmonicAgainstNyquist(5, 10), 'at');
    assert.equal(classifyHarmonicAgainstNyquist(5 + 1e-11, 10), 'at');
    assert.equal(classifyHarmonicAgainstNyquist(7, 10), 'above');
    assert.throws(() => classifyHarmonicAgainstNyquist(3, 0), RangeError);
    assert.throws(() => classifyHarmonicAgainstNyquist(3, -5), RangeError);
    assert.throws(() => classifyHarmonicAgainstNyquist(-1, 10), RangeError);
  });

  it('updates Nyquist classifications when sampling frequency changes', () => {
    const square = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      7,
    );
    const entriesAt10 = buildFourierSpectrumEntries(square, 10);
    assert.deepEqual(
      entriesAt10.map((e) => [e.term.order, e.nyquistStatus]),
      [
        [1, 'below'],
        [3, 'below'],
        [5, 'at'],
        [7, 'above'],
      ],
    );

    const entriesAt20 = buildFourierSpectrumEntries(square, 20);
    assert.deepEqual(
      entriesAt20.map((e) => [e.term.order, e.nyquistStatus]),
      [
        [1, 'below'],
        [3, 'below'],
        [5, 'below'],
        [7, 'below'],
      ],
    );
  });
});

describe('Individual harmonic selection and workspace tab state preservation', () => {
  it('clears stale harmonic selection when order drops below selected component', () => {
    const square9 = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      9,
    );
    const square3 = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      3,
    );
    assert.equal(resolveSelectedHarmonicOrder(7, square9.terms), 7);
    assert.equal(resolveSelectedHarmonicOrder(7, square3.terms), null);
    assert.equal(resolveSelectedHarmonicOrder(null, square9.terms), null);
  });

  it('preserves harmonic order and selected component across workspace tab switches', () => {
    const initial = createInitialLabWorkspaceTabState(5);
    assert.equal(initial.labWorkspaceTab, 'equation-builder');
    assert.equal(initial.fourierMaxHarmonicOrder, 5);

    const customized = {
      ...initial,
      fourierMaxHarmonicOrder: 19,
      selectedFourierHarmonicOrder: 5,
    };
    const toFourier = updateLabWorkspaceTab(customized, 'fourier-series');
    assert.equal(toFourier.labWorkspaceTab, 'fourier-series');
    assert.equal(toFourier.fourierMaxHarmonicOrder, 19);
    assert.equal(toFourier.selectedFourierHarmonicOrder, 5);

    const backToGen = updateLabWorkspaceTab(toFourier, 'signal-generator');
    assert.equal(backToGen.labWorkspaceTab, 'signal-generator');
    assert.equal(backToGen.fourierMaxHarmonicOrder, 19);
    assert.equal(backToGen.selectedFourierHarmonicOrder, 5);
  });

  it('expands Y-axis bounds to accommodate Gibbs overshoot without clipping', () => {
    const original = [
      { x: 0, y: -1 },
      { x: 1, y: 1 },
    ];
    const approxWithOvershoot = [
      { x: 0, y: -1.18 },
      { x: 1, y: 1.18 },
    ];
    const bounds = calculateFourierYAxisBounds(original, approxWithOvershoot);
    assert.ok(bounds.yMin < -1.18);
    assert.ok(bounds.yMax > 1.18);
  });
});
