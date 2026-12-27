import { useRef, type KeyboardEvent } from 'react';
import {
  NON_PERIODIC_SIGNAL_TYPES,
  type NonPeriodicSignalType,
} from '../../logic/nonPeriodicSignals';
import {
  getNonPeriodicDisplayName,
  getNonPeriodicShortLabel,
} from '../../utils/nonPeriodicDisplay';

export interface NonPeriodicSignalSelectorProps {
  value: NonPeriodicSignalType;
  onChange: (signalType: NonPeriodicSignalType) => void;
}

function NonPeriodicGlyph({ type }: { type: NonPeriodicSignalType }) {
  switch (type) {
    case 'unit-step':
      return (
        <svg
          className="lab-waveform-glyph"
          viewBox="0 0 22 14"
          width="20"
          height="13"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 11 H10 V3 H21"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ramp':
      return (
        <svg
          className="lab-waveform-glyph"
          viewBox="0 0 22 14"
          width="20"
          height="13"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 11 H9 L20.5 2.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'exponential':
      return (
        <svg
          className="lab-waveform-glyph"
          viewBox="0 0 22 14"
          width="20"
          height="13"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1.5 2.5 C4.5 7.8, 9 10.6, 20.5 11.4"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'sinc':
      return (
        <svg
          className="lab-waveform-glyph"
          viewBox="0 0 22 14"
          width="20"
          height="13"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 9 C2.6 10.2, 4 7.5, 5.4 9 C6.8 10.8, 8.2 11.2, 9.3 6.5 C10.3 1.2, 11.7 1.2, 12.7 6.5 C13.8 11.2, 15.2 10.8, 16.6 9 C18 7.5, 19.4 10.2, 21 9"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'unit-impulse':
      return (
        <svg
          className="lab-waveform-glyph"
          viewBox="0 0 22 14"
          width="20"
          height="13"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M1 11 H21 M11 11 V2.8 M8.5 5.3 L11 2.5 L13.5 5.3"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function NonPeriodicSignalSelector({
  value,
  onChange,
}: NonPeriodicSignalSelectorProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = NON_PERIODIC_SIGNAL_TYPES.length - 1;
    let nextIndex: number | null = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = index === lastIndex ? 0 : index + 1;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = index === 0 ? lastIndex : index - 1;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = lastIndex;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    onChange(NON_PERIODIC_SIGNAL_TYPES[nextIndex]!);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <section className="lab-selector-section" aria-labelledby="non-periodic-selector-label">
      <p id="non-periodic-selector-label" className="lab-selector-label">
        Select Signal
      </p>
      <div
        className="lab-waveform-selector"
        role="radiogroup"
        aria-labelledby="non-periodic-selector-label"
      >
        {NON_PERIODIC_SIGNAL_TYPES.map((signalType, index) => {
          const isSelected = signalType === value;
          const displayName = getNonPeriodicDisplayName(signalType);
          const shortLabel = getNonPeriodicShortLabel(signalType);

          return (
            <button
              key={signalType}
              ref={(node) => {
                buttonRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={displayName}
              tabIndex={isSelected ? 0 : -1}
              className={`lab-waveform-option${isSelected ? ' is-active' : ''}`}
              onClick={() => onChange(signalType)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <NonPeriodicGlyph type={signalType} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
