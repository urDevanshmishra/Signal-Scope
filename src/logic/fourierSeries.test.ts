import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_FOURIER_HARMONIC_ORDER,
  MAX_FOURIER_HARMONIC_ORDER,
  MIN_FOURIER_HARMONIC_ORDER,
  calculateFourierSeriesValue,
  generateFourierSeriesPoints,
  getFourierSeriesComponentAmplitude,
  getFourierSeriesComponentPhase,
  getFourierSeriesTerms,
  type FourierSeriesData,
} from './fourierSeries.ts';
import {
  MAX_PLOT_POINTS,
  WAVEFORM_TYPES,
  calculateSignalValue,
  type SignalParameters,
  type WaveformType,
} from './waveforms.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-12): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

function computeRmsError(
  parameters: SignalParameters,
  series: FourierSeriesData,
  startTime: number,
  endTime: number,
  sampleCount: number,
): number {
  let sumSq = 0;
  for (let i = 0; i < sampleCount; i++) {
    const t = startTime + ((i + 0.5) / sampleCount) * (endTime - startTime);
    const exact = calculateSignalValue(t, parameters);
    const approx = calculateFourierSeriesValue(t, series);
    const err = exact - approx;
    sumSq += err * err;
  }
  return Math.sqrt(sumSq / sampleCount);
}

describe('Fourier Series constants and component helpers', () => {
  it('exposes finalized harmonic order bounds and default', () => {
    assert.equal(MIN_FOURIER_HARMONIC_ORDER, 1);
    assert.equal(DEFAULT_FOURIER_HARMONIC_ORDER, 5);
    assert.equal(MAX_FOURIER_HARMONIC_ORDER, 50);
  });

  it('computes component amplitude accurately and avoids intermediate overflow', () => {
    assertCloseTo(getFourierSeriesComponentAmplitude(3, 4), 5);
    assertCloseTo(getFourierSeriesComponentAmplitude(-3, -4), 5);
    assert.equal(getFourierSeriesComponentAmplitude(0, 0), 0);
    assertCloseTo(getFourierSeriesComponentAmplitude(1e160, 0), 1e160, 1e148);
  });

  it('computes component phase with consistent atan2(-b, a) degree convention', () => {
    assert.equal(getFourierSeriesComponentPhase(0, 0), 0);
    assertCloseTo(getFourierSeriesComponentPhase(1, 0), 0);
    assertCloseTo(getFourierSeriesComponentPhase(0, 1), -90);
    assertCloseTo(getFourierSeriesComponentPhase(0, -1), 90);
    assertCloseTo(getFourierSeriesComponentPhase(-1, 0), 180);
    assertCloseTo(getFourierSeriesComponentPhase(1, -1), 45);
    assertCloseTo(getFourierSeriesComponentPhase(1, 1), -45);
  });
});

