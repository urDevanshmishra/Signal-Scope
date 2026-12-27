import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import {
  NON_PERIODIC_SIGNAL_PRESETS,
  PERIODIC_SIGNAL_PRESETS,
  type SignalPreset,
} from '../../data/signalPresets';
import { getNonPeriodicDisplayName } from '../../utils/nonPeriodicDisplay';
import { getWaveformDisplayName } from '../../utils/signalDisplay';
import { formatTimeRangeLabel } from '../../utils/timeRange';

export interface ExperimentPresetSelectorProps {
  activePresetId: string | null;
  onSelectPreset: (preset: SignalPreset) => void;
}

function getPresetSignalLabel(preset: SignalPreset): string {
  return preset.signalFamily === 'periodic'
    ? getWaveformDisplayName(preset.waveformType)
    : getNonPeriodicDisplayName(preset.signalType);
}

export function ExperimentPresetSelector({
  activePresetId,
  onSelectPreset,
}: ExperimentPresetSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const headingId = useId();
  const menuId = useId();

  const activePreset = activePresetId
    ? [...PERIODIC_SIGNAL_PRESETS, ...NON_PERIODIC_SIGNAL_PRESETS].find(
        (preset) => preset.id === activePresetId,
      )
    : null;

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target;
      if (target instanceof Node && containerRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleChoose = (preset: SignalPreset) => {
    onSelectPreset(preset);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <section
      ref={containerRef}
      className="lab-selector-section lab-preset-section"
      aria-labelledby={headingId}
    >
      <p id={headingId} className="lab-selector-label">
        Experiment Presets
      </p>

      <div className="lab-preset-wrapper">
        <button
          ref={triggerRef}
          type="button"
          className={`lab-preset-trigger${isOpen ? ' is-open' : ''}`}
          aria-expanded={isOpen}
          aria-controls={menuId}
          aria-haspopup="true"
          onClick={() => setIsOpen((prev) => !prev)}
        >
          <span className="lab-preset-trigger-content">
            <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
            <span className="lab-preset-trigger-text">
              {activePreset ? activePreset.name : 'Load an experiment preset…'}
            </span>
          </span>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className={`lab-preset-chevron${isOpen ? ' is-rotated' : ''}`}
            aria-hidden="true"
          />
        </button>

        {isOpen ? (
          <div
            id={menuId}
            className="lab-preset-popover"
            role="region"
            aria-label="Experiment presets organized by signal family"
          >
            <div className="lab-preset-group">
              <p className="lab-preset-group-title">Periodic Signals</p>
              <ul className="lab-preset-list">
                {PERIODIC_SIGNAL_PRESETS.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <li key={preset.id}>
                      <button
                        type="button"
                        className={`lab-preset-item${isActive ? ' is-active' : ''}`}
                        onClick={() => handleChoose(preset)}
                      >
                        <span className="lab-preset-item-top">
                          <span className="lab-preset-item-name">{preset.name}</span>
                          <span className="lab-preset-item-type">
                            {getPresetSignalLabel(preset)}
                          </span>
                        </span>
                        <span className="lab-preset-item-desc">{preset.description}</span>
                        <span className="lab-preset-item-meta">
                          Window: {formatTimeRangeLabel(preset.timeRange)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="lab-preset-divider" aria-hidden="true" />

            <div className="lab-preset-group">
              <p className="lab-preset-group-title">Non-Periodic Signals</p>
              <ul className="lab-preset-list">
                {NON_PERIODIC_SIGNAL_PRESETS.map((preset) => {
                  const isActive = preset.id === activePresetId;
                  return (
                    <li key={preset.id}>
                      <button
                        type="button"
                        className={`lab-preset-item${isActive ? ' is-active' : ''}`}
                        onClick={() => handleChoose(preset)}
                      >
                        <span className="lab-preset-item-top">
                          <span className="lab-preset-item-name">{preset.name}</span>
                          <span className="lab-preset-item-type">
                            {getPresetSignalLabel(preset)}
                          </span>
                        </span>
                        <span className="lab-preset-item-desc">{preset.description}</span>
                        <span className="lab-preset-item-meta">
                          Window: {formatTimeRangeLabel(preset.timeRange)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
