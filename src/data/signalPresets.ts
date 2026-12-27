/**
 * Typed Experiment Presets for SignalScope's unified Signal Generator.
 *
 * Uses discriminated unions keyed on `signalFamily` so periodic presets always
 * carry `SignalParameters` and non-periodic presets always carry the matching
 * discriminated `NonPeriodicSignalParameters` (preserving the strict separation
 * of `UnitImpulseParameters` with `area` and `location`, never `amplitude`).
 */

import type {
  NonPeriodicSignalParameters,
  NonPeriodicSignalType,
} from '../logic/nonPeriodicSignals.ts';
import type { TimeRange } from '../logic/plotData.ts';
import type { SignalParameters, WaveformType } from '../logic/waveforms.ts';
import type { SignalFamily } from '../utils/nonPeriodicDisplay.ts';
import { updateFamilyTimeRange, type FamilyTimeRanges } from '../utils/timeRange.ts';

interface BaseSignalPreset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly timeRange: Readonly<TimeRange>;
}

export interface PeriodicSignalPreset extends BaseSignalPreset {
  readonly signalFamily: 'periodic';
  readonly waveformType: WaveformType;
  readonly parameters: Readonly<SignalParameters>;
}

export interface NonPeriodicSignalPreset extends BaseSignalPreset {
  readonly signalFamily: 'non-periodic';
  readonly signalType: NonPeriodicSignalType;
  readonly parameters: Readonly<NonPeriodicSignalParameters>;
}

/** Discriminated union of every built-in educational experiment preset. */
export type SignalPreset = PeriodicSignalPreset | NonPeriodicSignalPreset;

/** Complete laboratory configuration snapshot used when applying presets. */
export interface SignalGeneratorStateSnapshot {
  activeFamily: SignalFamily;
  periodicParameters: SignalParameters;
  nonPeriodicParameters: NonPeriodicSignalParameters;
  familyTimeRanges: FamilyTimeRanges;
}

/** Built-in periodic waveform experiment presets. */
export const PERIODIC_SIGNAL_PRESETS: readonly PeriodicSignalPreset[] = [
  {
    id: 'basic-sine',
    name: 'Basic Sine',
    description: 'Unit-amplitude 1 Hz sinusoid with zero phase and no DC offset.',
    signalFamily: 'periodic',
    waveformType: 'sine',
    parameters: {
      waveformType: 'sine',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: 0, endTime: 2 },
  },
  {
    id: 'phase-shifted-cosine',
    name: 'Phase Shifted Cosine',
    description: 'Amplitude 2 cosine shifted by 90° (π/2 rad) to compare against sine.',
    signalFamily: 'periodic',
    waveformType: 'cosine',
    parameters: {
      waveformType: 'cosine',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 90,
      dcOffset: 0,
    },
    timeRange: { startTime: 0, endTime: 2 },
  },
  {
    id: 'high-frequency-square',
    name: 'High-Frequency Square',
    description: '5 Hz symmetric 50% duty-cycle square wave over a 1 s window.',
    signalFamily: 'periodic',
    waveformType: 'square',
    parameters: {
      waveformType: 'square',
      amplitude: 1,
      frequency: 5,
      phaseDegrees: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: 0, endTime: 1 },
  },
  {
    id: 'offset-triangular',
    name: 'Offset Triangular',
    description: 'Continuous triangular wave swinging from −1 to +3 around DC offset +1.',
    signalFamily: 'periodic',
    waveformType: 'triangular',
    parameters: {
      waveformType: 'triangular',
      amplitude: 2,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 1,
    },
    timeRange: { startTime: 0, endTime: 2 },
  },
  {
    id: 'rising-sawtooth',
    name: 'Rising Sawtooth',
    description: 'Linearly rising 1 Hz ramp with right-continuous resets each period.',
    signalFamily: 'periodic',
    waveformType: 'sawtooth',
    parameters: {
      waveformType: 'sawtooth',
      amplitude: 1,
      frequency: 1,
      phaseDegrees: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: 0, endTime: 2 },
  },
];

