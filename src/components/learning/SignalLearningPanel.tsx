import { BookOpen } from 'lucide-react';
import type { SignalLearningEntry } from '../../data/signalLearningContent';

export interface SignalLearningPanelProps {
  content: SignalLearningEntry;
}

export function SignalLearningPanel({ content }: SignalLearningPanelProps) {
  return (
    <section className="lab-learning-card" aria-labelledby="signal-learning-heading">
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <BookOpen size={15} strokeWidth={2} className="lab-learning-icon" aria-hidden="true" />
          <h3 id="signal-learning-heading" className="lab-info-heading">
            Learning Notes · {content.title}
          </h3>
        </div>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Definition</h4>
        <p className="lab-learning-text">{content.definition}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Mathematical Equation</h4>
        <p className="lab-learning-equation">{content.equation}</p>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Key Properties</h4>
        <ul className="lab-learning-list">
          {content.properties.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Parameter Effects</h4>
        <dl className="lab-learning-params">
          {content.parameterEffects.map((param) => (
            <div key={param.symbol} className="lab-learning-param-row">
              <dt className="lab-learning-param-term">
                <span className="lab-slider-symbol">{param.symbol}</span>
                <span>{param.name}</span>
              </dt>
              <dd className="lab-learning-param-desc">{param.effect}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Important Observations</h4>
        <ul className="lab-learning-list">
          {content.observations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="lab-learning-section">
        <h4 className="lab-learning-subheading">Boundary &amp; Special Cases</h4>
        <ul className="lab-learning-list">
          {content.specialCases.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
