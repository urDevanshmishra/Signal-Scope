import { Link, useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../data/landingData';
import { Logo } from '../ui/Logo';

export function SiteFooter() {
  const location = useLocation();
  const isLabPage = location.pathname === '/lab';

  const handleAnchorClick = (id: string) => {
    if (id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <footer className="site-footer">
      <div className="content-container">
        <div className="footer-top">
          <div>
            <Logo compact />
            <p className="footer-brand-desc">
              An interactive virtual engineering laboratory for Signals and Systems.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <p className="footer-nav-heading">NAVIGATE</p>
            <ul className="footer-nav-list">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  {isLabPage ? (
                    <Link to={`/${item.href}`} className="footer-nav-link">
                      {item.label}
                    </Link>
                  ) : (
                    <a
                      href={item.href}
                      className="footer-nav-link"
                      onClick={(event) => {
                        event.preventDefault();
                        handleAnchorClick(item.id);
                      }}
                    >
                      {item.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="footer-bottom">
          <span>© SignalScope. All rights reserved.</span>
          <span className="footer-descriptor">Signals · Systems · Laboratory</span>
        </div>
      </div>
    </footer>
  );
}
