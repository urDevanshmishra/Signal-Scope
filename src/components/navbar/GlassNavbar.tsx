import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../data/landingData';
import { Logo } from '../ui/Logo';
import { MobileMenu } from './MobileMenu';

export function GlassNavbar() {
  const [activeSection, setActiveSection] = useState<string>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const location = useLocation();
  const isLabPage = location.pathname === '/lab';

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (isLabPage) {
      return;
    }

    const sectionIds = NAV_ITEMS.map((item) => item.id);
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) {
      return;
    }

    const entryMap = new Map<string, IntersectionObserverEntry>();
    const sectionOrder = new Map(sectionIds.map((id, index) => [id, index]));

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entryMap.set(entry.target.id, entry);
        }

        const visible = Array.from(entryMap.values())
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => {
            if (b.intersectionRatio !== a.intersectionRatio) {
              return b.intersectionRatio - a.intersectionRatio;
            }
            const orderA = sectionOrder.get(a.target.id) ?? Number.MAX_SAFE_INTEGER;
            const orderB = sectionOrder.get(b.target.id) ?? Number.MAX_SAFE_INTEGER;
            return orderA - orderB;
          });

        const nextActiveId = visible[0]?.target?.id;
        if (nextActiveId) {
          setActiveSection((prev) => (prev === nextActiveId ? prev : nextActiveId));
        }
      },
      {
        rootMargin: '-22% 0px -58% 0px',
        threshold: [0.1, 0.35, 0.6],
      },
    );

    elements.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
      entryMap.clear();
    };
  }, [isLabPage]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const scrollToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const target = document.getElementById(sectionId);
    if (!target) {
      return;
    }
    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="navbar-wrapper">
      <nav className="glass-navbar" aria-label="Primary navigation">
        {isLabPage ? (
          <Link to="/" className="navbar-brand" aria-label="SignalScope Home">
            <Logo compact />
          </Link>
        ) : (
          <a
            href="#home"
            className="navbar-brand"
            aria-label="SignalScope Home"
            onClick={(event) => {
              event.preventDefault();
              scrollToSection('home');
            }}
          >
            <Logo compact />
          </a>
        )}

        <div className="navbar-links">
          {NAV_ITEMS.map((item) => {
            const isActive = !isLabPage && activeSection === item.id;

            if (isLabPage) {
              return (
                <Link key={item.id} to={`/${item.href}`} className="navbar-link">
                  {item.label}
                </Link>
              );
            }

            return (
              <a
                key={item.id}
                href={item.href}
                className={`navbar-link ${isActive ? 'navbar-link-active' : ''}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  scrollToSection(item.id);
                }}
              >
                <span>{item.label}</span>
                {isActive ? (
                  <svg
                    className="navbar-wave-indicator"
                    viewBox="0 0 24 6"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 3C3.5 0.5 6 0.5 8.5 3C11 5.5 13.5 5.5 16 3C18.5 0.5 21 0.5 23 3"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : null}
              </a>
            );
          })}
        </div>

        <div className="navbar-action-desktop">
          <Link to="/lab" className="navbar-cta">
            <span>Enter Laboratory</span>
            <ArrowRight size={15} strokeWidth={2.25} aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          className="navbar-menu-toggle"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
      </nav>

      <MobileMenu
        isOpen={mobileMenuOpen}
        items={NAV_ITEMS}
        activeSection={activeSection}
        onNavigate={scrollToSection}
        onClose={() => setMobileMenuOpen(false)}
        isLabPage={isLabPage}
      />
    </header>
  );
}
