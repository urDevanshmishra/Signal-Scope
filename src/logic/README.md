# SignalScope Mathematical Engine (`src/logic`)

This directory holds pure, framework-independent mathematical functions for SignalScope. None of the files here import React, read the DOM, or depend on browser APIs.

## Supported Periodic Waveforms (`waveforms.ts`)

All five supported waveform types share the general form:

$$x(t) = A \cdot \text{waveform}(t) + D$$

| Parameter | Symbol | Meaning |
| --- | --- | --- |
| `waveformType` | — | One of `'sine'`, `'cosine'`, `'square'`, `'triangular'`, or `'sawtooth'`. |
| `amplitude` | $A$ | Peak height above and below the DC offset. May be positive, zero, or negative (negative flips the wave). |
| `frequency` | $f$ | Number of complete cycles per second, measured in Hertz (Hz). Must be non-negative. |
| `time` | $t$ | Time coordinate in seconds. |
| `phaseDegrees` | $\phi$ | Horizontal shift of the wave, specified in degrees for user convenience. |
| `dcOffset` | $D$ | Constant vertical shift added to every point on the wave. |

### Normalized Cycle Position

For piecewise-linear and discontinuous waveforms (`square`, `triangular`, `sawtooth`), the engine computes the normalized fractional position inside the current cycle:

$$u = \operatorname{frac}\!\left(ft + \frac{\phi_{\text{deg}}}{360}\right) \in [0, 1)$$

Negative timestamps wrap cleanly into $[0, 1)$ (for example, $f=1, t=-0.25, \phi=0 \Rightarrow u=0.75$). If floating-point rounding ever turns a tiny negative fraction plus `1` into `1.0`, it is normalized back to `0`.

### Waveform Equations & Boundary Conventions

| Waveform (`WaveformType`) | Formula | Key Values ($\phi = 0, D = 0$) | Boundary Behavior |
| --- | --- | --- | --- |
| `sine` | $A \sin(2\pi ft + \phi) + D$ | $0 \to 0,\; T/4 \to +A,\; T/2 \to 0,\; 3T/4 \to -A$ | Continuous |
| `cosine` | $A \cos(2\pi ft + \phi) + D$ | $0 \to +A,\; T/4 \to 0,\; T/2 \to -A,\; 3T/4 \to 0$ | Continuous |
| `square` | $+A + D$ for $0 \le u < 0.5$, $-A + D$ for $0.5 \le u < 1$ | $0 \to +A,\; 0.5T \to -A,\; T \to +A$ | Right-continuous (50% duty cycle; avoids `sign(sin())` zero glitch) |
| `triangular` | $A(1 - 4|u - 0.5|) + D$ | $0 \to -A,\; T/4 \to 0,\; T/2 \to +A,\; 3T/4 \to 0,\; T \to -A$ | Continuous |
| `sawtooth` | $A(2u - 1) + D$ | $0 \to -A,\; T/4 \to -0.5A,\; T/2 \to 0,\; 3T/4 \to +0.5A$ | Rising ramp; right-continuous reset to $-A+D$ at integer cycles |

## Why Phase Conversion Is Necessary

In Signals and Systems coursework, phase shifts are often entered in degrees (such as `90°` or `180°`). JavaScript's `Math.sin()` and `Math.cos()` expect **radians**, while normalized cycle waveforms expect fractions of one full cycle ($360^\circ$). Internally:

$$\phi_{\text{rad}} = \phi_{\text{deg}} \times \frac{\pi}{180}, \qquad \phi_{\text{cycles}} = \frac{\phi_{\text{deg}}}{360}$$

Equation display helpers in `src/utils/sineDisplay.ts` render substituted phase values in radians (using clean reduced $\pi$ fractions for common angles like `π/2` or `π/4`) so the displayed equation stays dimensionally consistent with $2\pi ft$.

## Functions

### `waveforms.ts`
- **`WAVEFORM_TYPES`**: Ordered readonly list of all supported waveform types.
- **`isWaveformType(value)`**: Runtime type guard for validating `WaveformType`.
- **`calculateSignalValue(time, parameters)`**: Evaluates any `SignalParameters` waveform at time `t`.
- **`generateSignalPoints(parameters, startTime, endTime, pointCount)`**: Generates evenly spaced coordinates across `[startTime, endTime]` (`pointCount` between `2` and `50,000`) using `calculateSignalValue`.
- **`calculateSineValue(time, parameters)`** / **`generateSinePoints(...)`**: Backwards-compatible wrappers that delegate to the generic functions with `waveformType: 'sine'`.

