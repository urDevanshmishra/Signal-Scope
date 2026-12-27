import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  generateNonPeriodicPlotData,
  generateUnitImpulsePlotData,
} from '../logic/nonPeriodicPlotData.ts';
import {
  NON_PERIODIC_SIGNAL_TYPES,
  type NonPeriodicSignalType,
} from '../logic/nonPeriodicSignals.ts';
import { convertNonPeriodicPlotDataToChartPoints } from './chartData.ts';
import {
  GENERAL_NON_PERIODIC_EQUATIONS,
  NON_PERIODIC_TIME_RANGE,
  areDefaultNonPeriodicParameters,
  calculateNonPeriodicYAxisBounds,
  createDefaultNonPeriodicParameters,
  formatSubstitutedNonPeriodicEquation,
  getNonPeriodicDescription,
  getNonPeriodicDisplayName,
  getNonPeriodicShortLabel,
  getNonPeriodicSignalProperties,
  getNonPeriodicUnitsSummary,
} from './nonPeriodicDisplay.ts';

function assertCloseTo(actual: number, expected: number, tolerance = 1e-10): void {
  const diff = Math.abs(actual - expected);
  assert.ok(
    diff <= tolerance,
    `Expected ${actual} to be within ${tolerance} of ${expected} (diff: ${diff})`,
  );
}

describe('Non-periodic display metadata and default factories', () => {
  it('provides defaults, labels, descriptions, units, and equations for all five signals', () => {
    for (const signalType of NON_PERIODIC_SIGNAL_TYPES) {
      const defaults = createDefaultNonPeriodicParameters(signalType);
      assert.equal(defaults.signalType, signalType);
      assert.equal(areDefaultNonPeriodicParameters(defaults), true);
      assert.ok(getNonPeriodicDisplayName(signalType).length > 0);
      assert.ok(getNonPeriodicShortLabel(signalType).length > 0);
      assert.ok(getNonPeriodicDescription(signalType).length > 0);
      assert.ok(getNonPeriodicUnitsSummary(signalType).length > 0);
      assert.ok(GENERAL_NON_PERIODIC_EQUATIONS[signalType].includes('x(t) ='));
    }

    assert.deepEqual(createDefaultNonPeriodicParameters('exponential'), {
      signalType: 'exponential',
      amplitude: 1,
      ratePerSecond: -1,
      referenceTime: 0,
      dcOffset: 0,
    });

    const impulseDefaults = createDefaultNonPeriodicParameters('unit-impulse');
    assert.deepEqual(impulseDefaults, {
      signalType: 'unit-impulse',
      area: 1,
      location: 0,
    });
    assert.equal('amplitude' in impulseDefaults, false);
  });

  it('detects modified parameters and rejects invalid signal types', () => {
    const step = createDefaultNonPeriodicParameters('unit-step');
    assert.equal(
      areDefaultNonPeriodicParameters({
        ...(step as Extract<typeof step, { signalType: 'unit-step' }>),
        amplitude: 2,
      }),
      false,
    );

    const invalid = 'gaussian' as NonPeriodicSignalType;
    assert.throws(() => createDefaultNonPeriodicParameters(invalid), RangeError);
    assert.throws(() => getNonPeriodicDisplayName(invalid), RangeError);
    assert.throws(
      () =>
        formatSubstitutedNonPeriodicEquation({
          signalType: invalid,
        } as never),
      RangeError,
    );
  });
});

describe('formatSubstitutedNonPeriodicEquation', () => {
  it('formats all five non-periodic equations cleanly with signed shifts and offsets', () => {
    assert.equal(
      formatSubstitutedNonPeriodicEquation({
        signalType: 'unit-step',
        amplitude: 2,
        timeShift: 0.5,
        dcOffset: -1,
      }),
      'x(t) = 2 u(t - 0.5) - 1',
    );
    assert.equal(
      formatSubstitutedNonPeriodicEquation({
        signalType: 'ramp',
        slope: -1.5,
        timeShift: -1,
        dcOffset: 2,
      }),
      'x(t) = -1.5(t + 1)u(t + 1) + 2',
    );
    assert.equal(
      formatSubstitutedNonPeriodicEquation({
        signalType: 'exponential',
        amplitude: 1,
        ratePerSecond: -1,
        referenceTime: 0,
        dcOffset: 0,
      }),
      'x(t) = 1 exp(-1(t))',
    );
    assert.equal(
      formatSubstitutedNonPeriodicEquation({
        signalType: 'sinc',
        amplitude: 3,
        scaleHz: 2.5,
        centerTime: 0.5,
        dcOffset: -0.5,
      }),
      'x(t) = 3 sinc(2.5(t - 0.5)) - 0.5',
    );
    assert.equal(
      formatSubstitutedNonPeriodicEquation({
        signalType: 'unit-impulse',
        area: -2.5,
        location: -0.5,
      }),
      'x(t) = -2.5 δ(t + 0.5)',
    );
  });
});

