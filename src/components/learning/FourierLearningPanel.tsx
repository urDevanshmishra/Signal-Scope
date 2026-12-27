import { BookOpen } from 'lucide-react';
import {
  FOURIER_SERIES_BASICS,
  getFourierWaveformGuide,
} from '../../data/fourierSeriesContent';
import type { FourierSeriesData } from '../../logic/fourierSeries';
import {
  formatFourierCoefficient,
  formatHarmonicFrequency,
} from '../../utils/fourierDisplay';
import { getWaveformDisplayName } from '../../utils/signalDisplay';

export interface FourierLearningPanelProps {
  seriesData: FourierSeriesData;
}

export function FourierLearningPanel({ seriesData }: FourierLearningPanelProps) {
  const waveformGuide = getFourierWaveformGuide(seriesData.waveformType);
  const waveformName = getWaveformDisplayName(seriesData.waveformType);
  const componentCount = seriesData.terms.length;

  return (
    <section className="lab-learning-card" aria-labelledby="fourier-learning-heading">
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <BookOpen size={15} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <h3 id="fourier-learning-heading" className="lab-info-heading">
            Fourier Series Guide · {waveformName}
          </h3>
        </div>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">What is Fourier Series?</h4>
        <p className="lab-learning-text">{FOURIER_SERIES_BASICS.whatIsFourier}</p>
        <p className="lab-learning-equation">{FOURIER_SERIES_BASICS.generalEquation}</p>
        <p className="lab-control-hint">{FOURIER_SERIES_BASICS.finiteSumNote}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Fundamental &amp; Harmonics</h4>
        <p className="lab-theory-inline-eq">
          {FOURIER_SERIES_BASICS.fundamentalEquation} &nbsp;·&nbsp;{' '}
          {FOURIER_SERIES_BASICS.harmonicsEquation}
        </p>
        <p className="lab-learning-text">
          {FOURIER_SERIES_BASICS.fundamentalNote} {FOURIER_SERIES_BASICS.harmonicsNote}
        </p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Fourier Coefficients</h4>
        <p className="lab-learning-text">{FOURIER_SERIES_BASICS.coefficientsNote}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">{waveformName} Harmonic Pattern</h4>
        <p className="lab-theory-inline-eq">
          {waveformGuide.harmonicPattern} &nbsp;·&nbsp; {waveformGuide.amplitudeDecay}
        </p>
        <p className="lab-learning-text">{waveformGuide.summary}</p>
        <p className="lab-control-hint">{waveformGuide.tip}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Progressive Approximation</h4>
        <p className="lab-learning-text">
          Increasing N adds higher-frequency sinusoidal terms to the finite sum. Currently{' '}
          <strong>N = {seriesData.maxHarmonicOrder}</strong> includes{' '}
          <strong>
            {componentCount} non-zero {componentCount === 1 ? 'component' : 'components'}
          </strong>
          {seriesData.fundamentalFrequencyHz > 0
            ? ` for f₀ = ${formatHarmonicFrequency(seriesData.fundamentalFrequencyHz)}.`
            : '.'}
        </p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">DC Component</h4>
        <p className="lab-learning-text">
          {FOURIER_SERIES_BASICS.dcComponentNote} Active DC offset:{' '}
          <span className="lab-prop-value-mono">
            {formatFourierCoefficient(seriesData.dcOffset)}
          </span>
          {seriesData.fundamentalFrequencyHz === 0
            ? ` (evaluated constant value at t = 0: ${formatFourierCoefficient(seriesData.dcComponent)}).`
            : '.'}
        </p>
      </div>

      {seriesData.fundamentalFrequencyHz === 0 ? (
        <div className="lab-learning-section">
          <h4 className="lab-learning-subheading">Zero Frequency (Constant Signal)</h4>
          <p className="lab-analysis-callout">{FOURIER_SERIES_BASICS.zeroFrequencyNote}</p>
        </div>
      ) : null}

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Sampling Connection</h4>
        <p className="lab-learning-text">
          {FOURIER_SERIES_BASICS.samplingConnectionNote}{' '}
          {seriesData.waveformType !== 'sine' && seriesData.waveformType !== 'cosine'
            ? FOURIER_SERIES_BASICS.nonBandLimitedNote
            : ''}
        </p>
      </div>
    </section>
  );
}
