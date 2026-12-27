import { ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { CtaWaveBackgroundSVG } from '../ui/WaveformSVG';

export function FinalCTA() {
  return (
    <section className="cta-section" aria-labelledby="cta-heading">
      <div className="content-container">
        <div className="cta-panel">
          <CtaWaveBackgroundSVG />

          <div className="cta-content">
            <p className="section-kicker">GET STARTED</p>
            <h2 id="cta-heading" className="cta-heading">
              Your Signals Laboratory Is Ready.
            </h2>
            <p className="cta-desc">Start experimenting with Signals and Systems.</p>
            <Button to="/lab" variant="primary">
              <span>Enter SignalScope</span>
              <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
