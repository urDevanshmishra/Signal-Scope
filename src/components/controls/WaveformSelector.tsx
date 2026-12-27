import { useRef, type KeyboardEvent } from 'react';
import { WAVEFORM_TYPES, type WaveformType } from '../../logic/waveforms';
import { getWaveformDisplayName, getWaveformShortLabel } from '../../utils/signalDisplay';

export interface WaveformSelectorProps {
  value: WaveformType;
  onChange: (waveformType: WaveformType) => void;
}

function WaveformGlyph({ type }: { type: WaveformType }) {
  switch (type) {
    case 'sine':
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
            d="M1 7 C3.5 1, 6.5 1, 9 7 C11.5 13, 14.5 13, 17 7 C18.5 3.5, 20 2, 21 3"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cosine':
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
            d="M1 2.2 C3.8 2.2, 5.2 11.8, 8.5 11.8 C11.8 11.8, 13.2 2.2, 16.5 2.2 C19 2.2, 20.1 6.2, 21 8.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'square':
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
            d="M1 11 V3 H6.5 V11 H12 V3 H17.5 V11 H21"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'triangular':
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
            d="M1 11.5 L6 2.5 L11 11.5 L16 2.5 L21 11.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'sawtooth':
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
            d="M1 11.5 L7.5 2.5 V11.5 L14 2.5 V11.5 L20.5 2.5 V11.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function WaveformSelector({ value, onChange }: WaveformSelectorProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const lastIndex = WAVEFORM_TYPES.length - 1;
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
    const nextType = WAVEFORM_TYPES[nextIndex]!;
    onChange(nextType);
    buttonRefs.current[nextIndex]?.focus();
  };

  return (
    <section className="lab-selector-section" aria-labelledby="waveform-selector-label">
      <p id="waveform-selector-label" className="lab-selector-label">
        Select Waveform
      </p>
      <div
        className="lab-waveform-selector"
        role="radiogroup"
        aria-labelledby="waveform-selector-label"
      >
        {WAVEFORM_TYPES.map((waveformType, index) => {
          const isSelected = waveformType === value;
          const displayName = getWaveformDisplayName(waveformType);
          const shortLabel = getWaveformShortLabel(waveformType);

          return (
            <button
              key={waveformType}
              ref={(node) => {
                buttonRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={displayName}
              tabIndex={isSelected ? 0 : -1}
              className={`lab-waveform-option${isSelected ? ' is-active' : ''}`}
              onClick={() => onChange(waveformType)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              <WaveformGlyph type={waveformType} />
              <span>{shortLabel}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
