import {
  ArrowUpRight,
  BookOpen,
  Globe,
  Instagram,
  Link2,
  MessageCircle,
  Send,
  Share2,
  Youtube,
} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {
  SITE_INFO,
  safeExternalUrl,
  type CustomLinkIcon,
  type CustomLinkItem,
} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {ParticleTitle} from './ParticleTitle';

const LINK_ICONS: Record<CustomLinkIcon, typeof Globe> = {
  globe: Globe,
  youtube: Youtube,
  instagram: Instagram,
  send: Send,
  message: MessageCircle,
  book: BookOpen,
  share: Share2,
  link: Link2,
};

export function SocialSection({
  youtubeUrlOverride,
  youtubeHandleOverride,
  instagramUrlOverride,
  instagramHandleOverride,
  customLinks = [],
}: {
  youtubeUrlOverride?: string;
  youtubeHandleOverride?: string;
  instagramUrlOverride?: string;
  instagramHandleOverride?: string;
  customLinks?: CustomLinkItem[];
}) {
  const {t} = useLanguage();
  const prefersReducedMotion = useReducedMotion();

  const baseChannels = [
    {
      id: 'default-youtube',
      name: t.social.youtubeName,
      handle: youtubeHandleOverride || SITE_INFO.youtubeHandle,
      url: youtubeUrlOverride || SITE_INFO.youtubeUrl,
      subtitle: t.social.youtubeSubtitle,
      description: t.social.youtubeDesc,
      actionLabel: t.social.youtubeAction,
      icon: Youtube,
    },
    {
      id: 'default-instagram',
      name: t.social.instagramName,
      handle: instagramHandleOverride || SITE_INFO.instagramHandle,
      url: instagramUrlOverride || SITE_INFO.instagramUrl,
      subtitle: t.social.instagramSubtitle,
      description: t.social.instagramDesc,
      actionLabel: t.social.instagramAction,
      icon: Instagram,
    },
  ];

  const extraChannels = customLinks
    .filter((item) => item.enabled && Boolean(safeExternalUrl(item.url)))
    .map((item) => ({
      id: item.id,
      name: item.title || 'Link',
      handle: item.handle,
      url: safeExternalUrl(item.url) || '#',
      subtitle: item.subtitle || 'Official Link',
      description: item.description,
      actionLabel: item.actionLabel || 'Open Link',
      icon: LINK_ICONS[item.icon] || Globe,
    }));

  const socialChannels = [...baseChannels, ...extraChannels].map((ch, idx) => ({
    ...ch,
    index: String(idx + 1).padStart(2, '0'),
  }));

  return (
    <section
      id="social"
      className="relative py-20 sm:py-28"
    >
      <div className="max-w-7xl mx-auto px-6 sm:px-8 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-white/10">
          <div>
            <ParticleTitle text="CONNECT" maxWidth={400} />
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-page)]">
              {t.social.heading}
            </h2>
            <p className="mt-2 text-sm sm:text-base text-zinc-400 max-w-2xl">
              {t.social.subtitle}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {socialChannels.map((channel, idx) => {
            const Icon = channel.icon;
            return (
              <motion.a
                key={channel.id}
                href={channel.url}
                target="_blank"
                rel="noopener noreferrer"
                initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
                whileInView={{opacity: 1, y: 0}}
                viewport={{once: true, margin: '-60px'}}
                transition={{duration: 0.45, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1]}}
                className="group relative luxury-surface rounded-2xl p-7 sm:p-9 overflow-hidden flex flex-col justify-between gap-8 hover:border-accent/55 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {/* Subtle hover ambient glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 -right-20 w-56 h-56 rounded-full bg-accent/0 group-hover:bg-accent/10 blur-3xl transition-colors duration-300"
                />

                <div className="relative space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/12 group-hover:border-accent/60 flex items-center justify-center text-accent transition-colors">
                      <Icon className="w-6 h-6" strokeWidth={1.7} />
                    </div>
                    <span className="font-mono text-xs text-zinc-500 tabular-nums">
                      {channel.index}
                    </span>
                  </div>

                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent">
                      {channel.subtitle}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-baseline gap-3">
                      <h3 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-page)] group-hover:text-accent transition-colors">
                        {channel.name}
                      </h3>
                      {channel.handle && (
                        <span dir="ltr" className="font-mono text-xs text-zinc-400">
                          {channel.handle}
                        </span>
                      )}
                    </div>
                    {channel.description && (
                      <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                        {channel.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="relative pt-5 border-t border-white/10 flex items-center justify-between gap-4">
                  <span className="text-xs font-semibold text-[var(--text-page)] group-hover:text-accent transition-colors">
                    {channel.actionLabel}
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
    </section>
  );
}
