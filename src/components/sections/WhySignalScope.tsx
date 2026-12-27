import { BENEFITS } from '../../data/landingData';
import { BenefitCard } from '../ui/BenefitCard';
import { SectionHeading } from '../ui/SectionHeading';

export function WhySignalScope() {
  return (
    <section id="about" className="section-block">
      <div className="content-container">
        <div className="why-grid">
          <SectionHeading kicker="04 / ABOUT" title="Why SignalScope?" />

          <div className="benefits-grid">
            {BENEFITS.map((benefit) => (
              <BenefitCard key={benefit.id} benefit={benefit} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