/** Built-in non-periodic and elementary signal experiment presets. */
export const NON_PERIODIC_SIGNAL_PRESETS: readonly NonPeriodicSignalPreset[] = [
  {
    id: 'delayed-unit-step',
    name: 'Delayed Unit Step',
    description: 'Step of height 2 jumping from 0 to 2 at t₀ = 0.5 s.',
    signalFamily: 'non-periodic',
    signalType: 'unit-step',
    parameters: {
      signalType: 'unit-step',
      amplitude: 2,
      timeShift: 0.5,
      dcOffset: 0,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'negative-ramp',
    name: 'Negative Ramp',
    description: 'Causal ramp starting at t₀ = 0 s falling with slope −1 unit/s.',
    signalFamily: 'non-periodic',
    signalType: 'ramp',
    parameters: {
      signalType: 'ramp',
      slope: -1,
      timeShift: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'exponential-decay',
    name: 'Exponential Decay',
    description: 'Two-sided decaying exponential with rate a = −1 s⁻¹ anchored at tᵣ = 0 s.',
    signalFamily: 'non-periodic',
    signalType: 'exponential',
    parameters: {
      signalType: 'exponential',
      amplitude: 1,
      ratePerSecond: -1,
      referenceTime: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'exponential-growth',
    name: 'Exponential Growth',
    description: 'Two-sided growing exponential with rate a = +1 s⁻¹ anchored at tᵣ = 0 s.',
    signalFamily: 'non-periodic',
    signalType: 'exponential',
    parameters: {
      signalType: 'exponential',
      amplitude: 1,
      ratePerSecond: 1,
      referenceTime: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'normalized-sinc',
    name: 'Normalized Sinc',
    description: 'Main lobe and side lobes of sinc(t) viewed across −4 to +4 s.',
    signalFamily: 'non-periodic',
    signalType: 'sinc',
    parameters: {
      signalType: 'sinc',
      amplitude: 1,
      scaleHz: 1,
      centerTime: 0,
      dcOffset: 0,
    },
    timeRange: { startTime: -4, endTime: 4 },
  },
  {
    id: 'unit-impulse',
    name: 'Unit Impulse',
    description: 'Ideal Dirac delta distribution with unit area K = 1 at t₀ = 0 s.',
    signalFamily: 'non-periodic',
    signalType: 'unit-impulse',
    parameters: {
      signalType: 'unit-impulse',
      area: 1,
      location: 0,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
  {
    id: 'negative-impulse',
    name: 'Negative Impulse',
    description: 'Shifted Dirac delta with negative area K = −2 at t₀ = 0.5 s.',
    signalFamily: 'non-periodic',
    signalType: 'unit-impulse',
    parameters: {
      signalType: 'unit-impulse',
      area: -2,
      location: 0.5,
    },
    timeRange: { startTime: -2, endTime: 2 },
  },
];

/** Ordered combined list of all experiment presets across both families. */
export const ALL_SIGNAL_PRESETS: readonly SignalPreset[] = [
  ...PERIODIC_SIGNAL_PRESETS,
  ...NON_PERIODIC_SIGNAL_PRESETS,
];

/** Looks up a preset by its unique ID. */
export function getSignalPresetById(presetId: string): SignalPreset | undefined {
  return ALL_SIGNAL_PRESETS.find((preset) => preset.id === presetId);
}

/**
 * Applies a preset cleanly to the generator state snapshot:
 * replaces only the preset's own family parameters and time window while
 * leaving the other signal family's stored state completely untouched.
 */
export function applySignalPresetToState(
  current: SignalGeneratorStateSnapshot,
  preset: SignalPreset,
): SignalGeneratorStateSnapshot {
  if (preset.signalFamily === 'periodic') {
    return {
      activeFamily: 'periodic',
      periodicParameters: { ...preset.parameters },
      nonPeriodicParameters: current.nonPeriodicParameters,
      familyTimeRanges: updateFamilyTimeRange(
        current.familyTimeRanges,
        'periodic',
        preset.timeRange,
      ),
    };
  }

  return {
    activeFamily: 'non-periodic',
    periodicParameters: current.periodicParameters,
    nonPeriodicParameters: { ...preset.parameters },
    familyTimeRanges: updateFamilyTimeRange(
      current.familyTimeRanges,
      'non-periodic',
      preset.timeRange,
    ),
  };
}
