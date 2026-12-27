import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateSignalPlotData,
  generateSinePlotData,
  getRecommendedSignalPointCount,
  getRecommendedSinePointCount,
} from './plotData.ts';
import {
  MAX_PLOT_POINTS,
  WAVEFORM_TYPES,
  calculateSignalValue,
  calculateSineValue,
  generateSignalPoints,
  generateSinePoints,
  isWaveformType,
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

describe('Waveform type metadata and sine backwards compatibility', () => {
  it('exposes all five supported waveform types and validates them at runtime', () => {
    assert.deepEqual(WAVEFORM_TYPES, ['sine', 'cosine', 'square', 'triangular', 'sawtooth']);
    for (const type of WAVEFORM_TYPES) {
      assert.equal(isWaveformType(type), true);
    }
    assert.equal(isWaveformType('pulse'), false);
    assert.equal(isWaveformType(''), false);
    assert.equal(isWaveformType(null), false);
    assert.equal(isWaveformType(42), false);
  });

  it('matches calculateSineValue and generateSinePoints identically for sine parameters', () => {
    const sineParams = {
      amplitude: 2.5,
      frequency: 1.5,
      phaseDegrees: 45,
      dcOffset: -0.75,
    };
    const signalParams: SignalParameters = {
      ...sineParams,
      waveformType: 'sine',
    };

    for (const t of [-0.5, 0, 0.1, 0.25, 0.5, 1.33]) {
      assert.equal(
        calculateSignalValue(t, signalParams),
        calculateSineValue(t, sineParams),
      );
    }

    assert.deepEqual(
      generateSignalPoints(signalParams, -0.5, 1.5, 17),
      generateSinePoints(sineParams, -0.5, 1.5, 17),
    );
  });
});

describe('Cosine waveform', () => {
  it('evaluates A * cos(2πft + φ) + D accurately at key cycle positions', () => {
    const params: SignalParameters = {
      waveformType: 'cosine',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 1,
    };

    assertCloseTo(calculateSignalValue(0, params), 3);
    assertCloseTo(calculateSignalValue(0.25, params), 1);
    assertCloseTo(calculateSignalValue(0.5, params), -1);
    assertCloseTo(calculateSignalValue(0.75, params), 1);
    assertCloseTo(calculateSignalValue(1, params), 3);
  });

  it('handles phase shifts and negative times accurately', () => {
    const params: SignalParameters = {
      waveformType: 'cosine',
      amplitude: 1.5,
      frequency: 2,
      phaseDegrees: 90,
      dcOffset: -0.5,
    };

    // cos(2π * 2 * 0 + π/2) = cos(π/2) = 0 -> dcOffset
    assertCloseTo(calculateSignalValue(0, params), -0.5);
    // cos(-π + π/2) = cos(-π/2) = 0 -> dcOffset
    assertCloseTo(calculateSignalValue(-0.25, params), -0.5);
    // cos(π/2 + π/2) = cos(π) = -1 -> -1.5 - 0.5 = -2
    assertCloseTo(calculateSignalValue(0.125, params), -2);
  });
});

describe('Square waveform (50% duty cycle, right-continuous)', () => {
  const baseParams: SignalParameters = {
    waveformType: 'square',
    amplitude: 2,
    frequency: 1,
    phaseDegrees: 0,
    dcOffset: 1,
  };

  it('returns +A+D on [0, 0.5) and -A+D on [0.5, 1) with right-continuous transitions', () => {
    assert.equal(calculateSignalValue(0, baseParams), 3);
    assert.equal(calculateSignalValue(0.25, baseParams), 3);
    assert.equal(calculateSignalValue(0.499999, baseParams), 3);
    assert.equal(calculateSignalValue(0.5, baseParams), -1);
    assert.equal(calculateSignalValue(0.75, baseParams), -1);
    assert.equal(calculateSignalValue(0.999999, baseParams), -1);
    assert.equal(calculateSignalValue(1, baseParams), 3);
  });

  it('normalizes negative times and phase shifts cleanly into [0, 1)', () => {
    // At t = -0.25, u = 0.75 -> low (-A + D = -1)
    assert.equal(calculateSignalValue(-0.25, baseParams), -1);
    // At t = -0.5, u = 0.5 -> low (-A + D = -1)
    assert.equal(calculateSignalValue(-0.5, baseParams), -1);
    // At t = -0.75, u = 0.25 -> high (+A + D = 3)
    assert.equal(calculateSignalValue(-0.75, baseParams), 3);
    // At t = -1, u = 0 -> high (+A + D = 3)
    assert.equal(calculateSignalValue(-1, baseParams), 3);

    const shifted: SignalParameters = {
      ...baseParams,
      phaseDegrees: 180,
    };
    assert.equal(calculateSignalValue(0, shifted), -1);
    assert.equal(calculateSignalValue(0.5, shifted), 3);
  });
});

describe('Triangular waveform', () => {
  const baseParams: SignalParameters = {
    waveformType: 'triangular',
    amplitude: 2,
    frequency: 1,
    phaseDegrees: 0,
    dcOffset: 1,
  };

  it('follows A * (1 - 4 * |u - 0.5|) + D continuously across cycles', () => {
    assertCloseTo(calculateSignalValue(0, baseParams), -1);
    assertCloseTo(calculateSignalValue(0.25, baseParams), 1);
    assertCloseTo(calculateSignalValue(0.5, baseParams), 3);
    assertCloseTo(calculateSignalValue(0.75, baseParams), 1);
    assertCloseTo(calculateSignalValue(1, baseParams), -1);

    // Verify continuity approaching the period boundary from the left
    const justBeforeEnd = calculateSignalValue(1 - 1e-6, baseParams);
    assertCloseTo(justBeforeEnd, -1, 1e-5);
  });

  it('handles negative times and phase shifts cleanly', () => {
    assertCloseTo(calculateSignalValue(-0.25, baseParams), 1);
    assertCloseTo(calculateSignalValue(-0.5, baseParams), 3);

    const shifted: SignalParameters = {
      ...baseParams,
      phaseDegrees: 90,
    };
    // u = 0.25 -> 1 - 4 * 0.25 = 0 -> dcOffset (1)
    assertCloseTo(calculateSignalValue(0, shifted), 1);
    // u = 0.5 -> +A + D (3)
    assertCloseTo(calculateSignalValue(0.25, shifted), 3);
  });
});

describe('Sawtooth waveform (rising, right-continuous reset)', () => {
  const baseParams: SignalParameters = {
    waveformType: 'sawtooth',
    amplitude: 2,
    frequency: 1,
    phaseDegrees: 0,
    dcOffset: 1,
  };

  it('ramps linearly from -A+D up toward +A+D and resets at each integer cycle', () => {
    assertCloseTo(calculateSignalValue(0, baseParams), -1);
    assertCloseTo(calculateSignalValue(0.25, baseParams), 0);
    assertCloseTo(calculateSignalValue(0.5, baseParams), 1);
    assertCloseTo(calculateSignalValue(0.75, baseParams), 2);

    const justBeforeReset = calculateSignalValue(1 - 1e-6, baseParams);
    assertCloseTo(justBeforeReset, 3, 1e-5);

    // Exact period boundary resets right-continuously to -A + D
    assertCloseTo(calculateSignalValue(1, baseParams), -1);
  });

  it('handles negative times and phase shifts cleanly', () => {
    // At t = -0.25, u = 0.75 -> 2 * (0.5) + 1 = 2
    assertCloseTo(calculateSignalValue(-0.25, baseParams), 2);
    // At t = -1, u = 0 -> -1
    assertCloseTo(calculateSignalValue(-1, baseParams), -1);

    const shifted: SignalParameters = {
      ...baseParams,
      phaseDegrees: 180,
    };
    // u = 0.5 -> 2 * 0 + 1 = 1
    assertCloseTo(calculateSignalValue(0, shifted), 1);
    // u = 0 -> -1
    assertCloseTo(calculateSignalValue(0.5, shifted), -1);
  });
});

describe('Common parameters, validation, and numerical robustness', () => {
  it('supports zero amplitude, zero frequency, and negative amplitude across all waveforms', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const zeroAmp: SignalParameters = {
        waveformType,
        amplitude: 0,
        frequency: 3,
        phaseDegrees: 60,
        dcOffset: 2.5,
      };
      assertCloseTo(calculateSignalValue(0.17, zeroAmp), 2.5);

      const zeroFreq: SignalParameters = {
        waveformType,
        amplitude: 2,
        frequency: 0,
        phaseDegrees: 0,
        dcOffset: -1,
      };
      const expectedZeroFreq =
        waveformType === 'sine'
          ? -1
          : waveformType === 'cosine' || waveformType === 'square'
            ? 1
            : -3;
      assertCloseTo(calculateSignalValue(0, zeroFreq), expectedZeroFreq);
      assertCloseTo(calculateSignalValue(5, zeroFreq), expectedZeroFreq);
    }

    // Negative amplitude inverts waveforms around the DC offset
    const negSquare: SignalParameters = {
      waveformType: 'square',
      amplitude: -3,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    assert.equal(calculateSignalValue(0.1, negSquare), -3);
    assert.equal(calculateSignalValue(0.6, negSquare), 3);
  });

  it('throws RangeError for unsupported waveform types and overflowing calculations', () => {
    const invalidWaveform = {
      waveformType: 'exponential' as WaveformType,
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    assert.throws(() => calculateSignalValue(0, invalidWaveform), RangeError);
    assert.throws(() => generateSignalPoints(invalidWaveform, 0, 1, 10), RangeError);

    // Overflow in frequency * time
    assert.throws(
      () =>
        calculateSignalValue(1e308, {
          waveformType: 'square',
          amplitude: 1,
          frequency: 1e10,
          phaseDegrees: 0,
          dcOffset: 0,
        }),
      RangeError,
    );

    // Overflow in final output (amplitude * unit + dcOffset)
    assert.throws(
      () =>
        calculateSignalValue(0, {
          waveformType: 'cosine',
          amplitude: Number.MAX_VALUE,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: Number.MAX_VALUE,
        }),
      RangeError,
    );

    // Avoid intermediate overflow when frequency * time is finite (1e308 * 1e-308 = 1)
    assertCloseTo(
      calculateSignalValue(1e-308, {
        waveformType: 'sine',
        amplitude: 1,
        frequency: 1e308,
        phaseDegrees: 0,
        dcOffset: 0,
      }),
      0,
      1e-12,
    );
  });

  it('handles tiny negative fractional wrap cleanly without yielding u = 1', () => {
    // f * t = -1e-20 rounds totalCycles % 1 + 1 to 1.0 in binary64, which must wrap to u = 0
    const params: SignalParameters = {
      waveformType: 'square',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    assert.equal(calculateSignalValue(-1e-20, params), 1);

    const sawParams: SignalParameters = {
      ...params,
      waveformType: 'sawtooth',
    };
    assert.equal(calculateSignalValue(-1e-20, sawParams), -1);
  });
});

describe('Generic point generation and adaptive plot data', () => {
  it('generates accurate sorted points with exact endpoints across all waveform types', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const params: SignalParameters = {
        waveformType,
        amplitude: 1.5,
        frequency: 2,
        phaseDegrees: 30,
        dcOffset: 0.5,
      };
      const points = generateSignalPoints(params, -0.5, 1.5, 25);

      assert.equal(points.length, 25);
      assert.equal(points[0]?.time, -0.5);
      assert.equal(points[24]?.time, 1.5);

      for (let i = 1; i < points.length; i++) {
        assert.ok((points[i]?.time ?? 0) > (points[i - 1]?.time ?? 0));
      }
      for (const point of points) {
        assert.equal(point.value, calculateSignalValue(point.time, params));
      }
    }
  });

  it('rejects invalid point counts above MAX_PLOT_POINTS', () => {
    assert.throws(
      () =>
        generateSignalPoints(
          {
            waveformType: 'triangular',
            amplitude: 1,
            frequency: 1,
            phaseDegrees: 0,
            dcOffset: 0,
          },
          0,
          1,
          MAX_PLOT_POINTS + 1,
        ),
      RangeError,
    );
  });

  it('produces identical adaptive resolution and points between generic and sine helpers', () => {
    const sineParams = {
      amplitude: 2,
      frequency: 5,
      phaseDegrees: 90,
      dcOffset: 1,
    };
    const range = { startTime: 0, endTime: 2 };
    const widthPx = 640;

    assert.deepEqual(
      getRecommendedSignalPointCount({ ...sineParams, waveformType: 'sine' }, range, widthPx),
      getRecommendedSinePointCount(sineParams, range, widthPx),
    );
    assert.deepEqual(
      generateSignalPlotData({ ...sineParams, waveformType: 'sine' }, range, widthPx),
      generateSinePlotData(sineParams, range, widthPx),
    );

    // Works identically for non-sinusoidal waveforms and rejects invalid types
    const squarePlot = generateSignalPlotData(
      { ...sineParams, waveformType: 'square' },
      range,
      widthPx,
    );
    assert.equal(squarePlot.points.length, squarePlot.resolution.pointCount);
    assert.equal(squarePlot.points[0]?.time, 0);
    assert.equal(squarePlot.points[squarePlot.points.length - 1]?.time, 2);

    assert.throws(
      () =>
        getRecommendedSignalPointCount(
          { ...sineParams, waveformType: 'chirp' as WaveformType },
          range,
          widthPx,
        ),
      RangeError,
    );
  });
});
