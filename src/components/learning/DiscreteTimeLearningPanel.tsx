import { Layers } from 'lucide-react';
import {
  DISCRETE_IMPULSE_EDUCATION_NOTE,
  getRepresentationLearningContent,
} from '../../data/discreteTimeLearningContent';
import type { RepresentationMode } from '../../utils/samplingDisplay';

export interface DiscreteTimeLearningPanelProps {
  mode: RepresentationMode;
  isImpulse?: boolean;
}

export function DiscreteTimeLearningPanel({
  mode,
  isImpulse = false,
}: DiscreteTimeLearningPanelProps) {
  const content = getRepresentationLearningContent(mode);

  return (
    <section className="lab-learning-card" aria-labelledby="representation-learning-heading">
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <Layers size={15} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <h3 id="representation-learning-heading" className="lab-info-heading">
            {content.heading}
          </h3>
        </div>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Core Relationship</h4>
        <p className="lab-learning-equation">{content.equation}</p>
        <p className="lab-learning-text">{content.summary}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Key Concepts</h4>
        <ul className="lab-learning-list">
          {content.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Plotting Resolution vs. Sampling Frequency</h4>
        <p className="lab-learning-text">{content.distinctionNote}</p>
      </div>

      {isImpulse ? (
        <div className="lab-learning-section">
          <h4 className="lab-learning-subheading">Dirac Delta vs. Discrete Unit Sample</h4>
          <p className="lab-learning-text">{DISCRETE_IMPULSE_EDUCATION_NOTE}</p>
        </div>
      ) : null}

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Scope Note</h4>
        <p className="lab-control-hint">{content.scopeNote}</p>
      </div>
    </section>
  );
}
