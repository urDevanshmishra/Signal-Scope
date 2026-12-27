/**
 * Phase 4 orchestration, formatting, and pure state-transition helpers
 * bridging SignalScope's laboratory state with `samplingTheory.ts`,
 * `aliasing.ts`, `harmonicAnalysis.ts`, and `reconstruction.ts`.
 *
 * Pure TypeScript module with zero React, DOM, or Chart.js runtime imports.
 */

import {
  calculateAliasedFrequency,
  createAliasToneParameters,
  type AliasFrequencyResult,
} from '../logic/aliasing.ts';
import {
  MAX_HARMONIC_COMPONENTS,
  analyzeWaveformHarmonics,
  type HarmonicAnalysisResult,
} from '../logic/harmonicAnalysis.ts';
import type {
  NonPeriodicSignalParameters,
  NonPeriodicSignalType,
} from '../logic/nonPeriodicSignals.ts';
import type { TimeRange } from '../logic/plotData.ts';
import {
  MAX_RECONSTRUCTION_POINTS,
  MIN_RECONSTRUCTION_POINTS,
} from '../logic/reconstruction.ts';
import {
  assessNonBandLimitedSampling,
  assessSampling,
  getNonPeriodicBandwidthGuidance,
  type SamplingAssessment,
  type SignalBandwidthGuidance,
} from '../logic/samplingTheory.ts';
import type { SignalParameters } from '../logic/waveforms.ts';
import type { SignalFamily } from './nonPeriodicDisplay.ts';
import { getNonPeriodicDisplayName } from './nonPeriodicDisplay.ts';
import {
  createInitialRepresentationState,
  type RepresentationState,
} from './samplingDisplay.ts';
import { getWaveformDisplayName } from './signalDisplay.ts';

/** Discriminated union summarizing sampling/aliasing behavior for any supported signal. */
export type SamplingAnalysisSummary =
  | {
      kind: 'sinusoid';
      signalLabel: string;
      assessment: SamplingAssessment;
      aliasResult: AliasFrequencyResult;
      aliasParameters: SignalParameters | null;
      isAliased: boolean;
      canReconstruct: true;
    }
  | {
      kind: 'harmonic-periodic';
      signalLabel: string;
      assessment: SamplingAssessment;
      harmonics: HarmonicAnalysisResult;
      canReconstruct: true;
    }
  | {
      kind: 'band-limited-sinc';
      signalLabel: string;
      assessment: SamplingAssessment;
      guidance: SignalBandwidthGuidance;
      canReconstruct: true;
    }
  | {
      kind: 'non-band-limited';
      signalLabel: string;
      assessment: SamplingAssessment;
      guidance: SignalBandwidthGuidance;
      isImpulse: boolean;
      canReconstruct: boolean;
    };

/** Phase 4 UI state slice extending Phase 3 `RepresentationState`. */
export interface Phase4RepresentationState extends RepresentationState {
  showReconstruction: boolean;
}

/** Creates initial Phase 4 visualization state with reconstruction hidden by default. */
export function createInitialPhase4State(): Phase4RepresentationState {
  return {
    ...createInitialRepresentationState(),
    showReconstruction: false,
  };
}

/** Returns true when windowed-sinc reconstruction is mathematically meaningful to show. */
export function canReconstructSignal(
  family: SignalFamily,
  nonPeriodicSignalType: NonPeriodicSignalType,
): boolean {
  return !(family === 'non-periodic' && nonPeriodicSignalType === 'unit-impulse');
}

/** Updates reconstruction toggle safely without altering sampling frequency or mode. */
export function updateShowReconstruction(
  state: Phase4RepresentationState,
  nextShow: boolean,
  canReconstruct: boolean,
): Phase4RepresentationState {
  const effectiveShow = canReconstruct ? nextShow : false;
  if (state.showReconstruction === effectiveShow) {
    return state;
  }
  return {
    ...state,
    showReconstruction: effectiveShow,
  };
}

/** Formats a frequency value in Hz cleanly without trailing zeros. */
export function formatFrequencyHz(frequencyHz: number): string {
  const clean = Object.is(frequencyHz, -0) || Math.abs(frequencyHz) < 1e-12 ? 0 : frequencyHz;
  if (clean >= 100) {
    return `${Number(clean.toFixed(2)).toString()} Hz`;
  }
  return `${Number(clean.toFixed(4)).toString()} Hz`;
}