### `plotData.ts`
- **`getRecommendedSignalPointCount(parameters, timeRange, plotWidthPx)`**: Computes adaptive visual plotting resolution for any `SignalParameters`.
- **`generateSignalPlotData(parameters, timeRange, plotWidthPx)`**: Produces a library-independent `SignalPlotData` payload reusing `generateSignalPoints()`.
- **`getRecommendedSinePointCount(...)`** / **`generateSinePlotData(...)`**: Backwards-compatible wrappers delegating to the generic functions with `waveformType: 'sine'`.

## Numerical Safeguards

- **Cycle, angular, and output overflow checks**: `cycles = frequency * time` is checked for finiteness before multiplying by $2\pi$ or adding phase cycles. Final output $A \cdot \text{waveform}(t) + D$ is also checked with `Number.isFinite(...)` and throws a descriptive `RangeError` instead of silently returning `NaN` or `Infinity`.
- **Duration and interpolation safety**: `generateSignalPoints` verifies that `endTime - startTime` is finite, uses normalized ratio interpolation (`startTime + (index / (pointCount - 1)) * duration`), and pins both endpoints directly.
- **Right-continuous wrap guard**: `computeNormalizedCycle` wraps negative timestamps into $[0, 1)$ and clamps rare rounding where `rawFraction + 1 === 1.0` back to `0`.

## Discontinuity Handling (Visualization Layer)

This mathematical layer intentionally evaluates exact right-continuous values at discontinuities for `square` and `sawtooth` waves without smoothing them. In Phase 2.6, `src/utils/chartData.ts` provides `convertSignalPlotDataToChartPoints(plotData, parameters)` to keep Chart.js rendering accurate:

- **`square`**: inserts ordered `(t, leftLimit)` then `(t, rightValue)` pairs at every half-cycle boundary (`ft + φ/360° = k/2`) inside `(startTime, endTime]` so transitions render strictly vertically (never diagonally).
- **`sawtooth`**: inserts ordered `(t, +A + D)` then `(t, -A + D)` pairs at every integer cycle boundary (`ft + φ/360° = k`) inside `(startTime, endTime]`.
- **`triangular`**: inserts exact corner vertices at half-cycle boundaries while avoiding duplicate timestamps (`isStrictlyIncreasing` remains `true`).
- **Safety cap**: `MAX_TRANSITION_EVENTS` (`5,000`) and `MAX_PLOT_POINTS` (`50,000`) guard against unbounded allocations at extreme frequencies or wide time windows.

## Adaptive Plotting Resolution vs. Sampling Frequency

- **Pixel density (`POINTS_PER_PIXEL = 2`)**: Keeps curves crisp across the available screen width (`ceil(plotWidthPx * 2) + 1`).
- **Cycle density (`POINTS_PER_CYCLE = 32`)**: Guarantees enough vertices per cycle (`ceil(cycles * 32) + 1`), clamped between `MIN_PLOT_POINTS` (`2`) and `MAX_PLOT_POINTS` (`50,000`).

`pointCount` controls visual rendering smoothness only. It is **not** a physical sampling frequency ($f_s$). True discrete-time sampling and aliasing (including the Nyquist criterion, $f_s \ge 2 f_{\max}$) will be implemented separately in a later phase.

## Non-Periodic Signals (`nonPeriodicSignals.ts` & `nonPeriodicPlotData.ts`)

Phase 2.7 adds an independent, pure TypeScript engine for five elementary / non-periodic signals using a discriminated union keyed on `signalType`. It keeps ordinary finite-valued signals (`ContinuousNonPeriodicParameters`) strictly separated from the ideal Dirac delta impulse (`UnitImpulseParameters`).

