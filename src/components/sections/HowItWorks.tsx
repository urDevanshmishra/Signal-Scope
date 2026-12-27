import { Activity, ChevronRight, LineChart, SlidersHorizontal } from 'lucide-react';
import { WORKFLOW_STEPS, type WorkflowStep } from '../../data/landingData';
import { SectionHeading } from '../ui/SectionHeading';

function renderStepIcon(icon: WorkflowStep['icon']) {
  switch (icon) {
    case 'signal':
      return <Activity size={18} strokeWidth={2} aria-hidden="true" />;
    case 'sliders':
      return <SlidersHorizontal size={18} strokeWidth={2} aria-hidden="true" />;
    case 'chart':
      return <LineChart size={18} strokeWidth={2} aria-hidden="true" />;
  }
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section-block">
      <div className="content-container">
        <SectionHeading kicker="03 / WORKFLOW" title="How It Works" />

        <div className="steps-grid">
          {WORKFLOW_STEPS.map((step, index) => (
            <div key={step.number} className="step-wrapper">
              <article className="step-card">
                <div className="step-header">
                  <div className="icon-box">{renderStepIcon(step.icon)}</div>
                  <span className="step-number">{step.number}</span>
                </div>
                <h3 className="step-title">{step.title}</h3>
                <p className="step-desc">{step.description}</p>
              </article>

              {index < WORKFLOW_STEPS.length - 1 ? (
                <span className="step-connector" aria-hidden="true">
                  <ChevronRight size={13} strokeWidth={2.2} />
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
