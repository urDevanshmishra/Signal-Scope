import { AlertTriangle, Waves } from 'lucide-react';
import { getGibbsPhenomenonGuide } from '../../data/fourierSeriesContent';
import type { WaveformType } from '../../logic/waveforms';

export interface GibbsPhenomenonPanelProps {
  waveformType: WaveformType;
}

export function GibbsPhenomenonPanel({ waveformType }: GibbsPhenomenonPanelProps) {
  const guide = getGibbsPhenomenonGuide(waveformType);
  const Icon = guide.hasJumpDiscontinuity ? AlertTriangle : Waves;

  return (
    <section
      className={`lab-learning-card lab-gibbs-card${guide.hasJumpDiscontinuity ? ' is-discontinuous' : ''}`}
      aria-labelledby="gibbs-heading"
    >
      <div className="lab-learning-header">
        <div className="lab-learning-title-row">
          <Icon
            size={15}
            strokeWidth={2}
            className={guide.hasJumpDiscontinuity ? 'lab-gibbs-icon-warn' : 'lab-learning-icon'}
            aria-hidden="true"
          />
          <h3 id="gibbs-heading" className="lab-info-heading">
            {guide.headline}
          </h3>
        </div>
      </div>

      <p className="lab-learning-text">{guide.summary}</p>
      <ul className="lab-learning-list">
        {guide.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
