import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateDiscreteTimeSamples,
  generateDiscreteUnitSampleData,
  type DiscreteTimeSignalData,
} from '../logic/discreteTime.ts';
import {
  convertDiscreteSamplesToStemData,
  convertDiscreteUnitSampleToStemData,
  convertToComparisonChartData,
  formatComparisonDiscreteTooltipContent,
  formatDiscreteTooltipContent,
} from './discreteChartData.ts';

describe('convertDiscreteSamplesToStemData', () => {
  it('maps discrete sample indices to x and preserves sampleTime with zero-inclusive y bounds', () => {
    const discreteData = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 5,
        },
      },
      4,
      { startTime: 0, endTime: 1 },
    );

    const stem = convertDiscreteSamplesToStemData(discreteData);
    assert.equal(stem.isEmpty, false);
    assert.equal(stem.isStrictlyIncreasing, true);
    assert.equal(stem.points.length, 5);
    assert.equal(stem.points[1]!.x, 1);
    assert.equal(stem.points[1]!.sampleIndex, 1);
    assert.equal(stem.points[1]!.sampleTime, 0.25);
    assert.equal(stem.points[1]!.y, 6);
    assert.ok(stem.yMin <= 0);
    assert.ok(stem.yMax >= 6);
    assert.ok(stem.xMin < 0);
    assert.ok(stem.xMax > 4);
  });

  it('handles empty sequences and detects non-strictly-increasing indices', () => {
    const emptyData = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      10,
      { startTime: 0.11, endTime: 0.19 },
    );

    const emptyStem = convertDiscreteSamplesToStemData(emptyData);
    assert.equal(emptyStem.isEmpty, true);
    assert.deepEqual(emptyStem.points, []);
    assert.equal(emptyStem.yMin, -1);
    assert.equal(emptyStem.yMax, 1);

    const unsorted: DiscreteTimeSignalData = {
      samples: [
        { index: 2, time: 0.2, value: 1 },
        { index: 1, time: 0.1, value: 0 },
      ],
      samplingFrequency: 10,
      samplingInterval: 0.1,
      timeRange: { startTime: 0, endTime: 1 },
      indexRange: { startIndex: 1, endIndex: 2, sampleCount: 2 },
    };
    assert.equal(convertDiscreteSamplesToStemData(unsorted).isStrictlyIncreasing, false);
  });
});

describe('convertDiscreteUnitSampleToStemData', () => {
  it('maps index-based unit samples and attaches tooltip timestamps n / Fs', () => {
    const data = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: -2, sampleIndex: 1 },
      { startIndex: -2, endIndex: 2, sampleCount: 5 },
    );
    const stem = convertDiscreteUnitSampleToStemData(data, 4);

    assert.equal(stem.isEmpty, false);
    assert.equal(stem.isStrictlyIncreasing, true);
    assert.equal(stem.points.find((p) => p.sampleIndex === 0)?.sampleTime, 0);
    assert.equal(stem.points.find((p) => p.sampleIndex === 1)?.sampleTime, 0.25);
    assert.equal(stem.points.find((p) => p.sampleIndex === 1)?.y, -2);
    assert.ok(stem.yMin <= -2);
    assert.ok(stem.yMax >= 0);
  });

  it('handles empty ranges, zero-only weights, and invalid sampling frequencies', () => {
    const empty = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: 1, sampleIndex: 0 },
      { startIndex: null, endIndex: null, sampleCount: 0 },
    );
    assert.equal(convertDiscreteUnitSampleToStemData(empty, 10).isEmpty, true);

    const zeroWeight = generateDiscreteUnitSampleData(
      { signalType: 'discrete-unit-sample', weight: 0, sampleIndex: 0 },
      { startIndex: -1, endIndex: 1, sampleCount: 3 },
    );
    const zeroStem = convertDiscreteUnitSampleToStemData(zeroWeight, 10);
    assert.equal(zeroStem.yMin, -1);
    assert.equal(zeroStem.yMax, 1);

    assert.throws(() => convertDiscreteUnitSampleToStemData(zeroWeight, 0), RangeError);
  });
});

