import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_NON_PERIODIC_TIME_RANGE,
  DEFAULT_PERIODIC_TIME_RANGE,
  TIME_RANGE_MAX_SECONDS,
  TIME_RANGE_MIN_DURATION_SECONDS,
  TIME_RANGE_MIN_SECONDS,
  TIME_RANGE_PRESETS,
  areTimeRangesEqual,
  createInitialFamilyTimeRanges,
  formatTimeRangeLabel,
  getDefaultTimeRangeForFamily,
  parseAndValidateTimeRange,
  resetFamilyTimeRange,
  updateFamilyTimeRange,
  validateTimeRange,
} from './timeRange.ts';

describe('Time-window validation rules', () => {
  it('accepts valid ranges including boundary values and minimum span', () => {
    const basic = validateTimeRange(0, 2);
    assert.equal(basic.valid, true);
    if (basic.valid) {
      assert.deepEqual(basic.timeRange, { startTime: 0, endTime: 2 });
    }

    const bounds = validateTimeRange(TIME_RANGE_MIN_SECONDS, TIME_RANGE_MAX_SECONDS);
    assert.equal(bounds.valid, true);

    const minSpan = validateTimeRange(1, 1 + TIME_RANGE_MIN_DURATION_SECONDS);
    assert.equal(minSpan.valid, true);
  });

  it('rejects non-finite values, inverted ranges, equal bounds, too-short intervals, and out-of-bounds values', () => {
    assert.equal(validateTimeRange(Number.NaN, 2).valid, false);
    assert.equal(validateTimeRange(0, Number.POSITIVE_INFINITY).valid, false);
    assert.equal(validateTimeRange(Number.NEGATIVE_INFINITY, 1).valid, false);

    assert.equal(validateTimeRange(3, 1).valid, false);
    assert.equal(validateTimeRange(1.5, 1.5).valid, false);
    assert.equal(validateTimeRange(0, 0.005).valid, false);

    assert.equal(validateTimeRange(-20.1, 0).valid, false);
    assert.equal(validateTimeRange(0, 20.1).valid, false);
  });

  it('parses numeric strings strictly and rejects empty or malformed draft inputs', () => {
    const ok = parseAndValidateTimeRange(' -1.5 ', ' 2.25 ');
    assert.equal(ok.valid, true);
    if (ok.valid) {
      assert.deepEqual(ok.timeRange, { startTime: -1.5, endTime: 2.25 });
    }

    assert.equal(parseAndValidateTimeRange('', '2').valid, false);
    assert.equal(parseAndValidateTimeRange('0', '   ').valid, false);
    assert.equal(parseAndValidateTimeRange('1abc', '2').valid, false);
    assert.equal(parseAndValidateTimeRange('0', 'NaN').valid, false);
    assert.equal(parseAndValidateTimeRange('0', 'Infinity').valid, false);
  });

  it('ships valid compact time presets matching the educational defaults', () => {
    assert.equal(TIME_RANGE_PRESETS.length, 4);
    for (const preset of TIME_RANGE_PRESETS) {
      const check = validateTimeRange(preset.timeRange.startTime, preset.timeRange.endTime);
      assert.equal(check.valid, true, `Preset ${preset.id} should be valid`);
    }
    assert.equal(formatTimeRangeLabel({ startTime: -2, endTime: 2 }), '-2 to 2 s');
  });
});

describe('Independent per-family time-window state and reset', () => {
  it('initializes distinct periodic and non-periodic defaults and preserves each family independently', () => {
    const initial = createInitialFamilyTimeRanges();
    assert.deepEqual(initial.periodic, DEFAULT_PERIODIC_TIME_RANGE);
    assert.deepEqual(initial['non-periodic'], DEFAULT_NON_PERIODIC_TIME_RANGE);
    assert.deepEqual(getDefaultTimeRangeForFamily('periodic'), { startTime: 0, endTime: 2 });
    assert.deepEqual(getDefaultTimeRangeForFamily('non-periodic'), { startTime: -2, endTime: 2 });

    const updatedPeriodic = updateFamilyTimeRange(initial, 'periodic', {
      startTime: 0,
      endTime: 5,
    });
    assert.deepEqual(updatedPeriodic.periodic, { startTime: 0, endTime: 5 });
    assert.deepEqual(updatedPeriodic['non-periodic'], { startTime: -2, endTime: 2 });

    const updatedBoth = updateFamilyTimeRange(updatedPeriodic, 'non-periodic', {
      startTime: -4,
      endTime: 4,
    });
    assert.deepEqual(updatedBoth.periodic, { startTime: 0, endTime: 5 });
    assert.deepEqual(updatedBoth['non-periodic'], { startTime: -4, endTime: 4 });

    // Invalid updates must leave state unchanged.
    const unchanged = updateFamilyTimeRange(updatedBoth, 'periodic', {
      startTime: 5,
      endTime: 1,
    });
    assert.strictEqual(unchanged, updatedBoth);

    // Resetting one family must not touch the other family.
    const resetNonPeriodic = resetFamilyTimeRange(updatedBoth, 'non-periodic');
    assert.equal(areTimeRangesEqual(resetNonPeriodic['non-periodic'], { startTime: -2, endTime: 2 }), true);
    assert.equal(areTimeRangesEqual(resetNonPeriodic.periodic, { startTime: 0, endTime: 5 }), true);
  });
});
