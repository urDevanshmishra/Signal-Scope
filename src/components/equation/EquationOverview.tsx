import { BookOpen } from 'lucide-react';
import type { ExpressionAnalysis } from '../../logic/expressionParser';

export interface EquationOverviewProps {
  analysis: ExpressionAnalysis;
}

function formatNumberCompact(value: number, maxDecimals = 3): string {
  const clean = Math.abs(value) < 1e-12 ? 0 : value;
  return Number(clean.toFixed(maxDecimals)).toString();
}

export function EquationOverview({ analysis }: EquationOverviewProps) {
  const sinusoid = analysis.sinusoidParameters;

  return (
    <section className="lab-learning-card lab-eq-overview-card" aria-labelledby="eq-overview-heading">
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <BookOpen size={15} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <h3 id="eq-overview-heading" className="lab-info-heading">
            Equation Overview
          </h3>
        </div>
      </div>

      <p className="lab-learning-text">{analysis.summary}</p>

      <div className="lab-eq-overview-grid">
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Variable</span>
          <p className="lab-prop-value lab-prop-value-mono">
            {analysis.variable ? `${analysis.variable} (time)` : 'None (constant)'}
          </p>
        </div>
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Functions</span>
          <p className="lab-prop-value lab-prop-value-mono">
            {analysis.functions.length > 0 ? analysis.functions.join(', ') : 'None'}
          </p>
        </div>
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Constants</span>
          <p className="lab-prop-value lab-prop-value-mono">
            {analysis.constants.length > 0 ? analysis.constants.join(', ') : 'None'}
          </p>
        </div>
        <div className="lab-fourier-readout-cell">
          <span className="lab-prop-label">Operators</span>
          <p className="lab-prop-value lab-prop-value-mono">
            {analysis.operators.length > 0 ? analysis.operators.join('  ') : 'None'}
          </p>
        </div>
      </div>

      {sinusoid ? (
        <div className="lab-eq-sinusoid-box" role="region" aria-label="Detected sinusoid parameters">
          <h4 className="lab-learning-subheading">
            Recognised {sinusoid.kind === 'sine' ? 'Sine' : 'Cosine'} Parameters
          </h4>
          <div className="lab-eq-overview-grid">
            <div className="lab-fourier-readout-cell">
              <span className="lab-prop-label">Amplitude (A)</span>
              <p className="lab-prop-value lab-prop-value-mono">
                {formatNumberCompact(sinusoid.amplitude)}
              </p>
            </div>
            <div className="lab-fourier-readout-cell">
              <span className="lab-prop-label">Frequency (f)</span>
              <p className="lab-prop-value lab-prop-value-mono">
                {formatNumberCompact(sinusoid.frequencyHz)} Hz
              </p>
            </div>
            <div className="lab-fourier-readout-cell">
              <span className="lab-prop-label">Phase (φ)</span>
              <p className="lab-prop-value lab-prop-value-mono">
                {formatNumberCompact(sinusoid.phaseRadians)} rad ({formatNumberCompact(sinusoid.phaseDegrees, 1)}°)
              </p>
            </div>
            <div className="lab-fourier-readout-cell">
              <span className="lab-prop-label">DC Offset (D)</span>
              <p className="lab-prop-value lab-prop-value-mono">
                {formatNumberCompact(sinusoid.dcOffset)}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
