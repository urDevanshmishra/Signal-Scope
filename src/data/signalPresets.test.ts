import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  assertValidContinuousNonPeriodicParameters,
  assertValidUnitImpulseParameters,
  isNonPeriodicSignalType,
} from '../logic/nonPeriodicSignals.ts';
import { isWaveformType } from '../logic/waveforms.ts';
import {
  NON_PERIODIC_CONTROL_LIMITS,
  createDefaultNonPeriodicParameters,
} from '../utils/nonPeriodicDisplay.ts';
import {
  DEFAULT_SIGNAL_PARAMETERS,
  SIGNAL_CONTROL_LIMITS,
} from '../utils/signalDisplay.ts';
import {
  createInitialFamilyTimeRanges,
  validateTimeRange,
} from '../utils/timeRange.ts';
import {
  ALL_SIGNAL_PRESETS,
  NON_PERIODIC_SIGNAL_PRESETS,
  PERIODIC_SIGNAL_PRESETS,
  applySignalPresetToState,
  getSignalPresetById,
  type SignalGeneratorStateSnapshot,
} from './signalPresets.ts';

function isWithinRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}

describe('Experiment presets integrity and discriminated types', () => {
  it('uses unique IDs and valid time ranges for every preset', () => {
    const ids = new Set<string>();
    for (const preset of ALL_SIGNAL_PRESETS) {
      assert.equal(ids.has(preset.id), false, `Duplicate preset id: ${preset.id}`);
      ids.add(preset.id);
      assert.ok(preset.name.length > 0);
      assert.ok(preset.description.length > 0);
      assert.equal(validateTimeRange(preset.timeRange.startTime, preset.timeRange.endTime).valid, true);
    }
  });

  it('keeps all periodic preset values valid and within control slider limits', () => {
    assert.ok(PERIODIC_SIGNAL_PRESETS.length >= 5);
    for (const preset of PERIODIC_SIGNAL_PRESETS) {
      assert.equal(preset.signalFamily, 'periodic');
      assert.equal(isWaveformType(preset.waveformType), true);
      assert.equal(preset.parameters.waveformType, preset.waveformType);

      assert.equal(
        isWithinRange(
          preset.parameters.amplitude,
          SIGNAL_CONTROL_LIMITS.amplitude.min,
          SIGNAL_CONTROL_LIMITS.amplitude.max,
        ),
        true,
      );
      assert.equal(
        isWithinRange(
          preset.parameters.frequency,
          SIGNAL_CONTROL_LIMITS.frequency.min,
          SIGNAL_CONTROL_LIMITS.frequency.max,
        ),
        true,
      );
      assert.equal(
        isWithinRange(
          preset.parameters.phaseDegrees,
          SIGNAL_CONTROL_LIMITS.phaseDegrees.min,
          SIGNAL_CONTROL_LIMITS.phaseDegrees.max,
        ),
        true,
      );
      assert.equal(
        isWithinRange(
          preset.parameters.dcOffset,
          SIGNAL_CONTROL_LIMITS.dcOffset.min,
          SIGNAL_CONTROL_LIMITS.dcOffset.max,
        ),
        true,
      );
    }
  });

  it('keeps all non-periodic presets valid and separates unit impulse without an amplitude field', () => {
    assert.ok(NON_PERIODIC_SIGNAL_PRESETS.length >= 6);
    for (const preset of NON_PERIODIC_SIGNAL_PRESETS) {
      assert.equal(preset.signalFamily, 'non-periodic');
      assert.equal(isNonPeriodicSignalType(preset.signalType), true);
      assert.equal(preset.parameters.signalType, preset.signalType);

      if (preset.parameters.signalType === 'unit-impulse') {
        assertValidUnitImpulseParameters(preset.parameters);
        assert.equal('amplitude' in preset.parameters, false);
        assert.equal(
          isWithinRange(
            preset.parameters.area,
            NON_PERIODIC_CONTROL_LIMITS['unit-impulse'].area.min,
            NON_PERIODIC_CONTROL_LIMITS['unit-impulse'].area.max,
          ),
          true,
        );
        assert.equal(
          isWithinRange(
            preset.parameters.location,
            NON_PERIODIC_CONTROL_LIMITS['unit-impulse'].location.min,
            NON_PERIODIC_CONTROL_LIMITS['unit-impulse'].location.max,
          ),
          true,
        );
      } else {
        assertValidContinuousNonPeriodicParameters(preset.parameters);
      }
    }
  });

  it('applies presets cleanly while preserving the other family configuration', () => {
    const baseState: SignalGeneratorStateSnapshot = {
      activeFamily: 'periodic',
      periodicParameters: {
        ...DEFAULT_SIGNAL_PARAMETERS,
        waveformType: 'triangular',
        amplitude: 3.5,
      },
      nonPeriodicParameters: createDefaultNonPeriodicParameters('ramp'),
      familyTimeRanges: createInitialFamilyTimeRanges(),
    };

    const sincPreset = getSignalPresetById('normalized-sinc');
    assert.ok(sincPreset && sincPreset.signalFamily === 'non-periodic');
    const afterSinc = applySignalPresetToState(baseState, sincPreset);
    assert.equal(afterSinc.activeFamily, 'non-periodic');
    assert.deepEqual(afterSinc.nonPeriodicParameters, sincPreset.parameters);
    assert.deepEqual(afterSinc.familyTimeRanges['non-periodic'], sincPreset.timeRange);
    // Periodic family must remain untouched.
    assert.deepEqual(afterSinc.periodicParameters, baseState.periodicParameters);
    assert.deepEqual(afterSinc.familyTimeRanges.periodic, baseState.familyTimeRanges.periodic);

    const cosinePreset = getSignalPresetById('phase-shifted-cosine');
    assert.ok(cosinePreset && cosinePreset.signalFamily === 'periodic');
    const afterCosine = applySignalPresetToState(afterSinc, cosinePreset);
    assert.equal(afterCosine.activeFamily, 'periodic');
    assert.deepEqual(afterCosine.periodicParameters, cosinePreset.parameters);
    assert.deepEqual(afterCosine.familyTimeRanges.periodic, cosinePreset.timeRange);
    // Non-periodic family must remain untouched.
    assert.deepEqual(afterCosine.nonPeriodicParameters, sincPreset.parameters);
    assert.deepEqual(afterCosine.familyTimeRanges['non-periodic'], sincPreset.timeRange);
  });
});
