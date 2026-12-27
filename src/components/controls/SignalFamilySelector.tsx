import { useRef, type KeyboardEvent } from 'react';
import type { SignalFamily } from '../../utils/nonPeriodicDisplay';

export interface SignalFamilySelectorProps {
  value: SignalFamily;
  onChange: (family: SignalFamily) => void;
}

const FAMILY_OPTIONS: ReadonlyArray<{ value: SignalFamily; label: string; ariaLabel: string }> = [
  {
    value: 'periodic',
    label: 'Periodic',
    ariaLabel: 'Periodic signals family',
  },
  {
    value: 'non-periodic',
    label: 'Non-Periodic',
    ariaLabel: 'Non-periodic signals family',
  },
];

export function SignalFamilySelector({ value, onChange }: SignalFamilySelectorProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = FAMILY_OPTIONS.length - 1;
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
    onChange(FAMILY_OPTIONS[nextIndex]!.value);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <section className="lab-selector-section" aria-labelledby="signal-family-label">
      <p id="signal-family-label" className="lab-selector-label">
        Signal Family
      </p>
      <div
        className="lab-family-selector"
        role="radiogroup"
        aria-labelledby="signal-family-label"
      >
        {FAMILY_OPTIONS.map((option, index) => {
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
              className={`lab-family-option${isSelected ? ' is-active' : ''}`}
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
