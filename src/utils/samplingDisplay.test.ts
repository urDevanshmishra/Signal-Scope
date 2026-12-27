import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_SAMPLING_FREQUENCY_HZ,
  MAX_SAMPLING_FREQUENCY_HZ,
  MIN_SAMPLING_FREQUENCY_HZ,
  SAMPLING_FREQUENCY_PRESETS,
} from '../logic/discreteTime.ts';
import type { NonPeriodicSignalParameters } from '../logic/nonPeriodicSignals.ts';
import type { SignalParameters } from '../logic/waveforms.ts';
import {
  DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS,
  buildContinuousSignalSource,
  createInitialRepresentationState,
  formatDiscreteUnitSampleEquation,
  formatSampleCountLabel,
  formatSamplingFrequencyValue,
  formatSamplingInterval,
  parseAndValidateSamplingFrequency,
  updateRepresentationMode,
  updateSamplingFrequency,
  validateSamplingFrequency,
} from './samplingDisplay.ts';

describe('sampling frequency validation and parsing', () => {
  it('accepts boundary values, presets, and scientific notation', () => {
    for (const preset of SAMPLING_FREQUENCY_PRESETS) {
      assert.deepEqual(validateSamplingFrequency(preset), {
        valid: true,
        samplingFrequency: preset,
      });
    }

    assert.deepEqual(validateSamplingFrequency(MIN_SAMPLING_FREQUENCY_HZ), {
      valid: true,
      samplingFrequency: MIN_SAMPLING_FREQUENCY_HZ,
    });
    assert.deepEqual(validateSamplingFrequency(MAX_SAMPLING_FREQUENCY_HZ), {
      valid: true,
      samplingFrequency: MAX_SAMPLING_FREQUENCY_HZ,
    });
    assert.deepEqual(parseAndValidateSamplingFrequency(' 2.5e1 '), {
      valid: true,
      samplingFrequency: 25,
    });
  });

  it('rejects empty, malformed, non-finite, non-positive, and out-of-range inputs', () => {
    for (const badInput of ['', '   ', 'abc', '10Hz', 'NaN', 'Infinity', '0', '-5', '0.05', '200.1']) {
      const result = parseAndValidateSamplingFrequency(badInput);
      assert.equal(result.valid, false);
    }

    for (const badNum of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 0, -1, 0.09, 201]) {
      const result = validateSamplingFrequency(badNum);
      assert.equal(result.valid, false);
    }
  });
});

describe('buildContinuousSignalSource', () => {
  const periodic: SignalParameters = {
    waveformType: 'sine',
    amplitude: 1,
    frequency: 1,
    phaseDegrees: 0,
    dcOffset: 0,
  };

  it('returns periodic source for periodic family regardless of active non-periodic signal', () => {
    const impulse: NonPeriodicSignalParameters = {
      signalType: 'unit-impulse',
      area: 1,
      location: 0,
    };
    const source = buildContinuousSignalSource('periodic', periodic, impulse);
    assert.deepEqual(source, { family: 'periodic', parameters: periodic });
  });

  it('returns null for unit-impulse and valid sources for ordinary non-periodic signals', () => {
    const impulse: NonPeriodicSignalParameters = {
      signalType: 'unit-impulse',
      area: 2,
      location: 0.5,
    };
    assert.equal(buildContinuousSignalSource('non-periodic', periodic, impulse), null);

    const ordinary: NonPeriodicSignalParameters[] = [
      { signalType: 'unit-step', amplitude: 1, timeShift: 0, dcOffset: 0 },
      { signalType: 'ramp', slope: 1, timeShift: 0, dcOffset: 0 },
      { signalType: 'exponential', amplitude: 1, ratePerSecond: -1, referenceTime: 0, dcOffset: 0 },
      { signalType: 'sinc', amplitude: 1, scaleHz: 1, centerTime: 0, dcOffset: 0 },
    ];

    for (const parameters of ordinary) {
      assert.deepEqual(buildContinuousSignalSource('non-periodic', periodic, parameters), {
        family: 'non-periodic',
        parameters,
      });
    }
  });
});

describe('representation state transitions', () => {
  it('initializes defaults and updates mode and Fs independently without clobbering siblings', () => {
    const initial = createInitialRepresentationState();
    assert.equal(initial.representationMode, 'continuous');
    assert.equal(initial.samplingFrequency, DEFAULT_SAMPLING_FREQUENCY_HZ);
    assert.deepEqual(initial.discreteUnitSampleParameters, DEFAULT_DISCRETE_UNIT_SAMPLE_PARAMETERS);

    assert.equal(updateRepresentationMode(initial, 'continuous'), initial);

    const withCustomFs = updateSamplingFrequency(initial, 25);
    assert.equal(withCustomFs.samplingFrequency, 25);
    assert.equal(withCustomFs.representationMode, 'continuous');

    const withCustomUnitSample = {
      ...withCustomFs,
      discreteUnitSampleParameters: {
        signalType: 'discrete-unit-sample' as const,
        weight: -2,
        sampleIndex: 4,
      },
    };

    const discreteState = updateRepresentationMode(withCustomUnitSample, 'discrete');
    assert.equal(discreteState.representationMode, 'discrete');
    assert.equal(discreteState.samplingFrequency, 25);
    assert.deepEqual(
      discreteState.discreteUnitSampleParameters,
      withCustomUnitSample.discreteUnitSampleParameters,
    );

    const compareState = updateRepresentationMode(discreteState, 'compare');
    assert.equal(compareState.representationMode, 'compare');
    assert.equal(compareState.samplingFrequency, 25);

    // Invalid or unchanged Fs leaves state reference untouched
    assert.equal(updateSamplingFrequency(compareState, 0), compareState);
    assert.equal(updateSamplingFrequency(compareState, 25), compareState);
    assert.equal(updateSamplingFrequency(compareState, 500), compareState);
  });
});

describe('sampling display formatters', () => {
  it('formats Fs, Ts, sample counts, and discrete unit-sample equations cleanly', () => {
    assert.equal(formatSamplingFrequencyValue(10), '10');
    assert.equal(formatSamplingFrequencyValue(2.5), '2.5');
    assert.equal(formatSamplingFrequencyValue(-0), '0');

    assert.equal(formatSamplingInterval(0.1), '0.1 s');
    assert.equal(formatSamplingInterval(0.05), '0.05 s');
    assert.equal(formatSamplingInterval(0.005), '0.005 s');

    assert.equal(
      formatSampleCountLabel({ startIndex: null, endIndex: null, sampleCount: 0 }),
      '0 samples',
    );
    assert.equal(
      formatSampleCountLabel({ startIndex: 0, endIndex: 0, sampleCount: 1 }),
      '1 sample',
    );
    assert.equal(
      formatSampleCountLabel({ startIndex: -10, endIndex: 10, sampleCount: 21 }),
      '21 samples',
    );

    assert.equal(
      formatDiscreteUnitSampleEquation({
        signalType: 'discrete-unit-sample',
        weight: 1,
        sampleIndex: 0,
      }),
      'x[n] = 1 δ[n]',
    );
    assert.equal(
      formatDiscreteUnitSampleEquation({
        signalType: 'discrete-unit-sample',
        weight: 2.5,
        sampleIndex: 3,
      }),
      'x[n] = 2.5 δ[n - 3]',
    );
    assert.equal(
      formatDiscreteUnitSampleEquation({
        signalType: 'discrete-unit-sample',
        weight: -1,
        sampleIndex: -4,
      }),
      'x[n] = -1 δ[n + 4]',
    );
  });
});