/** Computes a bounded, responsive point count for the windowed-sinc reconstruction curve. */
export function getRecommendedReconstructionPointCount(
  timeRange: TimeRange,
  samplingInterval: number,
  plotWidthPx: number,
): number {
  if (
    !Number.isFinite(timeRange.startTime) ||
    !Number.isFinite(timeRange.endTime) ||
    timeRange.endTime <= timeRange.startTime ||
    !Number.isFinite(samplingInterval) ||
    samplingInterval <= 0
  ) {
    return MIN_RECONSTRUCTION_POINTS;
  }

  const widthBased = Number.isFinite(plotWidthPx) && plotWidthPx > 0 ? Math.ceil(plotWidthPx * 1.5) : 600;
  const sampleIntervals = (timeRange.endTime - timeRange.startTime) / samplingInterval;
  const sampleBased = Math.ceil(sampleIntervals * 16) + 1;
  const target = Math.max(widthBased, sampleBased, 320);

  return Math.max(MIN_RECONSTRUCTION_POINTS, Math.min(MAX_RECONSTRUCTION_POINTS, target));
}

/**
 * Builds the complete, signal-type-aware sampling/aliasing/harmonic analysis
 * for the currently selected SignalScope waveform and sampling frequency.
 */
export function buildSamplingAnalysis(
  family: SignalFamily,
  periodicParameters: SignalParameters,
  nonPeriodicParameters: NonPeriodicSignalParameters,
  samplingFrequencyHz: number,
): SamplingAnalysisSummary {
  if (family === 'periodic') {
    const signalLabel = getWaveformDisplayName(periodicParameters.waveformType);

    if (
      periodicParameters.waveformType === 'sine' ||
      periodicParameters.waveformType === 'cosine'
    ) {
      const assessment = assessSampling(periodicParameters.frequency, samplingFrequencyHz);
      const aliasResult = calculateAliasedFrequency(
        periodicParameters.frequency,
        samplingFrequencyHz,
      );
      const aliasParameters = createAliasToneParameters(periodicParameters, samplingFrequencyHz);

      return {
        kind: 'sinusoid',
        signalLabel,
        assessment,
        aliasResult,
        aliasParameters,
        isAliased: aliasResult.isAliased,
        canReconstruct: true,
      };
    }

    const harmonics = analyzeWaveformHarmonics(
      periodicParameters.waveformType,
      periodicParameters.frequency,
      samplingFrequencyHz,
      MAX_HARMONIC_COMPONENTS,
    );
    const assessment = assessNonBandLimitedSampling(
      samplingFrequencyHz,
      signalLabel,
      periodicParameters.frequency === 0
        ? `${signalLabel} with f₀ = 0 Hz is currently constant (DC only), with no oscillating harmonics.`
        : `Ideal ${signalLabel.toLowerCase()} waves contain infinitely many harmonics and are not strictly band-limited. Meeting Fs ≥ 2f₀ only covers the fundamental and does not prevent higher harmonics from aliasing.`,
    );

    return {
      kind: 'harmonic-periodic',
      signalLabel,
      assessment,
      harmonics,
      canReconstruct: true,
    };
  }

  const signalLabel = getNonPeriodicDisplayName(nonPeriodicParameters.signalType);
  const guidance = getNonPeriodicBandwidthGuidance(nonPeriodicParameters);

  if (guidance.isBandLimited && guidance.maxFrequencyHz !== null) {
    const assessment = assessSampling(guidance.maxFrequencyHz, samplingFrequencyHz);
    return {
      kind: 'band-limited-sinc',
      signalLabel,
      assessment,
      guidance,
      canReconstruct: true,
    };
  }

  const isImpulse = nonPeriodicParameters.signalType === 'unit-impulse';
  const assessment = assessNonBandLimitedSampling(
    samplingFrequencyHz,
    signalLabel,
    guidance.explanation,
  );

  return {
    kind: 'non-band-limited',
    signalLabel,
    assessment,
    guidance,
    isImpulse,
    canReconstruct: !isImpulse,
  };
}
