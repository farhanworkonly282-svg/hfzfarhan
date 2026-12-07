import {useState} from 'react';
import {ArrowUpRight, BookOpen, Compass, PenTool, Video} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {SITE_INFO} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {ParticleTitle} from './ParticleTitle';
import {ResilientImage} from './ResilientImage';

const DISCIPLINE_META = [
  {href: '#mission', icon: BookOpen, previewCode: 'القرآن'},
  {href: '#videos', icon: Video, previewCode: '▶ HD'},
  {href: '#gallery', icon: PenTool, previewCode: 'خط عربي'},
  {href: '#gallery', icon: Compass, previewCode: '✦ 8-FOLD'},
];

export function AboutSection({
  aboutParagraphsOverride,
  aboutArtImageOverride,
}: {
  aboutParagraphsOverride?: string[];
  aboutArtImageOverride?: string;
}) {
  const prefersReducedMotion = useReducedMotion();
  const {t} = useLanguage();
  const [hoveredNum, setHoveredNum] = useState<string | null>(null);

  const paragraphs =
    aboutParagraphsOverride && aboutParagraphsOverride.length > 0
      ? aboutParagraphsOverride
      : t.about.paragraphs;

  return (
    <section
      id="about"
      className="relative py-20 sm:py-28 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 space-y-20">
        {/* Top Editorial Biography & Portrait Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Biography */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '-80px'}}
            transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-7"
          >
            <ParticleTitle text="ABOUT ME" maxWidth={440} />

            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EA] [text-wrap:balance]">
              {t.about.heading}
            </h2>

            <div className="mt-6 space-y-4 text-base leading-relaxed text-zinc-400">
              {paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
            </div>

            {/* 3-Column Factual Milestones Row */}
            <div className="mt-10 pt-8 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="luxury-surface rounded-2xl p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                  {t.about.basedInLabel}
                </div>
                <div className="mt-2 font-display text-lg font-bold text-[#F5F2EA]">
                  {t.about.basedInTitle}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {t.about.basedInSub}
                </div>
              </div>

              <div className="luxury-surface rounded-2xl p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                  {t.about.memorisedLabel}
                </div>
                <div className="mt-2 font-display text-base font-bold text-[#F5F2EA]">
                  {t.about.memorisedTitle}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {t.about.memorisedSub}
                </div>
              </div>

              <div className="luxury-surface rounded-2xl p-5">
                <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                  {t.about.learningLabel}
                </div>
                <div className="mt-2 font-display text-base font-bold text-[#F5F2EA]">
                  {t.about.learningTitle}
                </div>
                <div className="mt-1 text-xs text-zinc-400">
                  {t.about.learningSub}
                </div>
              </div>
            </div>
          </motion.div>

          {/* Right Column: Editorial Art Frame */}
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
            whileInView={{opacity: 1, y: 0}}
            viewport={{once: true, margin: '-80px'}}
            transition={{duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1]}}
            className="lg:col-span-5"
          >
            <div className="luxury-surface rounded-2xl p-2.5">
              <div className="aspect-[4/4.3] w-full rounded-xl overflow-hidden border border-white/10">
                <ResilientImage
                  src={aboutArtImageOverride || SITE_INFO.images.aboutArt}
                  alt="Hand-drawn geometric artwork and reed pen calligraphy study on dark stone"
                  title="Arabic Calligraphy & Creative Art"
                  containerClassName="w-full h-full"
                  className="object-cover"
                />
              </div>
            </div>
          </motion.div>
        </div>

        {/* 4-Column "MY CREATIVE WORLD" Grid */}
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-500 mb-5">
            {t.about.creativeWorldHeading}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.about.creativeWorldCards.map((card, idx) => (
              <motion.div
                key={card.index}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 14}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, margin: '-50px'}}
                transition={{duration: 0.4, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1]}}
                className="luxury-surface rounded-2xl p-6 hover:border-accent/40 transition-colors"
              >
                <div className="font-mono text-xs text-zinc-500 tabular-nums">
                  {card.index}
                </div>
                <h3 className="mt-4 font-display text-lg font-bold tracking-wide text-[#F5F2EA]">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  {card.subtitle}
                </p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* "WHAT I DO" Numbered Hairline Rows */}
        <div>
          <div className="pb-8 border-b border-white/10">
            <ParticleTitle text="WHAT I DO" maxWidth={440} />
            <h3 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F2EA]">
              {t.about.whatIDoHeading}
            </h3>
            <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-xl">
              {t.about.whatIDoSubtitle}
            </p>
          </div>

          <div className="divide-y divide-white/10 border-b border-white/10">
            {t.about.disciplines.map((item, idx) => {
              const meta = DISCIPLINE_META[idx] || DISCIPLINE_META[0];
              const Icon = meta.icon;
              const isHovered = hoveredNum === item.num;

              return (
                <motion.a
                  key={item.num}
                  href={meta.href}
                  onMouseEnter={() => setHoveredNum(item.num)}
                  onMouseLeave={() => setHoveredNum(null)}
                  onFocus={() => setHoveredNum(item.num)}
                  onBlur={() => setHoveredNum(null)}
                  initial={prefersReducedMotion ? false : {opacity: 0, y: 14}}
                  whileInView={{opacity: 1, y: 0}}
                  viewport={{once: true, margin: '-60px'}}
                  transition={{duration: 0.4, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1]}}
                  className="group relative py-7 sm:py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 transition-colors hover:bg-white/[0.015] px-3 -mx-3 rounded-xl"
                >
                  <div className="flex items-start sm:items-center gap-5 sm:gap-7">
                    <span className="font-mono text-xs text-zinc-500 tabular-nums pt-1 sm:pt-0 shrink-0">
                      {item.num}
                    </span>

                    <div className="w-11 h-11 rounded-xl bg-white/[0.03] border border-white/10 group-hover:border-accent/50 flex items-center justify-center text-zinc-300 group-hover:text-accent transition-colors shrink-0">
                      <Icon className="w-5 h-5" strokeWidth={1.6} />
                    </div>

                    <div>
                      <h4 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#F5F2EA] group-hover:text-accent transition-colors">
                        {item.title}
                      </h4>
                      <p className="mt-1 text-sm text-zinc-400 max-w-2xl leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>

                  {isHovered && !prefersReducedMotion && (
                    <motion.div
                      initial={{opacity: 0, scale: 0.94, y: 6}}
                      animate={{opacity: 1, scale: 1, y: 0}}
                      transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
                      aria-hidden="true"
                      className="hidden lg:flex pointer-events-none absolute right-44 top-1/2 -translate-y-1/2 z-20 items-center gap-4 w-64 rounded-2xl bg-[#0D0D0D]/95 backdrop-blur-xl border border-white/15 p-4 shadow-2xl"
                    >
                      <div className="w-10 h-10 rounded-full bg-[#F5F2EA] text-[#050505] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                        VIEW
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono text-[9px] tracking-[0.18em] text-accent">
                          {item.previewTag}
                        </div>
                        <div className="mt-0.5 font-display text-lg font-bold text-[#F5F2EA] truncate">
                          {meta.previewCode}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {item.previewSubtitle}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                    <span className="font-mono text-[11px] tracking-[0.18em] text-zinc-400 group-hover:text-accent transition-colors">
                      {item.actionLabel}
                    </span>
                    <span className="w-9 h-9 rounded-full border border-white/15 group-hover:border-accent group-hover:bg-accent text-zinc-300 group-hover:text-[#050505] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                  </div>
                </motion.a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