| Signal (`signalType`) | Equation | Parameters & Units | Continuity / Convention |
| --- | --- | --- | --- |
| `'unit-step'` | $x(t) = A\,u(t - t_0) + D$ | `amplitude` ($A$), `timeShift` ($t_0$, s), `dcOffset` ($D$) | Right-continuous: $u(0) = 1$, so $x(t_0) = A + D$ |
| `'ramp'` | $x(t) = m(t - t_0)\,u(t - t_0) + D$ | `slope` ($m$, units/s), `timeShift` ($t_0$, s), `dcOffset` ($D$) | Continuous with a sharp corner at $t_0$ ($x(t_0) = D$) |
| `'exponential'` | $x(t) = A\,e^{a(t - t_r)} + D$ | `amplitude` ($A$), `ratePerSecond` ($a$, s⁻¹), `referenceTime` ($t_r$, s), `dcOffset` ($D$) | **Two-sided** time-shifted exponential (not multiplied by $u(t - t_r)$). $a > 0$ grows, $a < 0$ decays, $a = 0$ is constant at $A + D$. |
| `'sinc'` | $x(t) = A\,\operatorname{sinc}(B(t - t_c)) + D$ | `amplitude` ($A$), `scaleHz` ($B \ge 0$, Hz / s⁻¹), `centerTime` ($t_c$, s), `dcOffset` ($D$) | Normalized $\operatorname{sinc}(z) = \frac{\sin(\pi z)}{\pi z}$ for $z \ne 0$, $\operatorname{sinc}(0) = 1$. Uses a 4th-order Taylor approximation near zero ($|\pi z| < 10^{-4}$). $B = 0$ returns constant $A + D$. |
| `'unit-impulse'` | $x(t) = K\,\delta(t - t_0)$ | `area` ($K$, integral strength), `location` ($t_0$, s) | Ideal Dirac delta distribution — represented exclusively via `UnitImpulsePlotData` |

### Why the Unit Impulse Is Represented Separately

A Dirac delta $\delta(t - t_0)$ is a **distribution**, not an ordinary function with a finite value at $t_0$. Its defining property is its area (integral over all time): $\int_{-\infty}^{\infty} K\delta(t - t_0)\,dt = K$. Because there is no finite amplitude or physical pulse width, SignalScope does **not** accept `UnitImpulseParameters` in `calculateNonPeriodicSignalValue()` or `generateNonPeriodicSignalPoints()`, and does **not** fabricate a tall narrow spike inside a `SignalPoint[]` array. Instead, `generateUnitImpulsePlotData()` returns `{ time, area }` when `location` lies inside `[startTime, endTime]`, or `impulse: null` otherwise.

### Critical-Point Metadata & Adaptive Non-Periodic Plotting

`nonPeriodicPlotData.ts` attaches exact mathematical landmarks alongside uniform sample points so future chart rendering never misses sharp features:

- **`unit-step`** ($t_0 \in (\text{startTime}, \text{endTime}]$): ordered `discontinuity-left` ($D$) and `discontinuity-right` ($A + D$).
- **`ramp`** ($t_0 \in [\text{startTime}, \text{endTime}]$): `corner` ($D$).
- **`sinc`** ($t_c \in [\text{startTime}, \text{endTime}]$): `center` ($A + D$).
- **`exponential`**: smooth everywhere (no extra landmarks).

Adaptive sample density uses:
- Baseline: `NON_PERIODIC_POINTS_PER_PIXEL = 2` points/px.
- Exponential: `POINTS_PER_EXPONENTIAL_EFOLD = 16` points per $|a|\cdot\Delta t$ e-fold change.
- Sinc: `POINTS_PER_SINC_LOBE = 24` points per normalized lobe ($B\cdot\Delta t$).

Space for `criticalPointCount` is reserved inside `MAX_PLOT_POINTS` (`50,000`) so `samplePointCount + criticalPointCount <= 50,000` always holds.

## Phase 2.9 Educational Modules (Outside `src/logic`)

- **`src/utils/timeRange.ts`**: Validates adjustable visible time windows (`-20` to `+20` seconds, minimum span `0.01` s), supplies compact presets (`0 to 2 s`, `−2 to +2 s`, `−1 to +1 s`, `0 to 5 s`), and manages independent per-family `TimeRange` state (`periodic` defaults to `0–2 s`, `non-periodic` defaults to `-2–2 s`).
- **`src/data/signalPresets.ts`**: Typed discriminated-union experiment presets across both families (5 periodic, 7 non-periodic including positive and negative Dirac delta impulses with `area` and `location`, never `amplitude`). Selecting a preset updates only that preset's family parameters and time window.
- **`src/data/signalLearningContent.ts`**: Structured learning notes for all ten signals (definition, equation reused directly from `signalDisplay.ts` / `nonPeriodicDisplay.ts`, key properties, parameter effects, observations, and boundary/special cases).
- **`src/utils/signalLandmarks.ts`**: Lightweight landmark summaries reusing `NonPeriodicPlotData.criticalPoints` and `UnitImpulsePlotData` for non-periodic signals and computing transitions, resets, corners, extrema, and DC/zero crossings for periodic waveforms.