describe('Waveform coefficient patterns, signs, and harmonic frequencies', () => {
  it('returns only fundamental term for sine and cosine with exact coefficients', () => {
    const sine = getFourierSeriesTerms(
      { waveformType: 'sine', amplitude: 2.5, frequency: 3, phaseDegrees: 0, dcOffset: 1 },
      MAX_FOURIER_HARMONIC_ORDER,
    );
    assert.equal(sine.dcComponent, 1);
    assert.equal(sine.hasOscillatingFundamental, true);
    assert.equal(sine.terms.length, 1);
    assert.equal(sine.terms[0]!.order, 1);
    assert.equal(sine.terms[0]!.frequencyHz, 3);
    assertCloseTo(sine.terms[0]!.cosineCoefficient, 0);
    assertCloseTo(sine.terms[0]!.sineCoefficient, 2.5);
    assertCloseTo(sine.terms[0]!.amplitude, 2.5);
    assertCloseTo(sine.terms[0]!.phaseDegrees, -90);

    const cosine = getFourierSeriesTerms(
      { waveformType: 'cosine', amplitude: 2.5, frequency: 3, phaseDegrees: 0, dcOffset: -0.5 },
      MAX_FOURIER_HARMONIC_ORDER,
    );
    assert.equal(cosine.dcComponent, -0.5);
    assert.equal(cosine.terms.length, 1);
    assert.equal(cosine.terms[0]!.order, 1);
    assert.equal(cosine.terms[0]!.frequencyHz, 3);
    assertCloseTo(cosine.terms[0]!.cosineCoefficient, 2.5);
    assertCloseTo(cosine.terms[0]!.sineCoefficient, 0);
    assertCloseTo(cosine.terms[0]!.amplitude, 2.5);
    assertCloseTo(cosine.terms[0]!.phaseDegrees, 0);
  });

  it('returns only odd harmonics with +4A/(nπ) sine coefficients for square wave', () => {
    const amplitude = 2;
    const frequency = 1.5;
    const series = getFourierSeriesTerms(
      { waveformType: 'square', amplitude, frequency, phaseDegrees: 0, dcOffset: 0 },
      9,
    );
    assert.deepEqual(
      series.terms.map((t) => t.order),
      [1, 3, 5, 7, 9],
    );
    for (const term of series.terms) {
      assertCloseTo(term.frequencyHz, term.order * frequency);
      assertCloseTo(term.cosineCoefficient, 0);
      assertCloseTo(term.sineCoefficient, (4 * amplitude) / (term.order * Math.PI));
      assertCloseTo(term.amplitude, (4 * amplitude) / (term.order * Math.PI));
      assertCloseTo(term.phaseDegrees, -90);
    }
  });

  it('returns only odd harmonics with -8A/(n²π²) cosine coefficients for triangular wave', () => {
    const amplitude = 3;
    const frequency = 2;
    const series = getFourierSeriesTerms(
      { waveformType: 'triangular', amplitude, frequency, phaseDegrees: 0, dcOffset: 0 },
      9,
    );
    assert.deepEqual(
      series.terms.map((t) => t.order),
      [1, 3, 5, 7, 9],
    );
    for (const term of series.terms) {
      const expectedAlpha = (-8 * amplitude) / (term.order * term.order * Math.PI * Math.PI);
      assertCloseTo(term.frequencyHz, term.order * frequency);
      assertCloseTo(term.cosineCoefficient, expectedAlpha);
      assertCloseTo(term.sineCoefficient, 0);
      assertCloseTo(term.amplitude, Math.abs(expectedAlpha));
      assertCloseTo(term.phaseDegrees, 180);
    }
  });

  it('returns all integer harmonics with -2A/(nπ) sine coefficients for rising sawtooth', () => {
    const amplitude = 2;
    const frequency = 4;
    const series = getFourierSeriesTerms(
      { waveformType: 'sawtooth', amplitude, frequency, phaseDegrees: 0, dcOffset: 0 },
      8,
    );
    assert.deepEqual(
      series.terms.map((t) => t.order),
      [1, 2, 3, 4, 5, 6, 7, 8],
    );
    for (const term of series.terms) {
      const expectedBeta = (-2 * amplitude) / (term.order * Math.PI);
      assertCloseTo(term.frequencyHz, term.order * frequency);
      assertCloseTo(term.cosineCoefficient, 0);
      assertCloseTo(term.sineCoefficient, expectedBeta);
      assertCloseTo(term.amplitude, Math.abs(expectedBeta));
      assertCloseTo(term.phaseDegrees, 90);
    }
  });

  it('inverts coefficient signs cleanly when amplitude is negative', () => {
    const squareNeg = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: -1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      5,
    );
    assertCloseTo(squareNeg.terms[0]!.sineCoefficient, -4 / Math.PI);
    assertCloseTo(squareNeg.terms[0]!.amplitude, 4 / Math.PI);
    assertCloseTo(squareNeg.terms[0]!.phaseDegrees, 90);

    const triNeg = getFourierSeriesTerms(
      { waveformType: 'triangular', amplitude: -1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      5,
    );
    assertCloseTo(triNeg.terms[0]!.cosineCoefficient, 8 / (Math.PI * Math.PI));
    assertCloseTo(triNeg.terms[0]!.phaseDegrees, 0);
  });
});