describe('getNonPeriodicSignalProperties', () => {
  it('reports accurate continuity, category, period, and notes for each signal', () => {
    const stepProps = getNonPeriodicSignalProperties({
      signalType: 'unit-step',
      amplitude: 2,
      timeShift: 0,
      dcOffset: 1,
    });
    assert.equal(stepProps.signalFamily, 'Non-Periodic');
    assert.equal(stepProps.continuity, 'Discontinuous (right-continuous)');
    assert.equal(stepProps.fundamentalPeriodLabel, 'Not periodic');

    const rampProps = getNonPeriodicSignalProperties({
      signalType: 'ramp',
      slope: 1,
      timeShift: 0,
      dcOffset: 0,
    });
    assert.equal(rampProps.continuity, 'Continuous, piecewise linear');

    const growthProps = getNonPeriodicSignalProperties({
      signalType: 'exponential',
      amplitude: 1,
      ratePerSecond: 1.5,
      referenceTime: 0,
      dcOffset: 0,
    });
    assert.equal(growthProps.signalCategory, 'Two-sided growing exponential');

    const decayProps = getNonPeriodicSignalProperties({
      signalType: 'exponential',
      amplitude: 1,
      ratePerSecond: -1.5,
      referenceTime: 0,
      dcOffset: 0,
    });
    assert.equal(decayProps.signalCategory, 'Two-sided decaying exponential');

    const constantSinc = getNonPeriodicSignalProperties({
      signalType: 'sinc',
      amplitude: 2,
      scaleHz: 0,
      centerTime: 0,
      dcOffset: 1,
    });
    assert.equal(constantSinc.isConstant, true);
    assert.equal(constantSinc.fundamentalPeriodLabel, 'Not uniquely defined');

    const impulseProps = getNonPeriodicSignalProperties({
      signalType: 'unit-impulse',
      area: 1,
      location: 0,
    });
    assert.equal(impulseProps.isImpulse, true);
    assert.equal(impulseProps.signalCategory, 'Ideal Dirac delta distribution');
  });
});

