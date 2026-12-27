/**
 * Beginner-friendly educational content for Phase 4:
 * Sampling Theorem, Nyquist Rate vs. Nyquist Frequency, Aliasing,
 * Anti-Aliasing Filters, and Finite-Window Reconstruction Limitations.
 *
 * Pure TypeScript module with zero React or DOM dependencies.
 */

export interface SamplingConceptEntry {
  readonly id: string;
  readonly term: string;
  readonly equation?: string;
  readonly definition: string;
}

export const SAMPLING_THEOREM_CONCEPTS: readonly SamplingConceptEntry[] = [
  {
    id: 'sampling',
    term: 'Sampling',
    definition:
      'Measuring a continuous-time signal xc(t) at equally spaced instants tn = n·Ts to create a discrete sequence x[n].',
  },
  {
    id: 'fs',
    term: 'Sampling Frequency (Fs)',
    equation: 'Fs = 1 / Ts   (Hz)',
    definition:
      'Number of samples recorded every second. Controlled directly by the Sampling Controls bar above.',
  },
  {
    id: 'ts',
    term: 'Sampling Interval (Ts)',
    equation: 'Ts = 1 / Fs   (s)',
    definition:
      'Elapsed time in seconds between two consecutive samples. Higher Fs means smaller Ts.',
  },
  {
    id: 'fn',
    term: 'Nyquist Frequency (fN)',
    equation: 'fN = Fs / 2   (Hz)',
    definition:
      'Half of the actual sampling frequency. This is a limit of the sampler: frequencies above fN fold back (alias).',
  },
  {
    id: 'fs-min',
    term: 'Nyquist Rate (Fs,min)',
    equation: 'Fs,min = 2 · fmax   (Hz)',
    definition:
      'Minimum theoretical sampling frequency required for an ideally band-limited signal. This is a property of the signal, not the sampler.',
  },
  {
    id: 'theorem',
    term: 'Sampling Theorem',
    equation: 'Fs > 2 · fmax   (ideal band-limited signal)',
    definition:
      'An ideally band-limited continuous signal can be reconstructed from its uniformly spaced samples when sampled above its Nyquist rate. At exact equality (Fs = 2·fmax), some phases become ambiguous, so practical systems sample comfortably above 2·fmax.',
  },
  {
    id: 'anti-aliasing',
    term: 'Anti-Aliasing Low-Pass Filter',
    definition:
      'A practical system places a low-pass filter before the sampler to remove frequency components above fN = Fs / 2, reducing aliasing distortion before discretization.',
  },
];

export const RECONSTRUCTION_EXPLANATION = {
  idealFormula: 'xr(t) = Σ x[n] · sinc((t − n·Ts) / Ts)',
  windowedFormula: 'L(u) = sinc(u) · sinc(u / a)   for |u| < a,  else 0',
  limitationSummary:
    'Displayed curve is a finite-window Lanczos-sinc reconstruction approximation computed strictly from the discrete samples x[n] — not the exact infinite sum or the original equation.',
  edgeTruncationNote:
    'Samples near the left and right edges of the visible window have incomplete interpolation neighborhoods, so edge overshoot or roll-off may appear.',
  aliasedNote:
    'Aliasing has already occurred in the sampled values. Windowed-sinc reconstruction follows the aliased lower-frequency sequence and cannot recover the lost original frequency.',
  nonBandLimitedNote:
    'Because this ideal signal is not strictly band-limited, reconstruction from finite samples is an approximation and will smooth sharp corners or discontinuities.',
  impulseDisabledNote:
    'Reconstruction is unavailable for the impulse special case. The discrete unit sample K δ[n − n₀] and continuous-time Dirac delta K δ(t − t₀) are distinct mathematical objects; sinc interpolation does not recover a Dirac distribution.',
} as const;
