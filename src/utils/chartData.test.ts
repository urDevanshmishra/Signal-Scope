import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateSinePlotData, type SignalPlotData } from '../logic/plotData.ts';
import {
  convertPlotDataToChartPoints,
  formatAmplitudeValue,
  formatTimeValue,
} from './chartData.ts';

describe('convertPlotDataToChartPoints', () => {
  it('converts SignalPlotData points from (time, value) to Chart.js (x, y) coordinates', () => {
    const plotData = generateSinePlotData(
      { amplitude: 1, frequency: 1, phaseDegrees: 0, dcOffset: 0 },
      { startTime: 0, endTime: 2 },
      300,
    );

    const converted = convertPlotDataToChartPoints(plotData);

    assert.equal(converted.points.length, plotData.points.length);
    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, true);
    assert.equal(converted.points[0]?.x, 0);
    assert.equal(converted.points[converted.points.length - 1]?.x, 2);

    for (let i = 0; i < plotData.points.length; i++) {
      assert.equal(converted.points[i]?.x, plotData.points[i]?.time);
      assert.equal(converted.points[i]?.y, plotData.points[i]?.value);
    }
  });

  it('detects duplicate x values as ascending but not strictly increasing for Chart.js normalized flag', () => {
    const withDuplicate: SignalPlotData = {
      points: [
        { time: 0, value: 1 },
        { time: 0.5, value: 1 },
        { time: 0.5, value: -1 },
        { time: 1, value: -1 },
      ],
      timeRange: { startTime: 0, endTime: 1 },
      resolution: { pointCount: 4, resolutionLimited: false },
    };

    const converted = convertPlotDataToChartPoints(withDuplicate);
    assert.equal(converted.isSortedAscending, true);
    assert.equal(converted.isStrictlyIncreasing, false);
  });

  it('detects unsorted x values so Chart.js normalized flag can be disabled safely', () => {
    const unsorted: SignalPlotData = {
      points: [
        { time: 0.5, value: 0 },
        { time: 0.25, value: 1 },
      ],
      timeRange: { startTime: 0, endTime: 1 },
      resolution: { pointCount: 2, resolutionLimited: false },
    };

    const converted = convertPlotDataToChartPoints(unsorted);
    assert.equal(converted.isSortedAscending, false);
    assert.equal(converted.isStrictlyIncreasing, false);
    assert.deepEqual(converted.points, [
      { x: 0.5, y: 0 },
      { x: 0.25, y: 1 },
    ]);
  });

  it('throws RangeError for invalid time range, insufficient points, or non-finite values', () => {
    assert.throws(
      () =>
        convertPlotDataToChartPoints({
          points: [
            { time: 0, value: 0 },
            { time: 1, value: 0 },
          ],
          timeRange: { startTime: 2, endTime: 1 },
          resolution: { pointCount: 2, resolutionLimited: false },
        }),
      RangeError,
    );

    assert.throws(
      () =>
        convertPlotDataToChartPoints({
          points: [{ time: 0, value: 0 }],
          timeRange: { startTime: 0, endTime: 1 },
          resolution: { pointCount: 1, resolutionLimited: false },
        }),
      RangeError,
    );

    assert.throws(
      () =>
        convertPlotDataToChartPoints({
          points: [
            { time: 0, value: Number.NaN },
            { time: 1, value: 0 },
          ],
          timeRange: { startTime: 0, endTime: 1 },
          resolution: { pointCount: 2, resolutionLimited: false },
        }),
      RangeError,
    );
  });
});

describe('tooltip value formatters', () => {
  it('formats time and amplitude neatly without negative zero', () => {
    assert.equal(formatTimeValue(0.25), '0.250 s');
    assert.equal(formatTimeValue(2), '2.000 s');
    assert.equal(formatAmplitudeValue(-1), '-1.000');
    assert.equal(formatAmplitudeValue(-1e-16), '0.000');
  });
});
