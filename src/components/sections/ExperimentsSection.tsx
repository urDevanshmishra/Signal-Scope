import { EXPERIMENTS } from '../../data/landingData';
import { ExperimentCard } from '../ui/ExperimentCard';
import { SectionHeading } from '../ui/SectionHeading';

export function ExperimentsSection() {
  return (
    <section id="experiments" className="section-block">
      <div className="content-container">
        <SectionHeading kicker="01 / EXPERIMENTS" title="What Can You Explore?" />

        <div className="experiments-grid">
          {EXPERIMENTS.map((experiment) => (
            <ExperimentCard key={experiment.id} experiment={experiment} />
          ))}
        </div>
      </div>
    </section>
  );
}
