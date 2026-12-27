import { RECONSTRUCTION_EXPLANATION } from '../../data/samplingTheoryContent';
import { DEFAULT_RECONSTRUCTION_RADIUS } from '../../logic/reconstruction';

export interface ReconstructionControlsProps {
  enabled: boolean;
  canReconstruct: boolean;
  isAliased?: boolean;
  isBandLimited: boolean;
  hasEdgeTruncation?: boolean;
  sourceSampleCount?: number;
  radius?: number;
  onToggle: (nextEnabled: boolean) => void;
}

export function ReconstructionControls({
  enabled,
  canReconstruct,
  isAliased = false,
  isBandLimited,
  hasEdgeTruncation = false,
  sourceSampleCount = 0,
  radius = DEFAULT_RECONSTRUCTION_RADIUS,
  onToggle,
}: ReconstructionControlsProps) {
  return (
    <div className="lab-reconstruction-bar">
      <div className="lab-reconstruction-row">
        <label
          className={`lab-reconstruction-toggle${!canReconstruct ? ' is-disabled' : ''}`}
          htmlFor="show-reconstruction-toggle"
        >
          <input
            id="show-reconstruction-toggle"
            type="checkbox"
            checked={canReconstruct && enabled}
            disabled={!canReconstruct}
            onChange={(event) => onToggle(event.target.checked)}
          />
          <span>Show reconstructed signal</span>
        </label>

        <span className="lab-reconstruction-tag">
          Windowed-sinc approximation (Lanczos, a = {radius})
        </span>
      </div>

      {!canReconstruct ? (
        <p className="lab-control-hint">{RECONSTRUCTION_EXPLANATION.impulseDisabledNote}</p>
      ) : enabled ? (
        <div className="lab-reconstruction-notes" role="status">
          <p className="lab-control-hint">
            {RECONSTRUCTION_EXPLANATION.limitationSummary}
            {sourceSampleCount > 0 ? ` Using ${sourceSampleCount.toLocaleString()} samples.` : ''}
          </p>
          {isAliased ? (
            <p className="lab-reconstruction-warning">{RECONSTRUCTION_EXPLANATION.aliasedNote}</p>
          ) : null}
          {!isBandLimited ? (
            <p className="lab-reconstruction-warning">
              {RECONSTRUCTION_EXPLANATION.nonBandLimitedNote}
            </p>
          ) : null}
          {hasEdgeTruncation && sourceSampleCount > 0 ? (
            <p className="lab-control-hint">{RECONSTRUCTION_EXPLANATION.edgeTruncationNote}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
