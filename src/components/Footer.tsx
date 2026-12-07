import {ArrowUp, Globe} from 'lucide-react';
import {
  DEFAULT_SITE_FEATURES,
  SITE_INFO,
  buildGmailComposeUrl,
  safeExternalUrl,
  type CustomLinkItem,
  type SiteFeatureToggles,
} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {KhatamMedallion} from './IslamicPattern';

export function Footer({
  publicNameOverride,
  publicEmailOverride,
  locationOverride,
  youtubeUrlOverride,
  youtubeHandleOverride,
  instagramUrlOverride,
  instagramHandleOverride,
  customLinks = [],
  features = DEFAULT_SITE_FEATURES,
}: {
  publicNameOverride?: string;
  publicEmailOverride?: string;
  locationOverride?: string;
  youtubeUrlOverride?: string;
  youtubeHandleOverride?: string;
  instagramUrlOverride?: string;
  instagramHandleOverride?: string;
  customLinks?: CustomLinkItem[];
  features?: SiteFeatureToggles;
}) {
  const {t, language, openLanguageGate} = useLanguage();
  const year = new Date().getFullYear();

  const activeEmail = publicEmailOverride || SITE_INFO.email;
  const activeYtUrl = youtubeUrlOverride || SITE_INFO.youtubeUrl;
  const activeYtHandle = youtubeHandleOverride || SITE_INFO.youtubeHandle;
  const activeIgUrl = instagramUrlOverride || SITE_INFO.instagramUrl;
  const activeIgHandle = instagramHandleOverride || SITE_INFO.instagramHandle;
  const activeCustomLinks = customLinks.filter(
    (item) => item.enabled && Boolean(safeExternalUrl(item.url)),
  );

  const scrollToTop = () => {
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  return (
    <footer className="bg-[#050505]/80 backdrop-blur-md border-t border-white/10 pt-14 pb-10">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
          {/* Brand Summary */}
          <div className="md:col-span-5 space-y-3">
            <div className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-[0.08em] uppercase text-[var(--text-page)]">
              <KhatamMedallion className="w-4 h-4 text-accent" />
              <span>{publicNameOverride || t.hero.name}</span>
            </div>
            <p className="text-xs sm:text-sm leading-relaxed text-zinc-400 max-w-sm">
              {t.footer.tagline}
            </p>
          </div>

          {/* Navigation Column */}
          <div className="md:col-span-2 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              {t.footer.navigationLabel}
            </div>
            <ul className="space-y-2 text-xs text-zinc-300">
              <li>
                <a href="#home" className="hover:text-accent transition-colors">
                  {t.nav.home}
                </a>
              </li>
              {features.showAbout && (
                <li>
                  <a href="#about" className="hover:text-accent transition-colors">
                    {t.nav.about}
                  </a>
                </li>
              )}
              {features.showMission && (
                <li>
                  <a href="#mission" className="hover:text-accent transition-colors">
                    {t.nav.mission}
                  </a>
                </li>
              )}
              {features.showGallery && (
                <li>
                  <a href="#gallery" className="hover:text-accent transition-colors">
                    Calligraphy Gallery
                  </a>
                </li>
              )}
              {features.showVideos && (
                <li>
                  <a href="#videos" className="hover:text-accent transition-colors">
                    {t.nav.videos}
                  </a>
                </li>
              )}
              {features.showSocial && (
                <li>
                  <a href="#social" className="hover:text-accent transition-colors">
                    {t.nav.social}
                  </a>
                </li>
              )}
              {features.showContact && (
                <li>
                  <a href="#contact" className="hover:text-accent transition-colors">
                    {t.nav.contact}
                  </a>
                </li>
              )}
            </ul>
          </div>

          {/* Connect Column */}
          <div className="md:col-span-3 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-500">
              {t.footer.connectLabel}
            </div>
            <ul className="space-y-2 text-xs text-zinc-300">
              <li>
                <a
                  href={activeYtUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  {t.social.youtubeName} ({activeYtHandle})
                </a>
              </li>
              <li>
                <a
                  href={activeIgUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-accent transition-colors"
                >
                  {t.social.instagramName} ({activeIgHandle})
                </a>
              </li>
              {activeCustomLinks.map((link) => (
                <li key={link.id}>
                  <a
                    href={safeExternalUrl(link.url) || '#'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-accent transition-colors"
                  >
                    {link.title}
                    {link.handle ? ` (${link.handle})` : ''}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={buildGmailComposeUrl({to: activeEmail})}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="hover:text-accent transition-colors"
                >
                  {activeEmail}
                </a>
              </li>
              {features.languageGate && (
                <li>
                  <button
                    type="button"
                    onClick={openLanguageGate}
                    className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-accent transition-colors cursor-pointer"
                  >
                    <Globe className="w-3 h-3 text-accent" />
                    <span>
                      {t.footer.changeLanguage} ({language.nativeName})
                    </span>
                  </button>
                </li>
              )}
            </ul>
          </div>

          {/* Return to Top Action */}
          <div className="md:col-span-2 flex md:justify-end">
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-300 hover:text-accent bg-white/[0.03] border border-white/12 hover:border-accent/50 rounded-full transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{t.footer.returnToTop}</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="tabular-nums">
            © {year} {publicNameOverride || t.hero.name}. {t.footer.rightsReserved}
          </div>
          <div>{locationOverride || t.hero.location}</div>
        </div>
      </div>
    </footer>
  );
}
