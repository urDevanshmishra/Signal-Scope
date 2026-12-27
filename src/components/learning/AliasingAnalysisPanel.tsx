import { Activity } from 'lucide-react';
import type { SamplingStatus } from '../../logic/samplingTheory';
import {
  formatFrequencyHz,
  type SamplingAnalysisSummary,
} from '../../utils/samplingAnalysis';
import { HarmonicAnalysisPanel } from './HarmonicAnalysisPanel';

export interface AliasingAnalysisPanelProps {
  analysis: SamplingAnalysisSummary;
}

const STATUS_BADGE_LABELS: Record<SamplingStatus, string> = {
  'above-nyquist': 'Above Nyquist',
  'at-nyquist': 'At Nyquist Boundary',
  'below-nyquist': 'Aliasing Occurs',
  'not-band-limited': 'Not Band-Limited',
  unknown: 'Unknown Bandwidth',
};

export function AliasingAnalysisPanel({ analysis }: AliasingAnalysisPanelProps) {
  const { assessment } = analysis;

  return (
    <section className="lab-analysis-card" aria-labelledby="aliasing-analysis-heading">
      <div className="lab-analysis-header">
        <div className="lab-learning-title-row">
          <Activity size={15} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <h3 id="aliasing-analysis-heading" className="lab-info-heading">
            Sampling &amp; Aliasing Analysis
          </h3>
        </div>
        <span className={`lab-status-badge is-${assessment.status}`}>
          {STATUS_BADGE_LABELS[assessment.status]}
        </span>
      </div>

      {analysis.kind === 'sinusoid' ? (
        <dl className="lab-analysis-table">
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Original Signal Frequency</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(analysis.aliasResult.originalFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Sampling Frequency (Fₛ)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.samplingFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Nyquist Frequency (fN = Fₛ/2)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.nyquistFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Nyquist Rate (2·fmax)</dt>
            <dd className="lab-landmark-value">
              {assessment.nyquistRateHz !== null
                ? formatFrequencyHz(assessment.nyquistRateHz)
                : 'None'}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Apparent Alias Frequency</dt>
            <dd
              className={`lab-landmark-value${analysis.isAliased ? ' is-warning-text' : ''}`}
            >
              {analysis.isAliased
                ? formatFrequencyHz(analysis.aliasResult.aliasFrequencyHz)
                : 'None (no folding)'}
            </dd>
          </div>
          {analysis.isAliased && analysis.aliasParameters ? (
            <div className="lab-analysis-cell">
              <dt className="lab-prop-label">Equivalent Alias Phase</dt>
              <dd className="lab-landmark-value">
                {Number(analysis.aliasParameters.phaseDegrees.toFixed(2))}°
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      {analysis.kind === 'band-limited-sinc' ? (
        <dl className="lab-analysis-table">
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Bandwidth Support (fmax = |B|/2)</dt>
            <dd className="lab-landmark-value">
              {assessment.maxFrequencyHz !== null
                ? formatFrequencyHz(assessment.maxFrequencyHz)
                : 'None'}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Sampling Frequency (Fₛ)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.samplingFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Nyquist Frequency (fN = Fₛ/2)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.nyquistFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Nyquist Rate (2·fmax)</dt>
            <dd className="lab-landmark-value">
              {assessment.nyquistRateHz !== null
                ? formatFrequencyHz(assessment.nyquistRateHz)
                : 'None'}
            </dd>
          </div>
        </dl>
      ) : null}

      {analysis.kind === 'non-band-limited' || analysis.kind === 'harmonic-periodic' ? (
        <dl className="lab-analysis-table">
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Sampling Frequency (Fₛ)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.samplingFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Nyquist Frequency (fN = Fₛ/2)</dt>
            <dd className="lab-landmark-value">
              {formatFrequencyHz(assessment.nyquistFrequencyHz)}
            </dd>
          </div>
          <div className="lab-analysis-cell">
            <dt className="lab-prop-label">Finite Nyquist Rate</dt>
            <dd className="lab-landmark-value is-warning-text">None (not band-limited)</dd>
          </div>
        </dl>
      ) : null}

      <div className="lab-analysis-notes">
        <p className="lab-learning-text">{assessment.explanation}</p>
        <p className="lab-control-hint">{assessment.practicalGuidance}</p>
      </div>

      {analysis.kind === 'harmonic-periodic' ? (
        <HarmonicAnalysisPanel analysis={analysis.harmonics} />
      ) : null}

      {analysis.kind === 'sinusoid' && analysis.isAliased ? (
        <p className="lab-analysis-callout is-warning" role="status">
          In Compare mode, the amber dashed curve shows the exact{' '}
          {formatFrequencyHz(analysis.aliasResult.aliasFrequencyHz)} alias tone with matching sample
          values at every tₙ = n / Fₛ.
        </p>
      ) : null}
    </section>
  );
}
