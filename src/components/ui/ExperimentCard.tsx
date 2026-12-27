import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ExperimentItem } from '../../data/landingData';
import { SignalPreviewSVG } from './SignalPreviewSVG';

interface ExperimentCardProps {
  experiment: ExperimentItem;
}

export function ExperimentCard({ experiment }: ExperimentCardProps) {
  return (
    <Link to={experiment.labPath} className="experiment-card">
      <div>
        <div className="experiment-visual">
          <SignalPreviewSVG type={experiment.visualType} />
        </div>
        <h3 className="experiment-title">{experiment.title}</h3>
        <p className="experiment-desc">{experiment.description}</p>
      </div>

      <div className="experiment-footer">
        <span className="experiment-arrow" aria-hidden="true">
          <ArrowRight size={14} strokeWidth={2} />
        </span>
      </div>
    </Link>
  );
}
