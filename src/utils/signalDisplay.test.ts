import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateSignalPlotData } from '../logic/plotData.ts';
import { WAVEFORM_TYPES, type SignalParameters, type WaveformType } from '../logic/waveforms.ts';
import {
  DEFAULT_SIGNAL_PARAMETERS,
  GENERAL_SIGNAL_EQUATIONS,
  areDefaultNumericParameters,
  formatSubstitutedSignalEquation,
  getSignalProperties,
  getWaveformContinuityLabel,
  getWaveformDescription,
  getWaveformDisplayName,
  getWaveformShortLabel,
  resetSignalNumericParameters,
} from './signalDisplay.ts';
import {
  MAX_TRANSITION_EVENTS,
  convertPlotDataToChartPoints,
  convertSignalPlotDataToChartPoints,
} from './chartData.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-10): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

describe('Waveform display metadata and reset behavior', () => {
  it('provides display names, short labels, descriptions, continuity, and equations for all five waveforms', () => {
    for (const type of WAVEFORM_TYPES) {
      assert.ok(getWaveformDisplayName(type).length > 0);
      assert.ok(getWaveformShortLabel(type).length > 0);
      assert.ok(getWaveformDescription(type).length > 0);
      assert.ok(getWaveformContinuityLabel(type).length > 0);
      assert.ok(GENERAL_SIGNAL_EQUATIONS[type].includes('x(t) ='));
    }

    assert.equal(getWaveformDisplayName('sine'), 'Sine Wave');
    assert.equal(getWaveformDisplayName('cosine'), 'Cosine Wave');
    assert.equal(getWaveformDisplayName('square'), 'Square Wave');
    assert.equal(getWaveformDisplayName('triangular'), 'Triangular Wave');
    assert.equal(getWaveformDisplayName('sawtooth'), 'Sawtooth Wave');
  });

  it('resets numeric parameters while preserving the selected waveformType', () => {
    const resetSquare = resetSignalNumericParameters('square');
    assert.deepEqual(resetSquare, {
      waveformType: 'square',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.equal(areDefaultNumericParameters(resetSquare), true);
    assert.equal(areDefaultNumericParameters({ ...resetSquare, amplitude: 2 }), false);

    assert.equal(DEFAULT_SIGNAL_PARAMETERS.waveformType, 'sine');
    assert.equal(areDefaultNumericParameters(DEFAULT_SIGNAL_PARAMETERS), true);
  });

  it('rejects invalid waveform types across display helpers', () => {
    const bad = 'pulse' as WaveformType;
    assert.throws(() => getWaveformDisplayName(bad), RangeError);
    assert.throws(() => getWaveformShortLabel(bad), RangeError);
    assert.throws(() => getWaveformDescription(bad), RangeError);
    assert.throws(() => getWaveformContinuityLabel(bad), RangeError);
    assert.throws(() => resetSignalNumericParameters(bad), RangeError);
    assert.throws(
      () =>
        formatSubstitutedSignalEquation({
          waveformType: bad,
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
    assert.throws(
      () =>
        getSignalProperties({
          waveformType: bad,
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        }),
      RangeError,
    );
  });
});

describe('formatSubstitutedSignalEquation', () => {
  it('formats sine and cosine equations using radian phase values', () => {
    assert.equal(
      formatSubstitutedSignalEquation({
        waveformType: 'sine',
        amplitude: 2,
        frequency: 1.5,
        phaseDegrees: 90,
        dcOffset: 1,
      }),
      'x(t) = 2 sin(2π × 1.5t + π/2) + 1',
    );
    assert.equal(
      formatSubstitutedSignalEquation({
        waveformType: 'cosine',
        amplitude: 1.5,
        frequency: 2,
        phaseDegrees: -45,
        dcOffset: -0.5,
      }),
      'x(t) = 1.5 cos(2π × 2t - π/4) - 0.5',
    );
  });

  it('formats square, triangular, and sawtooth equations with normalized cycle u and clean signs', () => {
    assert.equal(
      formatSubstitutedSignalEquation({
        waveformType: 'square',
        amplitude: 2,
        frequency: 1,
        phaseDegrees: 90,
        dcOffset: 1,
      }),
      'x(t) = 3 (0 ≤ u < 0.5), -1 (0.5 ≤ u < 1),  u = frac(1t + 0.25)',
    );
    assert.equal(
      formatSubstitutedSignalEquation({
        waveformType: 'triangular',
        amplitude: 2,
        frequency: 1.5,
        phaseDegrees: 0,
        dcOffset: -1,
      }),
      'x(t) = 2(1 - 4|u - 0.5|) - 1,  u = frac(1.5t)',
    );
    assert.equal(
      formatSubstitutedSignalEquation({
        waveformType: 'sawtooth',
        amplitude: 1,
        frequency: 2,
        phaseDegrees: -45,
        dcOffset: 0,
      }),
      'x(t) = 1(2u - 1),  u = frac(2t - 0.125)',
    );
  });
});

describe('getSignalProperties (generalized)', () => {
  it('reports accurate continuity, period, and duty cycle for periodic waveforms', () => {
    const squareProps = getSignalProperties({
      waveformType: 'square',
      amplitude: 2,
      frequency: 2,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.equal(squareProps.waveformLabel, 'Square Wave');
    assert.equal(squareProps.signalType, 'Continuous-time periodic signal');
    assert.equal(squareProps.continuity, 'Discontinuous');
    assert.equal(squareProps.dutyCycleLabel, '50%');
    assert.equal(squareProps.fundamentalPeriodSeconds, 0.5);
    assert.equal(squareProps.fundamentalPeriodLabel, 'T = 0.5 s');

    const triProps = getSignalProperties({
      waveformType: 'triangular',
      amplitude: 1,
      frequency: 4,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.equal(triProps.continuity, 'Continuous, piecewise linear');
    assert.equal(triProps.dutyCycleLabel, null);
    assert.equal(triProps.fundamentalPeriodLabel, 'T = 0.25 s');

    const sawProps = getSignalProperties({
      waveformType: 'sawtooth',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    });
    assert.equal(sawProps.continuity, 'Discontinuous');
    assert.equal(sawProps.dutyCycleLabel, null);
  });

  it('classifies zero-amplitude and zero-frequency signals as constant and continuous', () => {
    const zeroAmpSquare = getSignalProperties({
      waveformType: 'square',
      amplitude: 0,
      frequency: 5,
      phaseDegrees: 0,
      dcOffset: 2,
    });
    assert.equal(zeroAmpSquare.isConstant, true);
    assert.equal(zeroAmpSquare.signalType, 'Constant signal');
    assert.equal(zeroAmpSquare.continuity, 'Continuous');
    assert.equal(zeroAmpSquare.fundamentalPeriodSeconds, null);
    assert.equal(zeroAmpSquare.fundamentalPeriodLabel, 'Not uniquely defined');

    const zeroFreqSaw = getSignalProperties({
      waveformType: 'sawtooth',
      amplitude: 3,
      frequency: 0,
      phaseDegrees: 0,
      dcOffset: 1,
    });
    assert.equal(zeroFreqSaw.isConstant, true);
    assert.equal(zeroFreqSaw.fundamentalPeriodLabel, 'Not uniquely defined');
  });
});

describe('convertSignalPlotDataToChartPoints (discontinuity-aware)', () => {
  it('keeps sine and cosine outputs identical to convertPlotDataToChartPoints', () => {
    for (const waveformType of ['sine', 'cosine'] as const) {
      const params: SignalParameters = {
        waveformType,
        amplitude: 2,
        frequency: 1.5,
        phaseDegrees: 30,
        dcOffset: 0.5,
      };
      const plotData = generateSignalPlotData(params, { startTime: 0, endTime: 2 }, 320);
      assert.deepEqual(
        convertSignalPlotDataToChartPoints(plotData, params),
        convertPlotDataToChartPoints(plotData),
      );
    }
  });

  it('inserts ordered vertical transition pairs for square wave at half and full cycles', () => {
    const params: SignalParameters = {
      waveformType: 'square',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    const plotData = generateSignalPlotData(params, { startTime: 0, endTime: 2 }, 300);
    const converted = convertSignalPlotDataToChartPoints(plotData, params);

    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, false);

    // At t = 0, starts directly at right-continuous +1 (no left-edge spike)
    assert.equal(converted.points[0]?.x, 0);
    assert.equal(converted.points[0]?.y, 1);

    // Check exact transition pair ordering at t = 0.5, 1.0, 1.5, 2.0
    const findPairAt = (targetTime: number) =>
      converted.points.filter((p) => Math.abs(p.x - targetTime) < 1e-12);

    assert.deepEqual(findPairAt(0.5), [
      { x: 0.5, y: 1 },
      { x: 0.5, y: -1 },
    ]);
    assert.deepEqual(findPairAt(1), [
      { x: 1, y: -1 },
      { x: 1, y: 1 },
    ]);
    assert.deepEqual(findPairAt(1.5), [
      { x: 1.5, y: 1 },
      { x: 1.5, y: -1 },
    ]);
    assert.deepEqual(findPairAt(2), [
      { x: 2, y: -1 },
      { x: 2, y: 1 },
    ]);

    // Verify no segment jumps diagonally across a discontinuity (every amplitude jump occurs at identical x)
    for (let i = 1; i < converted.points.length; i++) {
      const prev = converted.points[i - 1]!;
      const curr = converted.points[i]!;
      assert.ok(curr.x >= prev.x, 'Points must be sorted ascending');
      if (Math.abs(curr.y - prev.y) > 1e-9) {
        assert.equal(curr.x, prev.x, 'Square-wave jump must be strictly vertical');
      }
    }
  });

  it('handles phase-shifted and negative-time square-wave transitions accurately', () => {
    const params: SignalParameters = {
      waveformType: 'square',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 90,
      dcOffset: 1,
    };
    const plotData = generateSignalPlotData(params, { startTime: -1, endTime: 1 }, 200);
    const converted = convertSignalPlotDataToChartPoints(plotData, params);

    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, false);

    // At f=1, phase=90 deg (0.25 cycle): odd k=1 -> t=0.25 (+3 then -1), even k=0 -> t=-0.25 (-1 then +3)
    const atNegQuarter = converted.points.filter((p) => Math.abs(p.x - -0.25) < 1e-12);
    const atPosQuarter = converted.points.filter((p) => Math.abs(p.x - 0.25) < 1e-12);
    assert.deepEqual(atNegQuarter, [
      { x: -0.25, y: -1 },
      { x: -0.25, y: 3 },
    ]);
    assert.deepEqual(atPosQuarter, [
      { x: 0.25, y: 3 },
      { x: 0.25, y: -1 },
    ]);
  });

  it('inserts vertical resets for sawtooth wave at integer, phase-shifted, and negative-time boundaries', () => {
    const params: SignalParameters = {
      waveformType: 'sawtooth',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    const plotData = generateSignalPlotData(params, { startTime: 0, endTime: 2 }, 300);
    const converted = convertSignalPlotDataToChartPoints(plotData, params);

    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, false);

    assert.deepEqual(
      converted.points.filter((p) => Math.abs(p.x - 1) < 1e-12),
      [
        { x: 1, y: 1 },
        { x: 1, y: -1 },
      ],
    );
    assert.deepEqual(
      converted.points.filter((p) => Math.abs(p.x - 2) < 1e-12),
      [
        { x: 2, y: 1 },
        { x: 2, y: -1 },
      ],
    );

    // Every downward jump must occur at identical x-coordinate (no diagonal drop)
    for (let i = 1; i < converted.points.length; i++) {
      const prev = converted.points[i - 1]!;
      const curr = converted.points[i]!;
      if (curr.y < prev.y) {
        assert.equal(curr.x, prev.x, 'Sawtooth reset must be strictly vertical');
      }
    }

    // Phase-shifted negative time
    const shifted: SignalParameters = {
      waveformType: 'sawtooth',
      amplitude: 2,
      frequency: 2,
      phaseDegrees: 180,
      dcOffset: 1,
    };
    const negPlot = generateSignalPlotData(shifted, { startTime: -0.5, endTime: 0.5 }, 200);
    const negConverted = convertSignalPlotDataToChartPoints(negPlot, shifted);
    assert.deepEqual(
      negConverted.points.filter((p) => Math.abs(p.x - -0.25) < 1e-12),
      [
        { x: -0.25, y: 3 },
        { x: -0.25, y: -1 },
      ],
    );
    assert.deepEqual(
      negConverted.points.filter((p) => Math.abs(p.x - 0.25) < 1e-12),
      [
        { x: 0.25, y: 3 },
        { x: 0.25, y: -1 },
      ],
    );
  });

  it('inserts exact triangular corner vertices without duplicating timestamps', () => {
    const params: SignalParameters = {
      waveformType: 'triangular',
      amplitude: 2,
      frequency: 1.5,
      phaseDegrees: 0,
      dcOffset: 0.5,
    };
    const plotData = generateSignalPlotData(params, { startTime: 0, endTime: 2 }, 150);
    const converted = convertSignalPlotDataToChartPoints(plotData, params);

    // Triangular wave is continuous and keeps strictly increasing timestamps
    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, true);

    // First positive peak at t = 1 / 3 (k = 1, odd -> +A + D = 2.5)
    const peakPoint = converted.points.find((p) => Math.abs(p.x - 1 / 3) < 1e-12);
    assert.ok(peakPoint, 'Expected exact peak vertex at t = 1/3 s');
    assertCloseTo(peakPoint.y, 2.5);

    // Valley at t = 2 / 3 (k = 2, even -> -A + D = -1.5)
    const valleyPoint = converted.points.find((p) => Math.abs(p.x - 2 / 3) < 1e-12);
    assert.ok(valleyPoint, 'Expected exact valley vertex at t = 2/3 s');
    assertCloseTo(valleyPoint.y, -1.5);
  });

  it('enforces transition-event limit instead of allocating unbounded arrays', () => {
    const extremeParams: SignalParameters = {
      waveformType: 'square',
      amplitude: 1,
      frequency: MAX_TRANSITION_EVENTS,
      phaseDegrees: 0,
      dcOffset: 0,
    };
    const plotData = generateSignalPlotData(extremeParams, { startTime: 0, endTime: 2 }, 200);
    assert.throws(() => convertSignalPlotDataToChartPoints(plotData, extremeParams), RangeError);
  });

  it('returns strictly increasing data cleanly when constant (amplitude=0 or frequency=0)', () => {
    const zeroAmp: SignalParameters = {
      waveformType: 'square',
      amplitude: 0,
      frequency: 5,
      phaseDegrees: 0,
      dcOffset: 2,
    };
    const plotData = generateSignalPlotData(zeroAmp, { startTime: 0, endTime: 2 }, 200);
    const converted = convertSignalPlotDataToChartPoints(plotData, zeroAmp);
    assert.equal(converted.isStrictlyIncreasing, true);
    assert.equal(converted.points.every((p) => p.y === 2), true);
  });
});
