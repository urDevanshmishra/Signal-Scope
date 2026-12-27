import { ArrowRight } from 'lucide-react';
import { Button } from '../ui/Button';
import { HeroWaveformSVG } from '../ui/WaveformSVG';

export function HeroSection() {
  const handleDiscoverClick = () => {
    const target = document.getElementById('experiments');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section id="home" className="hero-section">
      <div className="content-container">
        <div className="hero-grid">
          <div>
            <p className="hero-kicker">
              <span className="hero-kicker-line" aria-hidden="true" />
              <span>AN INTERACTIVE SIGNALS &amp; SYSTEMS PLAYGROUND</span>
            </p>

            <h1 className="hero-heading">
              <span className="hero-heading-primary">
                Understand
                <br />
                Signals.
              </span>
              <span className="hero-heading-secondary">
                See What
                <br />
                Mathematics
                <br />
                Can&apos;t Show
                <br />
                Alone.
              </span>
            </h1>

            <p className="hero-description">
              Generate, transform and explore electrical signals through an interactive virtual
              laboratory designed for the next generation of engineers.
            </p>

            <div className="hero-actions">
              <Button to="/lab" variant="primary">
                <span>Explore the Laboratory</span>
                <ArrowRight size={15} strokeWidth={2.2} aria-hidden="true" />
              </Button>
              <Button variant="secondary" onClick={handleDiscoverClick}>
                Discover Experiments
              </Button>
            </div>
          </div>

          <div className="scope-frame">
            <div className="scope-card">
              <div className="scope-card-header">
                <span className="scope-status">
                  <span className="scope-dot" aria-hidden="true" />
                  <span>SCOPE · CH1</span>
                </span>
                <span>x(t)</span>
              </div>

              <div className="scope-screen">
                <HeroWaveformSVG />
              </div>

              <div className="scope-legend" aria-label="Waveform legend">
                <span className="scope-legend-item">
                  <span className="legend-line" aria-hidden="true" />
                  <span>Continuous x(t)</span>
                </span>
                <span className="scope-legend-item">
                  <span className="legend-dot" aria-hidden="true" />
                  <span>Discrete x[n]</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