describe('Phase transformations (0°, 90°, 180°, 270°) and time symmetry', () => {
  const testPhases = [0, 90, 180, 270];

  it('transforms a_n and b_n accurately while preserving harmonic amplitude across phases', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const refSeries = getFourierSeriesTerms(
        { waveformType, amplitude: 2, frequency: 1.5, phaseDegrees: 0, dcOffset: 0 },
        7,
      );

      for (const phaseDegrees of testPhases) {
        const phi = (phaseDegrees * Math.PI) / 180;
        const shiftedSeries = getFourierSeriesTerms(
          { waveformType, amplitude: 2, frequency: 1.5, phaseDegrees, dcOffset: 0 },
          7,
        );

        assert.equal(shiftedSeries.terms.length, refSeries.terms.length);
        for (let i = 0; i < refSeries.terms.length; i++) {
          const ref = refSeries.terms[i]!;
          const shifted = shiftedSeries.terms[i]!;
          const nPhi = ref.order * phi;
          const expectedA = ref.cosineCoefficient * Math.cos(nPhi) + ref.sineCoefficient * Math.sin(nPhi);
          const expectedB = -ref.cosineCoefficient * Math.sin(nPhi) + ref.sineCoefficient * Math.cos(nPhi);

          assert.equal(shifted.order, ref.order);
          assertCloseTo(shifted.cosineCoefficient, expectedA);
          assertCloseTo(shifted.sineCoefficient, expectedB);
          assertCloseTo(shifted.amplitude, ref.amplitude);
        }
      }
    }
  });

  it('matches sine and cosine identically at order 1 for all phases and negative/positive times', () => {
    const times = [-2.37, -1, -0.5, -0.125, 0, 0.125, 0.33, 0.5, 1.75, 3.1];
    for (const waveformType of ['sine', 'cosine'] as const) {
      for (const phaseDegrees of testPhases) {
        const params: SignalParameters = {
          waveformType,
          amplitude: 2.2,
          frequency: 1.8,
          phaseDegrees,
          dcOffset: -0.75,
        };
        const series = getFourierSeriesTerms(params, 1);
        assert.equal(series.terms.length, 1);

        for (const t of times) {
          assertCloseTo(
            calculateFourierSeriesValue(t, series),
            calculateSignalValue(t, params),
          );
        }
      }
    }
  });

  it('matches phase-shifted square, triangular, and sawtooth signals across positive and negative time', () => {
    const sampleTimes = [-1.37, -0.82, -0.37, -0.13, 0.13, 0.37, 0.63, 1.13];
    for (const waveformType of ['square', 'triangular', 'sawtooth'] as const) {
      for (const phaseDegrees of [0, 90, 180, 270]) {
        const params: SignalParameters = {
          waveformType,
          amplitude: 1.5,
          frequency: 1,
          phaseDegrees,
          dcOffset: 0.5,
        };
        const series = getFourierSeriesTerms(params, MAX_FOURIER_HARMONIC_ORDER);
        const tolerance = waveformType === 'triangular' ? 0.01 : 0.08;
        for (const t of sampleTimes) {
          assertCloseTo(
            calculateFourierSeriesValue(t, series),
            calculateSignalValue(t, params),
            tolerance,
          );
        }
      }
    }
  });
});

describe('Approximation convergence, discontinuity midpoints, and DC offsets', () => {
  it('converges monotonically as harmonic order increases for square, triangular, and sawtooth', () => {
    const orders = [1, 3, 5, 15, 50];
    for (const waveformType of ['square', 'triangular', 'sawtooth'] as const) {
      const params: SignalParameters = {
        waveformType,
        amplitude: 2,
        frequency: 1,
        phaseDegrees: 35,
        dcOffset: -1.25,
      };
      const errors = orders.map((order) =>
        computeRmsError(params, getFourierSeriesTerms(params, order), -1, 1, 2000),
      );
      for (let i = 1; i < errors.length; i++) {
        assert.ok(
          errors[i]! < errors[i - 1]!,
          `Expected ${waveformType} RMS error at N=${orders[i]} (${errors[i]}) to be less than N=${orders[i - 1]} (${errors[i - 1]})`,
        );
      }
      // Triangular decays as 1/n², so N=50 should be extremely tight.
      if (waveformType === 'triangular') {
        assert.ok(errors[errors.length - 1]! < 0.002);
      }
    }
  });

  it('converges to the exact left/right limit midpoint at discontinuities instead of the right-continuous value', () => {
    const dcOffset = 1.5;
    const squareParams: SignalParameters = {
      waveformType: 'square',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset,
    };
    const squareSeries = getFourierSeriesTerms(squareParams, MAX_FOURIER_HARMONIC_ORDER);
    // Original waveforms.ts returns +3.5 at t=0 and -0.5 at t=0.5; Fourier midpoint is 1.5 (DC offset).
    assert.equal(calculateSignalValue(0, squareParams), 3.5);
    assert.equal(calculateSignalValue(0.5, squareParams), -0.5);
    assertCloseTo(calculateFourierSeriesValue(0, squareSeries), dcOffset);
    assertCloseTo(calculateFourierSeriesValue(0.5, squareSeries), dcOffset);
    assertCloseTo(calculateFourierSeriesValue(-0.5, squareSeries), dcOffset);

    const sawParams: SignalParameters = {
      waveformType: 'sawtooth',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: -0.75,
    };
    const sawSeries = getFourierSeriesTerms(sawParams, MAX_FOURIER_HARMONIC_ORDER);
    // Original waveforms.ts resets to -2.75 at integer t; Fourier midpoint is -0.75.
    assert.equal(calculateSignalValue(0, sawParams), -2.75);
    assertCloseTo(calculateFourierSeriesValue(0, sawSeries), -0.75);
    assertCloseTo(calculateFourierSeriesValue(1, sawSeries), -0.75);
    assertCloseTo(calculateFourierSeriesValue(-1, sawSeries), -0.75);

    // Phase-shifted square wave (90° shifts discontinuity to t = 0.25, 0.75)
    const shiftedSquare = getFourierSeriesTerms(
      { ...squareParams, phaseDegrees: 90 },
      MAX_FOURIER_HARMONIC_ORDER,
    );
    assertCloseTo(calculateFourierSeriesValue(0.25, shiftedSquare), dcOffset);
    assertCloseTo(calculateFourierSeriesValue(0.75, shiftedSquare), dcOffset);
  });

  it('shifts the entire Fourier approximation vertically by the DC offset', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const zeroDc = getFourierSeriesTerms(
        { waveformType, amplitude: 1.5, frequency: 2, phaseDegrees: 40, dcOffset: 0 },
        7,
      );
      const withDc = getFourierSeriesTerms(
        { waveformType, amplitude: 1.5, frequency: 2, phaseDegrees: 40, dcOffset: 3.25 },
        7,
      );
      assert.equal(withDc.dcComponent, 3.25);
      for (const t of [-0.4, 0, 0.13, 0.67]) {
        assertCloseTo(
          calculateFourierSeriesValue(t, withDc) - calculateFourierSeriesValue(t, zeroDc),
          3.25,
        );
      }
    }
  });
});

