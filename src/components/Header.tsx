import {useEffect, useState} from 'react';
import {ArrowUpRight, Menu, X} from 'lucide-react';
import {DEFAULT_SITE_FEATURES, SITE_INFO, type SiteFeatureToggles} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {KhatamMedallion} from './IslamicPattern';

export function Header({
  publicNameOverride,
  features = DEFAULT_SITE_FEATURES,
}: {
  publicNameOverride?: string;
  features?: SiteFeatureToggles;
}) {
  const {t} = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState<string>('home');

  const navItems = [
    {label: t.nav.home, href: '#home', id: 'home', visible: true},
    {label: t.nav.about, href: '#about', id: 'about', visible: features.showAbout},
    {label: t.nav.mission, href: '#mission', id: 'mission', visible: features.showMission},
    {label: 'Calligraphy', href: '#gallery', id: 'gallery', visible: features.showGallery},
    {label: t.nav.videos, href: '#videos', id: 'videos', visible: features.showVideos},
    {label: t.nav.social, href: '#social', id: 'social', visible: features.showSocial},
    {label: t.nav.contact, href: '#contact', id: 'contact', visible: features.showContact},
  ].filter((item) => item.visible);

  useEffect(() => {
    const sections = ['home', 'about', 'mission', 'gallery', 'videos', 'social', 'contact']
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      {rootMargin: '-35% 0px -55% 0px', threshold: 0.01},
    );

    for (const section of sections) {
      observer.observe(section);
    }

    return () => observer.disconnect();
  }, [features]);

  return (
    <header className="sticky top-0 z-40 luxury-header">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Geometric Emblem + Single-line Brand Wordmark */}
        <a
          href="#home"
          className="inline-flex items-center gap-2.5 font-display text-sm sm:text-base font-bold tracking-[0.08em] uppercase text-[var(--text-page)] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
        >
          <KhatamMedallion className="w-4 h-4 text-accent shrink-0" />
          <span>{publicNameOverride || SITE_INFO.publicName}</span>
        </a>

        {/* Zone 2: Desktop Single-Line Navigation Links with Active Indicator */}
        <nav
          aria-label="Primary Navigation"
          className="hidden lg:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeId === item.id;
            return (
              <a
                key={item.href}
                href={item.href}
                className={`relative py-1 transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded ${
                  isActive ? 'text-[var(--text-page)]' : 'text-zinc-400 hover:text-[var(--text-page)]'
                }`}
              >
                <span>{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-accent/40 via-accent to-accent/40"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Primary Pill CTA + Mobile Hamburger */}
        <div className="flex items-center gap-3 shrink-0">
          {features.showContact && (
            <a
              href="#contact"
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full gold-button transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span>{t.nav.getInTouch}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            aria-label={mobileOpen ? t.nav.closeMenu : t.nav.openMenu}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-[var(--text-page)] hover:text-accent hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#050505]/95 backdrop-blur-xl px-6 py-5">
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-2">
            {navItems.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive ? 'text-accent' : 'text-[var(--text-page)] hover:text-accent'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
