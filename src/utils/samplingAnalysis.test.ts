import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { generateDiscreteTimeSamples } from '../logic/discreteTime.ts';
import type { NonPeriodicSignalParameters } from '../logic/nonPeriodicSignals.ts';
import { MAX_RECONSTRUCTION_POINTS } from '../logic/reconstruction.ts';
import type { SignalParameters } from '../logic/waveforms.ts';
import { convertToComparisonChartData } from './discreteChartData.ts';
import {
  buildSamplingAnalysis,
  canReconstructSignal,
  createInitialPhase4State,
  formatFrequencyHz,
  getRecommendedReconstructionPointCount,
  updateShowReconstruction,
} from './samplingAnalysis.ts';
import { updateRepresentationMode, updateSamplingFrequency } from './samplingDisplay.ts';

describe('Phase 4 state transitions and unit impulse exception', () => {
  it('toggles reconstruction without altering Fs or mode, and disables it for unit-impulse', () => {
    const initial = createInitialPhase4State();
    assert.equal(initial.showReconstruction, false);
    assert.equal(canReconstructSignal('periodic', 'unit-step'), true);
    assert.equal(canReconstructSignal('non-periodic', 'sinc'), true);
    assert.equal(canReconstructSignal('non-periodic', 'unit-impulse'), false);

    const enabled = updateShowReconstruction(initial, true, true);
    assert.equal(enabled.showReconstruction, true);
    assert.equal(enabled.samplingFrequency, initial.samplingFrequency);
    assert.equal(enabled.representationMode, initial.representationMode);

    const compareMode = updateRepresentationMode(enabled, 'compare');
    const updatedFs = updateSamplingFrequency(compareMode, 20);
    assert.equal(updatedFs.representationMode, 'compare');
    assert.equal(updatedFs.samplingFrequency, 20);

    const blockedForImpulse = updateShowReconstruction(enabled, true, false);
    assert.equal(blockedForImpulse.showReconstruction, false);
  });
});

describe('buildSamplingAnalysis integration', () => {
  const defaultNonPeriodic: NonPeriodicSignalParameters = {
    signalType: 'unit-step',
    amplitude: 1,
    timeShift: 0,
    dcOffset: 0,
  };
  const defaultPeriodic: SignalParameters = {
    waveformType: 'sine',
    amplitude: 1,
    frequency: 6,
    phaseDegrees: 30,
    dcOffset: 0,
  };

  it('produces dynamic alias analysis for sinusoids and updates when Fs changes', () => {
    const aliased = buildSamplingAnalysis('periodic', defaultPeriodic, defaultNonPeriodic, 10);
    assert.equal(aliased.kind, 'sinusoid');
    assert.equal(aliased.isAliased, true);
    assert.equal(aliased.assessment.status, 'below-nyquist');
    assert.ok(Math.abs(aliased.aliasResult.aliasFrequencyHz - 4) < 1e-12);
    assert.ok(aliased.aliasParameters !== null);

    const resolved = buildSamplingAnalysis('periodic', defaultPeriodic, defaultNonPeriodic, 20);
    assert.equal(resolved.kind, 'sinusoid');
    assert.equal(resolved.isAliased, false);
    assert.equal(resolved.assessment.status, 'above-nyquist');
    assert.equal(resolved.aliasParameters, null);
  });

  it('returns harmonic analysis for square/triangular/sawtooth instead of single-tone verdict', () => {
    const square = buildSamplingAnalysis(
      'periodic',
      { waveformType: 'square', amplitude: 1, frequency: 2, phaseDegrees: 0, dcOffset: 0 },
      defaultNonPeriodic,
      10,
    );
    assert.equal(square.kind, 'harmonic-periodic');
    assert.equal(square.assessment.status, 'not-band-limited');
    assert.equal(square.harmonics.harmonics.length, 12);
  });

  it('handles band-limited sinc and non-band-limited signals including unit-impulse', () => {
    const sinc = buildSamplingAnalysis(
      'non-periodic',
      defaultPeriodic,
      { signalType: 'sinc', amplitude: 1, scaleHz: 4, centerTime: 0, dcOffset: 0 },
      10,
    );
    assert.equal(sinc.kind, 'band-limited-sinc');
    assert.equal(sinc.assessment.maxFrequencyHz, 2);
    assert.equal(sinc.assessment.nyquistRateHz, 4);
    assert.equal(sinc.assessment.status, 'above-nyquist');

    const step = buildSamplingAnalysis('non-periodic', defaultPeriodic, defaultNonPeriodic, 10);
    assert.equal(step.kind, 'non-band-limited');
    assert.equal(step.assessment.status, 'not-band-limited');
    assert.equal(step.canReconstruct, true);

    const impulse = buildSamplingAnalysis(
      'non-periodic',
      defaultPeriodic,
      { signalType: 'unit-impulse', area: 1, location: 0 },
      10,
    );
    assert.equal(impulse.kind, 'non-band-limited');
    assert.equal(impulse.isImpulse, true);
    assert.equal(impulse.canReconstruct, false);
  });
});

describe('Phase 4 helpers and comparison overlays', () => {
  it('formats frequencies and bounds recommended reconstruction point counts', () => {
    assert.equal(formatFrequencyHz(6), '6 Hz');
    assert.equal(formatFrequencyHz(4.25), '4.25 Hz');
    assert.equal(formatFrequencyHz(-0), '0 Hz');

    const count = getRecommendedReconstructionPointCount(
      { startTime: -20, endTime: 20 },
      0.005,
      1200,
    );
    assert.equal(count, MAX_RECONSTRUCTION_POINTS);
  });

  it('attaches optional alias and reconstruction curves while keeping isNormalizedSafe = false', () => {
    const discrete = generateDiscreteTimeSamples(
      {
        family: 'periodic',
        parameters: {
          waveformType: 'sine',
          amplitude: 1,
          frequency: 6,
          phaseDegrees: 0,
          dcOffset: 0,
        },
      },
      10,
      { startTime: 0, endTime: 1 },
    );

    const comparison = convertToComparisonChartData(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      discrete,
      {
        aliasPoints: [
          { x: 0, y: 0 },
          { x: 0.5, y: 2.5 },
          { x: 1, y: 0 },
        ],
        reconstructedPoints: [
          { x: 0, y: 0 },
          { x: 0.5, y: -2.2 },
          { x: 1, y: 0 },
        ],
      },
    );

    assert.equal(comparison.isNormalizedSafe, false);
    assert.equal(comparison.aliasPoints?.length, 3);
    assert.equal(comparison.reconstructedPoints?.length, 3);
    assert.ok(comparison.yMax >= 2.5);
    assert.ok(comparison.yMin <= -2.2);
  });
});
