import type { SignalLandmarkSummary } from '../../utils/signalLandmarks';

export interface SignalLandmarksProps {
  summary: SignalLandmarkSummary;
}

export function SignalLandmarks({ summary }: SignalLandmarksProps) {
  return (
    <section className="lab-landmarks-card" aria-labelledby="signal-landmarks-heading">
      <div className="lab-landmarks-header">
        <h3 id="signal-landmarks-heading" className="lab-info-heading">
          {summary.heading}
        </h3>
      </div>

      <p className="lab-landmarks-note">{summary.note}</p>

      <dl className="lab-landmarks-grid">
        {summary.items.map((item) => (
          <div key={item.label} className="lab-landmark-item">
            <dt className="lab-prop-label">{item.label}</dt>
            <dd className="lab-landmark-value">{item.value}</dd>
            {item.detail ? <span className="lab-landmark-detail">{item.detail}</span> : null}
          </div>
        ))}
      </dl>
    </section>
  );
}
