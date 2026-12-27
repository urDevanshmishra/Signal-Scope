import { BookOpenCheck } from 'lucide-react';
import { SAMPLING_THEOREM_CONCEPTS } from '../../data/samplingTheoryContent';
import { calculateNyquistFrequency } from '../../logic/samplingTheory';
import { formatFrequencyHz } from '../../utils/samplingAnalysis';
import { formatSamplingInterval } from '../../utils/samplingDisplay';

export interface SamplingTheoryPanelProps {
  samplingFrequencyHz: number;
}

export function SamplingTheoryPanel({ samplingFrequencyHz }: SamplingTheoryPanelProps) {
  const nyquistFrequencyHz = calculateNyquistFrequency(samplingFrequencyHz);
  const samplingInterval = 1 / samplingFrequencyHz;

  return (
    <section className="lab-learning-card" aria-labelledby="sampling-theory-heading">
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <BookOpenCheck
            size={15}
            strokeWidth={2}
            className="lab-learning-icon"
            aria-hidden="true"
          />
          <h3 id="sampling-theory-heading" className="lab-info-heading">
            Sampling Theorem Reference
          </h3>
        </div>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Current Sampler Settings</h4>
        <div className="lab-theory-live-grid">
          <div className="lab-theory-live-item">
            <span className="lab-prop-label">Fₛ</span>
            <span className="lab-prop-value lab-prop-value-mono">
              {formatFrequencyHz(samplingFrequencyHz)}
            </span>
          </div>
          <div className="lab-theory-live-item">
            <span className="lab-prop-label">Tₛ = 1/Fₛ</span>
            <span className="lab-prop-value lab-prop-value-mono">
              {formatSamplingInterval(samplingInterval)}
            </span>
          </div>
          <div className="lab-theory-live-item">
            <span className="lab-prop-label">fN = Fₛ/2</span>
            <span className="lab-prop-value lab-prop-value-mono">
              {formatFrequencyHz(nyquistFrequencyHz)}
            </span>
          </div>
        </div>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Key Definitions</h4>
        <dl className="lab-learning-params">
          {SAMPLING_THEOREM_CONCEPTS.map((entry) => (
            <div key={entry.id} className="lab-learning-param-row">
              <dt className="lab-learning-param-term">
                <span>{entry.term}</span>
              </dt>
              {entry.equation ? (
                <dd className="lab-theory-inline-eq">{entry.equation}</dd>
              ) : null}
              <dd className="lab-learning-param-desc">{entry.definition}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
