import {useRef} from 'react';
import {ArrowDown, ArrowRight, Globe, Play} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {SITE_INFO, getLiveThemeRgb, splitParticleNameLines} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {ParticleTitle} from './ParticleTitle';
import {ResilientImage} from './ResilientImage';

export function HeroSection({
  heroIntroOverride,
  heroSubtitleOverride,
  locationOverride,
  publicNameOverride,
  profilePortraitOverride,
  showVideos = true,
  showLanguageSwitcher = true,
}: {
  heroIntroOverride?: string;
  heroSubtitleOverride?: string;
  locationOverride?: string;
  publicNameOverride?: string;
  profilePortraitOverride?: string;
  showVideos?: boolean;
  showLanguageSwitcher?: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const {t, language, openLanguageGate} = useLanguage();
  const frameRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);

  const handlePortraitMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || e.pointerType === 'touch') return;
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 8;
    const rotateX = (0.5 - py) * 8;
    frame.style.transform = `perspective(950px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.01, 1.01, 1.01)`;
    if (glowRef.current) {
      const {accentRgb} = getLiveThemeRgb();
      glowRef.current.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,0.28), rgba(${accentRgb},0.22) 44%, transparent 74%)`;
    }
  };

  const handlePortraitLeave = () => {
    if (frameRef.current) {
      frameRef.current.style.transform = 'perspective(950px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    }
    if (glowRef.current) {
      const {accentRgb} = getLiveThemeRgb();
      glowRef.current.style.background =
        `radial-gradient(circle at 55% 45%, rgba(255,255,255,0.22), rgba(${accentRgb},0.14) 45%, transparent 75%)`;
    }
  };

  return (
    <section
      id="home"
      className="relative overflow-hidden pt-10 pb-10 sm:pt-14 sm:pb-14"
    >
      <div className="relative max-w-7xl mx-auto px-6 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-6 flex flex-col justify-between"
          >
            <div>
              <p className="font-mono text-xs text-zinc-400 mb-3">
                {t.hero.welcome}
              </p>

              {/* Giant Interactive Particle Stipple Name */}
              <ParticleTitle
                lines={
                  publicNameOverride
                    ? splitParticleNameLines(publicNameOverride)
                    : ['HAFIZ MUHAMED', 'FARHAN']
                }
                fontSize={46}
                maxWidth={500}
              />

              <h1 className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-[var(--text-page)] [text-wrap:balance]">
                {t.hero.greetingPrefix}{' '}
                <span className="gold-gradient-text">{publicNameOverride || t.hero.name}</span>
              </h1>

              <div className="mt-2 font-display text-base sm:text-lg font-semibold text-zinc-200">
                {heroSubtitleOverride || t.hero.subtitle}
              </div>

              <p className="mt-1 font-mono text-xs text-zinc-400">
                {locationOverride || t.hero.location}
              </p>

              <p className="mt-5 text-sm sm:text-base leading-relaxed text-zinc-400 max-w-xl">
                {heroIntroOverride || t.hero.intro}
              </p>
            </div>

            {/* Rounded Pill Action Controls */}
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <a
                href="#about"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-full gold-button transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span>{t.hero.exploreCta}</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              {showVideos && (
                <a
                  href="#videos"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-[var(--text-page)] bg-white/[0.04] border border-white/15 hover:border-accent hover:text-accent rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.hero.watchCta}</span>
                </a>
              )}
            </div>

            {/* Bottom Row: Scroll Indicator + Switch Language Control */}
            <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
              <a
                href="#about"
                className="hidden sm:inline-flex group items-center gap-2.5 text-xs text-zinc-400 hover:text-accent transition-colors"
              >
                <span className="w-7 h-7 rounded-full border border-white/15 group-hover:border-accent flex items-center justify-center transition-colors">
                  <ArrowDown className="w-3.5 h-3.5" />
                </span>
                <span>{t.hero.scrollDown}</span>
              </a>

              {showLanguageSwitcher && (
                <button
                  type="button"
                  onClick={openLanguageGate}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-accent bg-white/[0.03] border border-white/12 hover:border-accent/50 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 text-accent" />
                  <span>
                    {t.hero.changeLanguage}: {language.nativeName}
                  </span>
                </button>
              )}
            </div>
          </motion.div>

          {/* Right Column: Glowing Studio Backlight Portrait Frame */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.97}}
            animate={{opacity: 1, scale: 1}}
            transition={{duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-6"
          >
            <div
              ref={frameRef}
              data-cursor="media"
              onPointerMove={handlePortraitMove}
              onPointerLeave={handlePortraitLeave}
              className="relative rounded-2xl border border-white/12 bg-[#0A0A0A]/80 p-2 shadow-2xl transition-transform duration-200 ease-out will-change-transform"
            >
              <div
                ref={glowRef}
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-3xl opacity-60 blur-2xl transition-[background] duration-150"
                style={{
                  background:
                    'radial-gradient(circle at 55% 45%, rgba(255,255,255,0.22), rgba(var(--accent-rgb),0.14) 45%, transparent 75%)',
                }}
              />

              <div className="relative aspect-[4/4.2] sm:aspect-[4/4] w-full rounded-xl overflow-hidden border border-white/10">
                <ResilientImage
                  src={profilePortraitOverride || SITE_INFO.images.profilePortrait}
                  alt={`Portrait of ${publicNameOverride || SITE_INFO.publicName}`}
                  title={publicNameOverride || SITE_INFO.publicName}
                  containerClassName="w-full h-full"
                  className="object-cover object-top"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505]/55 via-transparent to-transparent"
                />
                <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 w-4 h-4 border-t border-l border-accent/45 rounded-tl-sm" />
                <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 w-4 h-4 border-t border-r border-accent/45 rounded-tr-sm" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 w-4 h-4 border-b border-l border-accent/45 rounded-bl-sm" />
                <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 w-4 h-4 border-b border-r border-accent/45 rounded-br-sm" />
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
