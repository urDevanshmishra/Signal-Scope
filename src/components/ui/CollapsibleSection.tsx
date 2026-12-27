import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface CollapsibleSectionProps {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Lightweight, keyboard-accessible disclosure section for progressive disclosure.
 * Renders body content only while expanded to keep DOM overhead minimal.
 */
export function CollapsibleSection({
  title,
  subtitle,
  defaultOpen = false,
  className,
  children,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState<boolean>(defaultOpen);
  const baseId = useId();
  const buttonId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;

  const rootClassName = className
    ? `lab-collapsible ${className}${isOpen ? ' is-open' : ''}`
    : `lab-collapsible${isOpen ? ' is-open' : ''}`;

  return (
    <section className={rootClassName}>
      <button
        id={buttonId}
        type="button"
        className="lab-collapsible-trigger"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className="lab-collapsible-heading">
          <span className="lab-collapsible-title">{title}</span>
          {subtitle ? <span className="lab-collapsible-subtitle">{subtitle}</span> : null}
        </span>
        {isOpen ? (
          <ChevronDown size={16} strokeWidth={2} className="lab-collapsible-icon" aria-hidden="true" />
        ) : (
          <ChevronRight size={16} strokeWidth={2} className="lab-collapsible-icon" aria-hidden="true" />
        )}
      </button>

      {isOpen ? (
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className="lab-collapsible-content"
        >
          {children}
        </div>
      ) : null}
    </section>
  );
}
