import {useState} from 'react';
import {ExternalLink, Play} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {
  DEFAULT_VIDEO_SLOTS,
  SITE_INFO,
  extractYouTubeId,
  getYouTubeThumbnail,
  safeExternalUrl,
  type VideoCategory,
  type VideoSlot,
} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {ParticleTitle} from './ParticleTitle';
import {ResilientImage} from './ResilientImage';
import {VideoSlotModal} from './VideoSlotModal';

interface VideosSectionProps {
  slots: VideoSlot[];
  youtubeUrlOverride?: string;
  youtubeHandleOverride?: string;
}

const CATEGORIES: VideoCategory[] = [
  'All',
  "Qur'anic Excerpts",
  'Hadith Excerpts',
  'Islamic Reminders',
  'YouTube Shorts',
];

export function VideosSection({
  slots,
  youtubeUrlOverride,
  youtubeHandleOverride,
}: VideosSectionProps) {
  const {t} = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [activeCategory, setActiveCategory] = useState<VideoCategory>('All');
  const [selectedSlot, setSelectedSlot] = useState<VideoSlot | null>(null);
  const ytUrl = youtubeUrlOverride || SITE_INFO.youtubeUrl;
  const ytHandle = youtubeHandleOverride || SITE_INFO.youtubeHandle;

  const categoryLabels: Record<VideoCategory, string> = {
    All: t.videos.categories.all,
    "Qur'anic Excerpts": t.videos.categories.quran,
    'Hadith Excerpts': t.videos.categories.hadith,
    'Islamic Reminders': t.videos.categories.reminders,
    'YouTube Shorts': t.videos.categories.shorts,
  };

  const filteredSlots =
    activeCategory === 'All'
      ? slots
      : slots.filter((slot) => slot.category === activeCategory);

  return (
    <section
      id="videos"
      className="relative py-20 sm:py-28 border-b border-white/10"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-white/10">
          <div>
            <ParticleTitle text="MY VIDEOS" maxWidth={440} />
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EA]">
              {t.videos.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
              {t.videos.subtitle}
            </p>
          </div>

          <a
            href={ytUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-full gold-button transition-transform duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <span>{t.videos.channelCta}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Category Filter Tabs */}
        <div className="mt-8 flex flex-wrap items-center gap-1.5 p-1.5 bg-white/[0.03] border border-white/10 rounded-full w-fit">
          {CATEGORIES.map((category) => {
            const active = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setActiveCategory(category)}
                className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? 'bg-accent text-[#050505] font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-[#F5F2EA]'
                }`}
              >
                {categoryLabels[category]}
              </button>
            );
          })}
        </div>

        {/* Video Cards Grid */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-8">
          {filteredSlots.map((slot, index) => {
            const videoId = extractYouTubeId(slot.youtubeUrl);
            const thumbnail = getYouTubeThumbnail(slot.youtubeUrl, slot.customThumbnail);
            const isConfigured = Boolean(videoId && slot.title.trim());

            const baseDefault = DEFAULT_VIDEO_SLOTS.find((d) => d.id === slot.id);
            const localizedDefault = t.videos.defaultSlots.find((d) => d.id === slot.id);
            const localizedCategory = categoryLabels[slot.category] || slot.category;

            const displaySlotLabel =
              localizedDefault && baseDefault && slot.slotLabel === baseDefault.slotLabel
                ? localizedDefault.slotLabel
                : slot.slotLabel;

            const displayDescription =
              localizedDefault && baseDefault && slot.description === baseDefault.description
                ? localizedDefault.description
                : slot.description;

            return (
              <motion.article
                key={slot.id}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, margin: '-60px'}}
                transition={{duration: 0.45, delay: index * 0.05, ease: [0.16, 1, 0.3, 1]}}
                className="group luxury-surface rounded-2xl overflow-hidden flex flex-col hover:border-accent/50 transition-colors duration-200"
              >
                <div
                  data-cursor="media"
                  className="relative aspect-video w-full bg-[#0A0A0A] overflow-hidden"
                >
                  <ResilientImage
                    src={thumbnail || SITE_INFO.images.videoStudio}
                    alt={
                      isConfigured
                        ? `${slot.title} — ${localizedCategory}`
                        : `${localizedCategory} — ${SITE_INFO.youtubeHandle}`
                    }
                    title={isConfigured ? slot.title : displaySlotLabel}
                    containerClassName="w-full h-full"
                    className={`transition-transform duration-500 group-hover:scale-[1.04] ${
                      isConfigured ? 'opacity-95' : 'opacity-60'
                    }`}
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505]/95 via-[#050505]/30 to-transparent"
                  />

                  {/* Subtle architectural inner frame */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-3 rounded-xl border border-white/[0.08] group-hover:border-accent/30 transition-colors"
                  />

                  {isConfigured ? (
                    <button
                      type="button"
                      onClick={() => setSelectedSlot(slot)}
                      aria-label={`${t.videos.watchVideo}: ${slot.title}`}
                      className="absolute inset-0 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="inline-flex items-center justify-center w-16 h-16 rounded-full gold-button ring-8 ring-black/35 transition-transform duration-200 group-hover:scale-110">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </span>
                    </button>
                  ) : (
                    <a
                      href={SITE_INFO.youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${t.videos.openOnYoutube}: ${localizedCategory}`}
                      className="absolute inset-0 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      <span className="inline-flex items-center justify-center w-16 h-16 rounded-full gold-button ring-8 ring-black/35 transition-transform duration-200 group-hover:scale-110">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </span>
                    </a>
                  )}
                </div>

                <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono text-accent">
                      <span>{localizedCategory}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-400">
                        {isConfigured ? t.videos.youtubeVideoTag : SITE_INFO.youtubeHandle}
                      </span>
                    </div>

                    <h3 className="mt-2.5 font-display text-xl sm:text-2xl font-bold text-[#F5F2EA] group-hover:text-accent transition-colors">
                      {isConfigured ? slot.title : displaySlotLabel}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      {displayDescription}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-white/10 flex items-center justify-between gap-4 text-xs">
                    {isConfigured ? (
                      <button
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className="font-mono tracking-wider text-accent hover:underline underline-offset-4 cursor-pointer"
                      >
                        {t.videos.watchVideo}
                      </button>
                    ) : (
                      <span className="font-mono tracking-wider text-zinc-500">
                        {t.videos.channelSeries}
                      </span>
                    )}

                    <a
                      href={(isConfigured && safeExternalUrl(slot.youtubeUrl)) || ytUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-accent transition-colors"
                    >
                      <span>{t.videos.openOnYoutube}</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>

      <VideoSlotModal
        slot={selectedSlot}
        initialMode="play"
        onSave={() => undefined}
        onClose={() => setSelectedSlot(null)}
      />
    </section>
  );
}
