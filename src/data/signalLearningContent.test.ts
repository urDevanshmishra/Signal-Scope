import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NON_PERIODIC_SIGNAL_TYPES } from '../logic/nonPeriodicSignals.ts';
import { WAVEFORM_TYPES } from '../logic/waveforms.ts';
import { GENERAL_NON_PERIODIC_EQUATIONS } from '../utils/nonPeriodicDisplay.ts';
import { GENERAL_SIGNAL_EQUATIONS } from '../utils/signalDisplay.ts';
import {
  getLearningContent,
  getNonPeriodicLearningContent,
  getPeriodicLearningContent,
} from './signalLearningContent.ts';

describe('Signal learning content coverage and mathematical consistency', () => {
  it('provides complete structured learning content for all five periodic waveforms matching engine equations', () => {
    for (const waveformType of WAVEFORM_TYPES) {
      const entry = getPeriodicLearningContent(waveformType);
      assert.equal(entry.family, 'periodic');
      assert.equal(entry.signalType, waveformType);
      assert.equal(entry.equation, GENERAL_SIGNAL_EQUATIONS[waveformType]);
      assert.ok(entry.definition.length > 0);
      assert.ok(entry.properties.length >= 2);
      assert.ok(entry.parameterEffects.length === 4);
      assert.ok(entry.observations.length >= 2);
      assert.ok(entry.specialCases.length >= 2);

      assert.deepEqual(getLearningContent('periodic', waveformType), entry);
    }
  });

  it('provides complete structured learning content for all five non-periodic signals matching engine equations', () => {
    for (const signalType of NON_PERIODIC_SIGNAL_TYPES) {
      const entry = getNonPeriodicLearningContent(signalType);
      assert.equal(entry.family, 'non-periodic');
      assert.equal(entry.signalType, signalType);
      assert.equal(entry.equation, GENERAL_NON_PERIODIC_EQUATIONS[signalType]);
      assert.ok(entry.definition.length > 0);
      assert.ok(entry.properties.length >= 2);
      assert.ok(entry.parameterEffects.length >= 2);
      assert.ok(entry.observations.length >= 2);
      assert.ok(entry.specialCases.length >= 2);

      assert.deepEqual(getLearningContent('non-periodic', signalType), entry);
    }
  });

  it('documents key boundary conventions accurately and keeps unit impulse free of finite-amplitude claims', () => {
    const square = getPeriodicLearningContent('square');
    assert.ok(square.properties.some((line) => line.toLowerCase().includes('right-continuous')));

    const sawtooth = getPeriodicLearningContent('sawtooth');
    assert.ok(sawtooth.properties.some((line) => line.toLowerCase().includes('right-continuous')));

    const unitStep = getNonPeriodicLearningContent('unit-step');
    assert.ok(unitStep.properties.some((line) => line.toLowerCase().includes('right-continuous')));

    const exponential = getNonPeriodicLearningContent('exponential');
    assert.ok(exponential.definition.toLowerCase().includes('two-sided'));

    const sinc = getNonPeriodicLearningContent('sinc');
    assert.ok(sinc.definition.includes('sin(πz)/(πz)'));
    assert.ok(sinc.observations.some((line) => line.toLowerCase().includes('low-pass')));

    const impulse = getNonPeriodicLearningContent('unit-impulse');
    assert.ok(impulse.definition.toLowerCase().includes('distribution'));
    assert.ok(impulse.observations.some((line) => line.toLowerCase().includes('illustrative only')));
    assert.equal(
      impulse.parameterEffects.some((item) => item.name.toLowerCase() === 'amplitude'),
      false,
    );
  });
});