describe('Zero frequency, zero amplitude, validation, and generated points', () => {
  it('handles zero frequency identically to waveforms.ts across all five waveform types', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      for (const phaseDegrees of [0, 90, 180]) {
        const params: SignalParameters = {
          waveformType,
          amplitude: 2,
          frequency: 0,
          phaseDegrees,
          dcOffset: -1,
        };
        const expectedConstant = calculateSignalValue(0, params);
        const series = getFourierSeriesTerms(params, DEFAULT_FOURIER_HARMONIC_ORDER);

        assert.equal(series.fundamentalFrequencyHz, 0);
        assert.equal(series.hasOscillatingFundamental, false);
        assert.deepEqual(series.terms, []);
        assert.equal(series.dcComponent, expectedConstant);
        assert.equal(calculateFourierSeriesValue(-3.5, series), expectedConstant);
        assert.equal(calculateFourierSeriesValue(0, series), expectedConstant);
        assert.equal(calculateFourierSeriesValue(4.2, series), expectedConstant);
      }
    }
  });

  it('handles zero amplitude with no oscillating terms and constant DC output', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const series = getFourierSeriesTerms(
        { waveformType, amplitude: 0, frequency: 5, phaseDegrees: 60, dcOffset: 2.5 },
        10,
      );
      assert.equal(series.hasOscillatingFundamental, false);
      assert.deepEqual(series.terms, []);
      assert.equal(series.dcComponent, 2.5);
      assert.equal(calculateFourierSeriesValue(0.37, series), 2.5);
    }
  });

  it('validates harmonic order bounds, integer constraint, and non-finite/invalid inputs', () => {
    const validParams: SignalParameters = {
      waveformType: 'square',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };

    assert.throws(() => getFourierSeriesTerms(validParams, 0), RangeError);
    assert.throws(() => getFourierSeriesTerms(validParams, -3), RangeError);
    assert.throws(() => getFourierSeriesTerms(validParams, MAX_FOURIER_HARMONIC_ORDER + 1), RangeError);
    assert.throws(() => getFourierSeriesTerms(validParams, 2.5), RangeError);
    assert.throws(() => getFourierSeriesTerms(validParams, Number.NaN), RangeError);
    assert.throws(() => getFourierSeriesTerms(validParams, Number.POSITIVE_INFINITY), RangeError);

    assert.throws(
      () => getFourierSeriesTerms({ ...validParams, waveformType: 'chirp' as WaveformType }, 5),
      RangeError,
    );
    assert.throws(() => getFourierSeriesTerms({ ...validParams, amplitude: Number.NaN }, 5), RangeError);
    assert.throws(() => getFourierSeriesTerms({ ...validParams, frequency: -1 }, 5), RangeError);
    assert.throws(() => getFourierSeriesTerms({ ...validParams, frequency: Number.POSITIVE_INFINITY }, 5), RangeError);
    assert.throws(() => getFourierSeriesTerms({ ...validParams, phaseDegrees: Number.NaN }, 5), RangeError);
    assert.throws(() => getFourierSeriesTerms({ ...validParams, dcOffset: Number.NEGATIVE_INFINITY }, 5), RangeError);

    assert.throws(() => getFourierSeriesComponentAmplitude(Number.NaN, 1), RangeError);
    assert.throws(() => getFourierSeriesComponentPhase(1, Number.POSITIVE_INFINITY), RangeError);

    const validSeries = getFourierSeriesTerms(validParams, 5);
    assert.throws(() => calculateFourierSeriesValue(Number.NaN, validSeries), RangeError);
    assert.throws(() => calculateFourierSeriesValue(1e308, validSeries), RangeError);
    assert.throws(() => generateFourierSeriesPoints(validSeries, { startTime: 2, endTime: 1 }, 10), RangeError);
    assert.throws(() => generateFourierSeriesPoints(validSeries, { startTime: 0, endTime: 1 }, 1), RangeError);
    assert.throws(() => generateFourierSeriesPoints(validSeries, { startTime: 0, endTime: 1 }, 10.5), RangeError);
    assert.throws(
      () => generateFourierSeriesPoints(validSeries, { startTime: 0, endTime: 1 }, MAX_PLOT_POINTS + 1),
      RangeError,
    );
  });

  it('generates finite, strictly ordered points with exact endpoints and matching values', () => {
    const series = getFourierSeriesTerms(
      { waveformType: 'sawtooth', amplitude: 1.5, frequency: 2, phaseDegrees: 45, dcOffset: -0.5 },
      DEFAULT_FOURIER_HARMONIC_ORDER,
    );
    const points = generateFourierSeriesPoints(series, { startTime: -0.5, endTime: 1.5 }, 101);

    assert.equal(points.length, 101);
    assert.equal(points[0]!.time, -0.5);
    assert.equal(points[100]!.time, 1.5);

    for (let i = 0; i < points.length; i++) {
      assert.ok(Number.isFinite(points[i]!.time));
      assert.ok(Number.isFinite(points[i]!.value));
      assert.equal(points[i]!.value, calculateFourierSeriesValue(points[i]!.time, series));
      if (i > 0) {
        assert.ok(points[i]!.time > points[i - 1]!.time);
      }
    }

    // Degenerate zero-duration range still returns MIN_PLOT_POINTS valid entries.
    const singleTimePoints = generateFourierSeriesPoints(series, { startTime: 0.25, endTime: 0.25 }, 2);
    assert.equal(singleTimePoints.length, 2);
    assert.equal(singleTimePoints[0]!.time, 0.25);
    assert.equal(singleTimePoints[1]!.time, 0.25);
    assert.equal(singleTimePoints[0]!.value, singleTimePoints[1]!.value);
  });

  it('preserves bit-exact numerical equivalence and upfront validation after removing inner-loop validation', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      for (const maxHarmonicOrder of [MIN_FOURIER_HARMONIC_ORDER, DEFAULT_FOURIER_HARMONIC_ORDER, MAX_FOURIER_HARMONIC_ORDER]) {
        const series = getFourierSeriesTerms(
          { waveformType, amplitude: 2.25, frequency: 1.7, phaseDegrees: 33, dcOffset: 0.4 },
          maxHarmonicOrder,
        );
        const points = generateFourierSeriesPoints(series, { startTime: -1.25, endTime: 1.75 }, 65);
        for (const pt of points) {
          assert.equal(pt.value, calculateFourierSeriesValue(pt.time, series));
        }
      }
    }

    const baseSeries = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      5,
    );

    const corruptedOrder: FourierSeriesData = {
      ...baseSeries,
      terms: [
        baseSeries.terms[0]!,
        { ...baseSeries.terms[1]!, order: 1 },
      ],
    };
    assert.throws(
      () => generateFourierSeriesPoints(corruptedOrder, { startTime: 0, endTime: 1 }, 10),
      RangeError,
    );

    const corruptedCoeff: FourierSeriesData = {
      ...baseSeries,
      terms: [{ ...baseSeries.terms[0]!, cosineCoefficient: Number.NaN }],
    };
    assert.throws(
      () => generateFourierSeriesPoints(corruptedCoeff, { startTime: 0, endTime: 1 }, 10),
      RangeError,
    );
  });
});

