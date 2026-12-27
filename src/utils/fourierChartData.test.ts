import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getFourierSeriesTerms } from '../logic/fourierSeries.ts';
import type { SignalParameters } from '../logic/waveforms.ts';
import {
  MAX_FOURIER_PLOT_POINTS,
  assembleFourierComparisonData,
  buildFourierApproximationChartPoints,
  buildFourierOriginalChartPoints,
  generateSingleHarmonicPoints,
  getRecommendedFourierPointCount,
} from './fourierChartData.ts';

describe('Harmonic-aware Fourier plotting resolution', () => {
  it('scales point count with highest included harmonic frequency and caps at 3000', () => {
    const range = { startTime: 0, endTime: 2 };
    const lowRes = getRecommendedFourierPointCount(1, range, 600);
    const highRes = getRecommendedFourierPointCount(20, range, 600);

    assert.equal(lowRes.resolutionLimited, false);
    assert.equal(highRes.resolutionLimited, false);
    assert.ok(highRes.pointCount > lowRes.pointCount);

    const capped = getRecommendedFourierPointCount(500, { startTime: 0, endTime: 10 }, 800);
    assert.equal(capped.pointCount, MAX_FOURIER_PLOT_POINTS);
    assert.equal(capped.resolutionLimited, true);
  });

  it('validates invalid widths, frequencies, and inverted time ranges', () => {
    assert.throws(() => getRecommendedFourierPointCount(-1, { startTime: 0, endTime: 1 }, 600), RangeError);
    assert.throws(() => getRecommendedFourierPointCount(1, { startTime: 2, endTime: 1 }, 600), RangeError);
    assert.throws(() => getRecommendedFourierPointCount(1, { startTime: 0, endTime: 1 }, 0), RangeError);
  });
});

describe('Original vs. Fourier chart data conversion and discontinuity separation', () => {
  it('preserves vertical discontinuity pairs for ideal square wave while keeping Fourier curve strictly ascending', () => {
    const params: SignalParameters = {
      waveformType: 'square',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0.5,
    };
    const range = { startTime: 0, endTime: 2 };
    const original = buildFourierOriginalChartPoints(params, range, 700);

    // Ideal square wave should contain duplicate x timestamps at half-cycle jumps.
    let hasDuplicateX = false;
    for (let i = 1; i < original.points.length; i++) {
      if (original.points[i]!.x === original.points[i - 1]!.x) {
        hasDuplicateX = true;
        break;
      }
    }
    assert.equal(hasDuplicateX, true);

    // Smooth Fourier partial sum must NEVER have discontinuity-injected duplicate timestamps.
    const series = getFourierSeriesTerms(params, 9);
    const approx = buildFourierApproximationChartPoints(series, range, 700);
    for (let i = 1; i < approx.points.length; i++) {
      assert.ok(approx.points[i]!.x > approx.points[i - 1]!.x);
    }

    const comparison = assembleFourierComparisonData(original.points, approx.points, range);
    assert.equal(comparison.isNormalizedSafe, false);
    assert.equal(comparison.xMin, 0);
    assert.equal(comparison.xMax, 2);
  });

  it('generates optional single harmonic points directly from stored Fourier coefficients', () => {
    const series = getFourierSeriesTerms(
      { waveformType: 'square', amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      5,
    );
    const third = series.terms.find((t) => t.order === 3)!;
    const points = generateSingleHarmonicPoints(third, { startTime: 0, endTime: 1 }, 101);

    assert.equal(points.length, 101);
    assert.equal(points[0]!.x, 0);
    assert.equal(points[100]!.x, 1);
    // For square wave at phi=0, b3 = 4 / (3π), a3 = 0 -> at t = 1/12, sin(2π*3/12) = sin(π/2) = 1.
    const quarterCycle = generateSingleHarmonicPoints(third, { startTime: 0, endTime: 1 / 12 }, 2);
    assert.ok(Math.abs(quarterCycle[1]!.y - 4 / (3 * Math.PI)) < 1e-12);
  });

  it('handles zero-frequency constant signals safely across both datasets', () => {
    const params: SignalParameters = {
      waveformType: 'sawtooth',
      amplitude: 2,
      frequency: 0,
      phaseDegrees: 0,
      dcOffset: 1,
    };
    const range = { startTime: -1, endTime: 1 };
    const original = buildFourierOriginalChartPoints(params, range, 600);
    const series = getFourierSeriesTerms(params, 5);
    const approx = buildFourierApproximationChartPoints(series, range, 600);

    assert.equal(approx.highestHarmonicFrequencyHz, 0);
    for (const pt of approx.points) {
      assert.equal(pt.y, -1); // 2*(2*0 - 1) + 1 = -1 matching waveforms.ts at t = 0
    }
    const comparison = assembleFourierComparisonData(original.points, approx.points, range);
    assert.equal(comparison.isNormalizedSafe, false);
    assert.ok(Number.isFinite(comparison.yMin) && Number.isFinite(comparison.yMax));
  });
});
