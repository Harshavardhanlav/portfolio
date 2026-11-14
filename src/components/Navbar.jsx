import { useEffect, useState } from 'react';
import { portfolio } from '../data/portfolio';

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const updateNav = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        header.classList.toggle('scrolled', window.scrollY > 20);
      });
    };

    const header = document.querySelector('.topbar');
    if (!header) return undefined;
    let scrollFrame = 0;
    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    return () => {
      window.cancelAnimationFrame(scrollFrame);
      window.removeEventListener('scroll', updateNav);
    };
  }, []);

  useEffect(() => {
    const closeMenu = () => setMenuOpen(false);
    window.addEventListener('resize', closeMenu);
    return () => window.removeEventListener('resize', closeMenu);
  }, []);

  return (
    <header className="topbar">
      <div className="brand-block">
        <span className="brand-mark">H</span>
        <span className="brand-name">{portfolio.name}</span>
      </div>

      <nav className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Main navigation">
        {portfolio.nav.map((item) => (
          <a key={item.label} href={item.href} onClick={() => setMenuOpen(false)}>
            {item.label}
          </a>
        ))}
      </nav>

      <div className="nav-actions">
        <a className="nav-cta" href={portfolio.resume.file} download={portfolio.resume.filename}>
          Download CV
        </a>
        <button
          type="button"
          className="mobile-menu"
          aria-label="Toggle navigation"
          onClick={() => setMenuOpen((state) => !state)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>
    </header>
  );
}