## Discrete-Time Engine (`discreteTime.ts` — Phase 3)

Phase 3 adds a pure TypeScript pointwise sampling engine that reuses `calculateSignalValue()` (periodic) and `calculateNonPeriodicSignalValue()` (ordinary non-periodic) directly without duplicating equations:

$$x[n] = x_c\!\left(\frac{n}{F_s}\right), \qquad T_s = \frac{1}{F_s}, \qquad t_n = \frac{n}{F_s}, \qquad n \in \mathbb{Z}$$

- **Index range (`getDiscreteIndexRange`)**: Computes inclusive integer bounds `nStart = ceil(startTime * Fs)` and `nEnd = floor(endTime * Fs)` with a scale-aware tolerance (`Math.max(1, Math.abs(product)) * 1e-12`) so binary64 rounding at exact integer instants (e.g., `0.29 * 100`) does not drop boundary samples while genuinely out-of-range instants stay excluded.
- **Separate sample limit**: `MAX_DISCRETE_SAMPLES` (`10,000`) bounds a single discrete sequence. It is independent of `MAX_PLOT_POINTS` (`50,000` continuous rendering points) and `MAX_TRANSITION_EVENTS` (`5,000` discontinuity pairs). The UI caps `Fs` to `[0.1, 200]` Hz so even the maximum `40 s` window (`−20` to `+20 s`) produces at most `8,001` samples.
- **Separate discrete unit sample (`generateDiscreteUnitSampleData`)**: `UnitImpulseParameters` (ideal Dirac delta) is excluded at both compile time (`ContinuousNonPeriodicParameters`) and runtime from `generateDiscreteTimeSamples()`. Native discrete impulses use the separate model `x[n] = K δ[n - n0]` with finite weight `K` and safe integer index `n0`.
- **Scope boundary**: Phase 3 visualizes continuous-time, discrete-time, and shared time-axis comparison plots only. Nyquist-rate checks, aliasing detection, reconstruction, Fourier transforms, and signal operations belong to later modules.

## Sampling Theorem, Aliasing, Harmonics & Reconstruction (Phase 4)

Phase 4 adds four pure TypeScript modules with zero React, DOM, or Chart.js dependencies:

- **`samplingTheory.ts`**:
  - **Nyquist frequency (`calculateNyquistFrequency`)**: `fN = Fs / 2` — a property of the **sampler** (half the actual sampling frequency).
  - **Nyquist rate (`calculateNyquistRate`)**: `Fs,min = 2 * fmax` — a property of the **signal** (minimum theoretical sampling frequency for an ideal band-limited signal).
  - **Sampling assessment (`assessSampling`, `assessNonBandLimitedSampling`)**: Classifies `above-nyquist`, `at-nyquist`, `below-nyquist`, `not-band-limited`, or `unknown` using a scale-aware floating-point tolerance (`1e-9`). Notes explicitly that equality (`Fs = 2 * fmax`) can produce phase ambiguity and recommends sampling above the boundary in practice.
  - **Non-periodic bandwidth guidance (`getNonPeriodicBandwidthGuidance`)**: Marks `unit-step`, `ramp`, `exponential`, and `unit-impulse` as not strictly band-limited (never inventing a finite Nyquist rate). Uses `fmax = |B| / 2` for the existing normalized `sinc(B(t − tc))` definition (`sinc(u) = sin(πu)/(πu)`).
- **`aliasing.ts`**:
  - **Exact frequency folding (`calculateAliasedFrequency`)**: `f_folded = ((f + Fs / 2) mod Fs) − Fs / 2`, `f_alias = |f_folded| ∈ [0, Fs/2]`. Never uses the incorrect `|f − fN|` shortcut.
  - **Phase-correct alias tone (`createAliasToneParameters`)**: For undersampled pure `sine` and `cosine` waves only, produces an equivalent lower-frequency parameter object matching the original at every sample instant `t = n / Fs` (when `f_folded < 0`, sine phase becomes `180° − φ` and cosine phase becomes `−φ`). Returns `null` for non-sinusoids and non-aliased tones.
