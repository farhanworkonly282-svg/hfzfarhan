import {useEffect, useMemo, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  PenTool,
  Sparkles,
  X,
} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {
  DEFAULT_CALLIGRAPHY_WORKS,
  VALID_CALLIGRAPHY_STYLES,
  type CalligraphyStyle,
  type CalligraphyWork,
} from '../data/siteContent';
import {ParticleTitle} from './ParticleTitle';
import {ResilientImage} from './ResilientImage';

interface CalligraphyGallerySectionProps {
  works?: CalligraphyWork[];
}

const STYLES: CalligraphyStyle[] = ['All', ...VALID_CALLIGRAPHY_STYLES];

export function CalligraphyGallerySection({
  works = DEFAULT_CALLIGRAPHY_WORKS,
}: CalligraphyGallerySectionProps) {
  const prefersReducedMotion = useReducedMotion();
  const [activeStyle, setActiveStyle] = useState<CalligraphyStyle>('All');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const displayWorks = works.length > 0 ? works : DEFAULT_CALLIGRAPHY_WORKS;

  const filteredWorks = useMemo(
    () =>
      activeStyle === 'All'
        ? displayWorks
        : displayWorks.filter((work) => work.style === activeStyle),
    [activeStyle, displayWorks],
  );

  const selectedIndex = useMemo(
    () => (selectedId ? displayWorks.findIndex((item) => item.id === selectedId) : -1),
    [displayWorks, selectedId],
  );
  const selectedWork = selectedIndex >= 0 ? displayWorks[selectedIndex] : null;

  useEffect(() => {
    if (!selectedWork) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedId(null);
      } else if (e.key === 'ArrowRight') {
        setSelectedId(displayWorks[(selectedIndex + 1) % displayWorks.length].id);
      } else if (e.key === 'ArrowLeft') {
        setSelectedId(
          displayWorks[(selectedIndex - 1 + displayWorks.length) % displayWorks.length].id,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [displayWorks, selectedIndex, selectedWork]);

  return (
    <section
      id="gallery"
      className="relative py-20 sm:py-28 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <ParticleTitle text="CALLIGRAPHY" maxWidth={480} />
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-page)]">
              Arabic Calligraphy Gallery
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
              Original reed-pen qalam manuscripts, 24K gold leaf illuminations, and geometric
              sacred scripts inspired by classical Islamic artistic traditions.
            </p>
          </div>

          <a
            href="#contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full gold-button transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Commission Custom Artwork</span>
          </a>
        </div>

        {/* Script Style Filter Tabs */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/[0.03] border border-white/10 rounded-full w-fit">
            {STYLES.map((style) => {
              const active = activeStyle === style;
              const count =
                style === 'All'
                  ? displayWorks.length
                  : displayWorks.filter((w) => w.style === style).length;
              if (style !== 'All' && count === 0) return null;
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() => setActiveStyle(style)}
                  className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    active
                      ? 'bg-accent text-[#050505] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-[var(--text-page)]'
                  }`}
                >
                  {style} <span className="opacity-70 tabular-nums">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-zinc-400">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            <span>Click any artwork to inspect in detail</span>
          </div>
        </div>

        {/* Exhibition Grid */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredWorks.map((work, index) => (
            <motion.article
              key={work.id}
              initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
              whileInView={{opacity: 1, y: 0}}
              viewport={{once: true, margin: '-50px'}}
              transition={{duration: 0.45, delay: index * 0.05, ease: [0.16, 1, 0.3, 1]}}
              className="group luxury-surface rounded-2xl overflow-hidden flex flex-col hover:border-accent/55 transition-colors duration-200"
            >
              <button
                type="button"
                onClick={() => setSelectedId(work.id)}
                data-cursor="media"
                aria-label={`Inspect ${work.title}`}
                className="relative aspect-[4/3] w-full bg-[#090909] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ResilientImage
                  src={work.imageUrl}
                  alt={`${work.title} — ${work.style} Arabic Calligraphy`}
                  title={work.title}
                  containerClassName="w-full h-full"
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505]/95 via-[#050505]/20 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-3 rounded-xl border border-white/[0.08] group-hover:border-accent/35 transition-colors"
                />

                <div className="absolute top-4 left-4 right-4 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md border border-accent/35 font-mono text-[10px] uppercase tracking-[0.16em] text-accent">
                    {work.style} Script
                  </span>
                  <span className="w-8 h-8 rounded-full bg-black/70 border border-white/15 group-hover:border-accent flex items-center justify-center text-zinc-300 group-hover:text-accent transition-colors">
                    <Expand className="w-3.5 h-3.5" />
                  </span>
                </div>

                {work.arabicPhrase && (
                  <div
                    dir="rtl"
                    lang="ar"
                    className="absolute bottom-4 left-5 right-5 text-right font-serif text-lg sm:text-xl text-accent drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] truncate"
                  >
                    {work.arabicPhrase}
                  </div>
                )}
              </button>

              <div className="p-6 flex flex-col flex-1 justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
                    <span className="truncate">{work.medium}</span>
                    <span className="shrink-0 text-accent tabular-nums">{work.year}</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-bold text-[var(--text-page)] group-hover:text-accent transition-colors">
                    {work.title}
                  </h3>
                  {work.translation && (
                    <p className="mt-1.5 text-xs italic text-zinc-300 leading-relaxed">
                      “{work.translation}”
                    </p>
                  )}
                  {work.description && (
                    <p className="mt-2 text-xs leading-relaxed text-zinc-400 line-clamp-2">
                      {work.description}
                    </p>
                  )}
                </div>

                <div className="pt-3.5 border-t border-white/10 flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {work.dimensions}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(work.id)}
                    className="font-mono tracking-wider text-accent hover:underline underline-offset-4 cursor-pointer"
                  >
                    VIEW PLATE →
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>

      {/* Lightbox Detail Modal */}
      {selectedWork && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedWork.title}
          onClick={() => setSelectedId(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl p-4 sm:p-8 flex items-center justify-center overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl luxury-surface rounded-2xl overflow-hidden border border-accent/35 shadow-2xl grid grid-cols-1 lg:grid-cols-12"
          >
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              aria-label="Close calligraphy inspection"
              className="absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-black/80 border border-white/20 hover:border-accent text-zinc-200 hover:text-accent flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="lg:col-span-7 relative bg-[#080808] aspect-[4/3] lg:aspect-auto lg:min-h-[420px]">
              <ResilientImage
                src={selectedWork.imageUrl}
                alt={selectedWork.title}
                title={selectedWork.title}
                containerClassName="w-full h-full"
                className="object-cover"
              />
              {displayWorks.length > 1 && (
                <div className="absolute inset-x-3 bottom-3 flex items-center justify-between pointer-events-none">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedId(
                        displayWorks[
                          (selectedIndex - 1 + displayWorks.length) % displayWorks.length
                        ].id,
                      )
                    }
                    aria-label="Previous artwork"
                    className="pointer-events-auto w-9 h-9 rounded-full bg-black/80 border border-white/20 hover:border-accent text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedId(displayWorks[(selectedIndex + 1) % displayWorks.length].id)
                    }
                    aria-label="Next artwork"
                    className="pointer-events-auto w-9 h-9 rounded-full bg-black/80 border border-white/20 hover:border-accent text-zinc-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.16em] text-accent">
                  <span>{selectedWork.style} Script</span>
                  <span>·</span>
                  <span className="tabular-nums">{selectedWork.year}</span>
                </div>

                {selectedWork.arabicPhrase && (
                  <div
                    dir="rtl"
                    lang="ar"
                    className="p-4 rounded-xl bg-[#080808] border border-accent/25 text-right font-serif text-2xl leading-relaxed text-accent"
                  >
                    {selectedWork.arabicPhrase}
                  </div>
                )}

                <div>
                  <h3 className="font-display text-2xl font-bold text-[var(--text-page)]">
                    {selectedWork.title}
                  </h3>
                  {selectedWork.translation && (
                    <p className="mt-1.5 text-sm italic text-zinc-300">
                      “{selectedWork.translation}”
                    </p>
                  )}
                </div>

                {selectedWork.description && (
                  <p className="text-sm leading-relaxed text-zinc-400">
                    {selectedWork.description}
                  </p>
                )}

                <dl className="pt-3 border-t border-white/10 space-y-2 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500">Medium</dt>
                    <dd className="text-right text-zinc-200">{selectedWork.medium}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-zinc-500">Dimensions</dt>
                    <dd className="font-mono text-zinc-200 tabular-nums">
                      {selectedWork.dimensions}
                    </dd>
                  </div>
                </dl>
              </div>

              <a
                href="#contact"
                onClick={() => setSelectedId(null)}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg gold-button"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>Inquire About This Artwork</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