describe('convertToComparisonChartData', () => {
  it('aligns discrete samples on the shared time axis and marks isNormalizedSafe = false', () => {
    const discreteData = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'cosine',
          amplitude: 2,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      4,
      { startTime: 0, endTime: 1 },
    );
    const continuousPoints = [
      { x: 0, y: 2 },
      { x: 0.5, y: -3 },
      { x: 1, y: 2 },
    ];

    const comparison = convertToComparisonChartData(continuousPoints, discreteData);
    assert.equal(comparison.isNormalizedSafe, false);
    assert.equal(comparison.xMin, 0);
    assert.equal(comparison.xMax, 1);
    assert.ok(comparison.yMin <= -3);
    assert.ok(comparison.yMax >= 2);
    assert.equal(comparison.discretePoints.length, 5);
    assert.equal(comparison.discretePoints[1]!.x, 0.25);
    assert.equal(comparison.discretePoints[1]!.sampleIndex, 1);
    assert.equal(comparison.discretePoints[1]!.sampleTime, 0.25);
  });

  it('rejects continuous datasets with fewer than 2 points', () => {
    const discreteData = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      4,
      { startTime: 0, endTime: 1 },
    );
    assert.throws(() => convertToComparisonChartData([{ x: 0, y: 0 }], discreteData), RangeError);
  });

  it('includes alias and reconstruction overlays in Y-bounds while preserving input immutability', () => {
    const discreteData = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 1,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      2,
      { startTime: 0, endTime: 1 },
    );
    const continuousPoints = [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ];
    const aliasPoints = [
      { x: 0, y: -5 },
      { x: 1, y: 0 },
    ];
    const reconstructedPoints = [
      { x: 0, y: 0 },
      { x: 1, y: 8 },
    ];

    const comparison = convertToComparisonChartData(continuousPoints, discreteData, {
      aliasPoints,
      reconstructedPoints,
    });

    // span = 8 - (-5) = 13, padding = Math.max(13 * 0.14, 0.2) = 1.82
    assert.equal(comparison.yMin, -5 - 13 * 0.14);
    assert.equal(comparison.yMax, 8 + 13 * 0.14);
    assert.deepEqual(comparison.continuousPoints, continuousPoints);
    assert.deepEqual(comparison.aliasPoints, aliasPoints);
    assert.deepEqual(comparison.reconstructedPoints, reconstructedPoints);

    // Confirm returned arrays are independent shallow copies
    assert.notEqual(comparison.continuousPoints, continuousPoints);
    assert.notEqual(comparison.aliasPoints, aliasPoints);
    assert.notEqual(comparison.reconstructedPoints, reconstructedPoints);
    comparison.continuousPoints.push({ x: 2, y: 99 });
    comparison.aliasPoints!.push({ x: 2, y: 99 });
    comparison.reconstructedPoints!.push({ x: 2, y: 99 });
    assert.equal(continuousPoints.length, 2);
    assert.equal(aliasPoints.length, 2);
    assert.equal(reconstructedPoints.length, 2);
  });

  it('preserves single-point overlay Y-bound inclusion, empty samples, zero bounds, and non-finite checks', () => {
    const emptyDiscrete: DiscreteTimeSignalData = {
      samples: [],
      samplingFrequency: 10,
      samplingInterval: 0.1,
      timeRange: { startTime: 0.11, endTime: 0.19 },
      indexRange: { startIndex: null, endIndex: null, sampleCount: 0 },
    };

    const allZero = convertToComparisonChartData(
      [
        { x: 0.11, y: 0 },
        { x: 0.19, y: 0 },
      ],
      emptyDiscrete,
    );
    assert.equal(allZero.yMin, -1);
    assert.equal(allZero.yMax, 1);
    assert.deepEqual(allZero.discretePoints, []);

    const withSingleOverlays = convertToComparisonChartData(
      [
        { x: 0.11, y: 0 },
        { x: 0.19, y: 1 },
      ],
      emptyDiscrete,
      {
        aliasPoints: [{ x: 0.15, y: -4 }],
        reconstructedPoints: [{ x: 0.15, y: 6 }],
      },
    );
    assert.equal(withSingleOverlays.aliasPoints, undefined);
    assert.equal(withSingleOverlays.reconstructedPoints, undefined);
    assert.equal(withSingleOverlays.yMin, -4 - 10 * 0.14);
    assert.equal(withSingleOverlays.yMax, 6 + 10 * 0.14);

    assert.throws(
      () =>
        convertToComparisonChartData(
          [
            { x: 0, y: 0 },
            { x: 1, y: Number.NaN },
          ],
          emptyDiscrete,
        ),
      { name: 'RangeError', message: 'Discrete chart data contains a non-finite amplitude value.' },
    );
    assert.throws(
      () =>
        convertToComparisonChartData(
          [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
          emptyDiscrete,
          { aliasPoints: [{ x: 0, y: Number.POSITIVE_INFINITY }] },
        ),
      { name: 'RangeError', message: 'Discrete chart data contains a non-finite amplitude value.' },
    );
    assert.throws(
      () =>
        convertToComparisonChartData(
          [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
          ],
          emptyDiscrete,
          { reconstructedPoints: [{ x: 0, y: Number.NEGATIVE_INFINITY }] },
        ),
      { name: 'RangeError', message: 'Discrete chart data contains a non-finite amplitude value.' },
    );
  });
});

describe('discrete tooltip formatters', () => {
  it('formats stem and comparison tooltips with index, physical time, and amplitude', () => {
    const point = { x: 3, y: -1.25, sampleIndex: 3, sampleTime: 0.3 };

    const stemTooltip = formatDiscreteTooltipContent(point);
    assert.equal(stemTooltip.title, 'Index: n = 3');
    assert.equal(stemTooltip.lines.length, 2);
    assert.match(stemTooltip.lines[0]!, /Time:/);
    assert.match(stemTooltip.lines[1]!, /x\[3\]/);

    const compareTooltip = formatComparisonDiscreteTooltipContent(point);
    assert.equal(compareTooltip.title, 'Sample x[3]');
    assert.equal(compareTooltip.lines.length, 2);
    assert.match(compareTooltip.lines[0]!, /Time:/);
    assert.match(compareTooltip.lines[1]!, /Value:/);
  });
});