- **`harmonicAnalysis.ts`**:
  - Lists up to `MAX_HARMONIC_COMPONENTS` (`12`) non-zero harmonics (`fn = n * f0`): fundamental only for sine/cosine, odd harmonics for square/triangular, all integer harmonics for sawtooth. Classifies each relative to `fN` and reports folded alias frequencies for components above `fN`. Explains why `Fs ≥ 2 * f0` alone does not guarantee perfect reconstruction of ideal non-sinusoidal waveforms.
- **`reconstruction.ts`**:
  - Reconstructs exclusively from Phase 3's discrete sample array `x[n]` (never from original continuous parameters) using a **Lanczos-windowed sinc approximation**: `L(u) = sinc(u) · sinc(u / a)` for `|u| < a` (default radius `a = 28`, bounds `[4, 64]`).
  - Evaluates only the local neighborhood around each output time (`O(radius)` per point), validates strict ascending unit-indexed uniform samples, flags `hasEdgeTruncation` near finite window boundaries, and caps output at `MAX_RECONSTRUCTION_POINTS` (`2,000`).
  - **Unit impulse exception**: Never reconstructs the discrete unit sample `K δ[n − n₀]` as a continuous-time Dirac delta `K δ(t − t₀)`.

## Fourier Series Laboratory (Phase 5A & 5B)

- **`fourierSeries.ts` (Phase 5A)**:
  - Pure analytical engine supporting all five periodic waveforms (`sine`, `cosine`, `square`, `triangular`, `sawtooth`) for harmonic orders `1–50` (default `5`). Reuses `SignalParameters`, `SignalPoint`, `WaveformType`, and `TimeRange` without altering Phase 1–4 math.
- **Phase 5B Integration Adapters (Outside `src/logic`)**:
  - `src/utils/fourierDisplay.ts`: Formatting helpers, harmonic component counting, Phase 4 Nyquist classification (`calculateNyquistFrequency()`), stale harmonic-selection clearing, Gibbs-safe Y-axis bounds, and workspace tab state helpers.
  - `src/utils/fourierChartData.ts`: Harmonic-aware plotting resolution capped at `MAX_FOURIER_PLOT_POINTS` (`3,000`), independent original-waveform conversion (discontinuities preserved), smooth raw Fourier approximation (never discontinuity-injected), optional single-harmonic overlay, and `isNormalizedSafe: false`.
  - UI components (`FourierSeriesWorkspace`, `FourierControls`, `FourierComparisonChart`, `FourierSpectrumChart`, `FourierLearningPanel`, `GibbsPhenomenonPanel`) live under the separate `Fourier Series` top-level tab in `/lab`, keeping the `Signal Generator` tab and its `Continuous-Time | Discrete-Time | Compare` modes unchanged.

## Running Tests

```bash
npm test
```

Tests run using Node's built-in test runner via `tsx` (all suites listed in `package.json` `"test"` script), requiring no extra test-framework dependencies.

## Visualization Boundary

Chart.js formatting lives outside `src/logic/` in `src/utils/chartData.ts` (continuous plots), `src/utils/discreteChartData.ts` (stem and comparison plots), and `src/utils/fourierChartData.ts` (Phase 5B Fourier overlays). Continuous plots convert both `SignalPlotData` (periodic) and `NonPeriodicPlotData` (merging exact `criticalPoints`) into `{ x, y }` points for `src/components/charts/SignalLineChart.tsx`. Discrete-time stem plots render on Canvas via `src/components/charts/DiscreteTimeStemChart.tsx` using a batched Chart.js stem plugin (`src/components/charts/stemPlugin.ts`), while shared time-axis comparisons render via `src/components/charts/SignalComparisonChart.tsx` (`normalized: false`). Fourier comparisons and single-canvas Nyquist-annotated spectra render via `src/components/charts/FourierComparisonChart.tsx` and `src/components/charts/FourierSpectrumChart.tsx`. Ideal Dirac delta impulses remain exclusively in `src/components/charts/UnitImpulseVisualization.tsx` (SVG). Display, orchestration, and educational modules live in `src/utils/signalDisplay.ts`, `src/utils/nonPeriodicDisplay.ts`, `src/utils/samplingDisplay.ts`, `src/utils/samplingAnalysis.ts`, `src/utils/fourierDisplay.ts`, `src/data/discreteTimeLearningContent.ts`, `src/data/samplingTheoryContent.ts`, and `src/data/fourierSeriesContent.ts`. All files in `src/logic/` remain completely independent of React and Chart.js.
