import { MATH_PARAMETERS } from '../../data/landingData';
import { MathWaveformSVG } from '../ui/MathWaveformSVG';
import { SectionHeading } from '../ui/SectionHeading';

export function MathShowcase() {
  return (
    <section id="mathematics" className="section-block">
      <div className="content-container">
        <div className="math-grid">
          <div>
            <SectionHeading kicker="02 / MATHEMATICS" title="Mathematics Meets Visualization" />
            <p className="math-description">
              Change a parameter. Observe the waveform. Understand the mathematics.
            </p>

            <div className="param-tiles">
              {MATH_PARAMETERS.map((param) => (
                <div key={param.symbol} className="param-tile">
                  <span className="param-symbol" style={{ color: param.color }}>
                    {param.symbol}
                  </span>
                  <span className="param-label">{param.name}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="math-card">
            <p className="math-card-label">EQUATION</p>
            <p className="math-equation" aria-label="x of t equals A sine of 2 pi f t plus phi">
              x(t) = <span style={{ color: '#38BDF8' }}>A</span> sin(2π
              <span style={{ color: '#818CF8' }}>f</span>t +{' '}
              <span style={{ color: '#22D3EE' }}>φ</span>)
            </p>
            <div className="math-wave-frame">
              <MathWaveformSVG />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