describe('convertNonPeriodicPlotDataToChartPoints', () => {
  it('renders vertical unit-step transitions with left limit before right-continuous value', () => {
    const plotData = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 3, timeShift: 0, dcOffset: 1 },
      NON_PERIODIC_TIME_RANGE,
      300,
    );
    const converted = convertNonPeriodicPlotDataToChartPoints(plotData);

    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, false);

    const pair = converted.points.filter((p) => Math.abs(p.x - 0) < 1e-12);
    assert.deepEqual(pair, [
      { x: 0, y: 1 },
      { x: 0, y: 4 },
    ]);

    for (let i = 1; i < converted.points.length; i++) {
      const prev = converted.points[i - 1]!;
      const curr = converted.points[i]!;
      assert.ok(curr.x >= prev.x);
      if (Math.abs(curr.y - prev.y) > 1e-9) {
        assert.equal(curr.x, prev.x, 'Unit-step jump must be strictly vertical');
      }
    }
  });

  it('handles unit-step transitions at start and end boundaries accurately', () => {
    const atStart = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 2, timeShift: -2, dcOffset: 1 },
      NON_PERIODIC_TIME_RANGE,
      200,
    );
    const startConverted = convertNonPeriodicPlotDataToChartPoints(atStart);
    assert.equal(startConverted.isStrictlyIncreasing, true);
    assert.equal(startConverted.points[0]?.x, -2);
    assert.equal(startConverted.points[0]?.y, 3);

    const atEnd = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 2, timeShift: 2, dcOffset: 1 },
      NON_PERIODIC_TIME_RANGE,
      200,
    );
    const endConverted = convertNonPeriodicPlotDataToChartPoints(atEnd);
    assert.equal(endConverted.isStrictlyIncreasing, false);
    assert.deepEqual(endConverted.points.slice(-2), [
      { x: 2, y: 1 },
      { x: 2, y: 3 },
    ]);
  });

  it('inserts exact ramp corner and sinc center without duplicating timestamps', () => {
    const rampData = generateNonPeriodicPlotData(
      { signalType: 'ramp', slope: 2, timeShift: 0.333, dcOffset: -1 },
      NON_PERIODIC_TIME_RANGE,
      200,
    );
    const rampConverted = convertNonPeriodicPlotDataToChartPoints(rampData);
    assert.equal(rampConverted.isSortedAscending, true);
    assert.equal(rampConverted.isStrictlyIncreasing, true);
    const corner = rampConverted.points.find((p) => Math.abs(p.x - 0.333) < 1e-12);
    assert.ok(corner);
    assertCloseTo(corner.y, -1);

    const sincData = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 2, scaleHz: 3, centerTime: 0.333, dcOffset: 0.5 },
      NON_PERIODIC_TIME_RANGE,
      200,
    );
    const sincConverted = convertNonPeriodicPlotDataToChartPoints(sincData);
    assert.equal(sincConverted.isSortedAscending, true);
    assert.equal(sincConverted.isStrictlyIncreasing, true);
    const center = sincConverted.points.find((p) => Math.abs(p.x - 0.333) < 1e-12);
    assert.ok(center);
    assertCloseTo(center.y, 2.5);
  });

  it('keeps exponential strictly increasing with no extra critical points', () => {
    const expData = generateNonPeriodicPlotData(
      { signalType: 'exponential', amplitude: 1, ratePerSecond: -1, referenceTime: 0, dcOffset: 0 },
      NON_PERIODIC_TIME_RANGE,
      200,
    );
    const converted = convertNonPeriodicPlotDataToChartPoints(expData);
    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, true);
    assert.equal(converted.points.length, expData.points.length);
  });
});

describe('calculateNonPeriodicYAxisBounds', () => {
  it('pads dynamic ranges safely and avoids equal bounds for constant signals', () => {
    const constantStep = generateNonPeriodicPlotData(
      { signalType: 'unit-step', amplitude: 0, timeShift: 0, dcOffset: 2 },
      NON_PERIODIC_TIME_RANGE,
      100,
    );
    const constBounds = calculateNonPeriodicYAxisBounds(constantStep);
    assertCloseTo(constBounds.yMin, 1);
    assertCloseTo(constBounds.yMax, 3);
    assert.ok(constBounds.yMin < constBounds.yMax);

    const sincData = generateNonPeriodicPlotData(
      { signalType: 'sinc', amplitude: 2, scaleHz: 2, centerTime: 0, dcOffset: 0 },
      NON_PERIODIC_TIME_RANGE,
      150,
    );
    const sincBounds = calculateNonPeriodicYAxisBounds(sincData);
    assert.ok(sincBounds.yMax > 2);
    assert.ok(sincBounds.yMin < 0);
  });
});

describe('Unit impulse display data integration', () => {
  it('handles positive, negative, zero area, boundaries, and out-of-range locations', () => {
    assert.deepEqual(
      generateUnitImpulsePlotData(
        { signalType: 'unit-impulse', area: 2.5, location: -2 },
        NON_PERIODIC_TIME_RANGE,
      ).impulse,
      { time: -2, area: 2.5 },
    );
    assert.deepEqual(
      generateUnitImpulsePlotData(
        { signalType: 'unit-impulse', area: -1, location: 2 },
        NON_PERIODIC_TIME_RANGE,
      ).impulse,
      { time: 2, area: -1 },
    );
    assert.deepEqual(
      generateUnitImpulsePlotData(
        { signalType: 'unit-impulse', area: 0, location: 0 },
        NON_PERIODIC_TIME_RANGE,
      ).impulse,
      { time: 0, area: 0 },
    );
    assert.equal(
      generateUnitImpulsePlotData(
        { signalType: 'unit-impulse', area: 1, location: 3 },
        NON_PERIODIC_TIME_RANGE,
      ).impulse,
      null,
    );
  });
});
