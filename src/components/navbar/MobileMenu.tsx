import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { NavItem } from '../../data/landingData';

interface MobileMenuProps {
  isOpen: boolean;
  items: NavItem[];
  activeSection: string;
  onNavigate: (id: string) => void;
  onClose: () => void;
  isLabPage: boolean;
}

export function MobileMenu({
  isOpen,
  items,
  activeSection,
  onNavigate,
  onClose,
  isLabPage,
}: MobileMenuProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      id="mobile-navigation"
      className="mobile-menu-panel"
      role="region"
      aria-label="Mobile navigation menu"
    >
      <ul className="mobile-menu-list">
        {items.map((item) => {
          const isActive = !isLabPage && activeSection === item.id;
          return (
            <li key={item.id}>
              {isLabPage ? (
                <Link
                  to={`/${item.href}`}
                  className="mobile-menu-link"
                  onClick={onClose}
                >
                  <span>{item.label}</span>
                </Link>
              ) : (
                <a
                  href={item.href}
                  className={`mobile-menu-link ${isActive ? 'mobile-menu-link-active' : ''}`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    onNavigate(item.id);
                    onClose();
                  }}
                >
                  <span>{item.label}</span>
                  {isActive ? (
                    <svg width="20" height="8" viewBox="0 0 20 8" fill="none" aria-hidden="true">
                      <path
                        d="M1 4C3 1 5 1 7 4C9 7 11 7 13 4C15 1 17 1 19 4"
                        stroke="#22D3EE"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  ) : null}
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <Link to="/lab" className="navbar-cta mobile-menu-cta" onClick={onClose}>
        <span>Enter Laboratory</span>
        <ArrowRight size={15} strokeWidth={2.25} aria-hidden="true" />
      </Link>
    </div>
  );
}
