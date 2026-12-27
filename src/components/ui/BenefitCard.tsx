import { Clock, Compass, FlaskConical, Lightbulb } from 'lucide-react';
import type { BenefitItem } from '../../data/landingData';

interface BenefitCardProps {
  benefit: BenefitItem;
}

function renderBenefitIcon(icon: BenefitItem['icon']) {
  switch (icon) {
    case 'flask':
      return <FlaskConical size={18} strokeWidth={1.9} aria-hidden="true" />;
    case 'lightbulb':
      return <Lightbulb size={18} strokeWidth={1.9} aria-hidden="true" />;
    case 'transform':
      return <Compass size={18} strokeWidth={1.9} aria-hidden="true" />;
    case 'clock':
      return <Clock size={18} strokeWidth={1.9} aria-hidden="true" />;
  }
}

export function BenefitCard({ benefit }: BenefitCardProps) {
  return (
    <div className="benefit-card">
      <div className="icon-box">{renderBenefitIcon(benefit.icon)}</div>
      <p className="benefit-text">{benefit.text}</p>
    </div>
  );
}
