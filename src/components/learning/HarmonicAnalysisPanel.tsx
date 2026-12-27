import type { HarmonicAnalysisResult, HarmonicNyquistStatus } from '../../logic/harmonicAnalysis';
import { formatFrequencyHz } from '../../utils/samplingAnalysis';

export interface HarmonicAnalysisPanelProps {
  analysis: HarmonicAnalysisResult;
}

const STATUS_LABELS: Record<HarmonicNyquistStatus, string> = {
  'below-nyquist': 'Below fN',
  'at-nyquist': 'At fN',
  'above-nyquist': 'Above fN (aliases)',
};

export function HarmonicAnalysisPanel({ analysis }: HarmonicAnalysisPanelProps) {
  const maxDisplayedFrequency = Math.max(
    analysis.nyquistFrequencyHz,
    ...analysis.harmonics.map((h) => h.frequencyHz),
    1,
  );
  const nyquistPercent = Math.min(100, (analysis.nyquistFrequencyHz / maxDisplayedFrequency) * 100);

  return (
    <div className="lab-harmonics-block">
      <div className="lab-harmonics-header">
        <h4 className="lab-learning-subheading">Harmonic Components (first {analysis.harmonics.length || 12})</h4>
        <span className="lab-harmonics-rule">{analysis.componentRule}</span>
      </div>

      <p className="lab-learning-text">{analysis.summary}</p>

      {analysis.harmonics.length > 0 ? (
        <ul className="lab-harmonics-list" aria-label="Harmonic frequencies relative to Nyquist frequency">
          {analysis.harmonics.map((component) => {
            const widthPercent = Math.max(
              3,
              Math.min(100, (component.frequencyHz / maxDisplayedFrequency) * 100),
            );
            return (
              <li
                key={component.order}
                className={`lab-harmonic-row is-${component.status}`}
              >
                <div className="lab-harmonic-meta">
                  <span className="lab-harmonic-order">n = {component.order}</span>
                  <span className="lab-harmonic-freq">{formatFrequencyHz(component.frequencyHz)}</span>
                  <span className={`lab-harmonic-badge is-${component.status}`}>
                    {STATUS_LABELS[component.status]}
                  </span>
                  {component.aliasedFrequencyHz !== null ? (
                    <span className="lab-harmonic-alias">
                      → {formatFrequencyHz(component.aliasedFrequencyHz)}
                    </span>
                  ) : null}
                </div>
                <div className="lab-harmonic-bar-track" aria-hidden="true">
                  <span
                    className={`lab-harmonic-bar-fill is-${component.status}`}
                    style={{ width: `${widthPercent}%` }}
                  />
                  <span
                    className="lab-harmonic-nyquist-line"
                    style={{ left: `${nyquistPercent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}

      <p className="lab-control-hint lab-harmonic-footnote">
        Dashed line marks fN = {formatFrequencyHz(analysis.nyquistFrequencyHz)}.{' '}
        {analysis.bandLimitNote}
      </p>
    </div>
  );
}
