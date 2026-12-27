import { useRef, type KeyboardEvent } from 'react';
import type { RepresentationMode } from '../../utils/samplingDisplay';

export interface SignalRepresentationSelectorProps {
  value: RepresentationMode;
  onChange: (mode: RepresentationMode) => void;
}

const MODE_OPTIONS: ReadonlyArray<{
  value: RepresentationMode;
  label: string;
  ariaLabel: string;
}> = [
  {
    value: 'continuous',
    label: 'Continuous-Time',
    ariaLabel: 'Continuous-time signal view',
  },
  {
    value: 'discrete',
    label: 'Discrete-Time',
    ariaLabel: 'Discrete-time stem sequence view',
  },
  {
    value: 'compare',
    label: 'Compare',
    ariaLabel: 'Compare continuous-time and discrete-time signals',
  },
];

export function SignalRepresentationSelector({
  value,
  onChange,
}: SignalRepresentationSelectorProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = MODE_OPTIONS.length - 1;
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
    onChange(MODE_OPTIONS[nextIndex]!.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <section className="lab-selector-section" aria-labelledby="representation-mode-label">
      <p id="representation-mode-label" className="lab-selector-label">
        Representation
      </p>
      <div
        className="lab-representation-selector"
        role="radiogroup"
        aria-labelledby="representation-mode-label"
      >
        {MODE_OPTIONS.map((option, index) => {
          const isSelected = option.value === value;
          return (
            <button
              key={option.value}
              ref={(node) => {
                buttonRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={option.ariaLabel}
              tabIndex={isSelected ? 0 : -1}
              className={`lab-representation-option${isSelected ? ' is-active' : ''}`}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
