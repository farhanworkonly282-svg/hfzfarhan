import {useState} from 'react';
import {motion, useReducedMotion} from 'motion/react';
import {SITE_INFO} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {IslamicPattern, KhatamMedallion} from './IslamicPattern';
import {ParticleTitle} from './ParticleTitle';
import {ResilientImage} from './ResilientImage';

const NODE_LAYOUT: Record<
  string,
  {positionClass: string; svgX: number; svgY: number}
> = {
  quran: {
    positionClass: 'top-6 left-10 lg:left-24',
    svgX: 190,
    svgY: 46,
  },
  hadith: {
    positionClass: 'top-6 right-10 lg:right-24',
    svgX: 810,
    svgY: 46,
  },
  reminders: {
    positionClass: 'top-1/2 -translate-y-1/2 left-4 lg:left-12',
    svgX: 120,
    svgY: 150,
  },
  calligraphy: {
    positionClass: 'top-1/2 -translate-y-1/2 right-4 lg:right-12',
    svgX: 880,
    svgY: 150,
  },
  shorts: {
    positionClass: 'bottom-6 left-12 lg:left-28',
    svgX: 205,
    svgY: 254,
  },
  art: {
    positionClass: 'bottom-6 right-12 lg:right-28',
    svgX: 795,
    svgY: 254,
  },
};

export function MissionSection({
  missionStatementOverride,
  missionQuranImageOverride,
  publicNameOverride,
}: {
  missionStatementOverride?: string;
  missionQuranImageOverride?: string;
  publicNameOverride?: string;
}) {
  const {t} = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const nodes = t.mission.nodes.map((node) => ({
    ...node,
    ...(NODE_LAYOUT[node.id] || {
      positionClass: 'top-6 left-10',
      svgX: 200,
      svgY: 50,
    }),
  }));

  const activeNode = nodes.find((node) => node.id === selectedNodeId) || null;
  const statement = missionStatementOverride || t.mission.statement;

  return (
    <section
      id="mission"
      className="relative overflow-hidden py-20 sm:py-28 border-b border-white/10"
    >
      <IslamicPattern className="absolute inset-0" opacity={0.03} />

      <div className="relative max-w-7xl mx-auto px-6 sm:px-8 space-y-10">
        {/* Prominent Mission Split Card */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 20}}
          whileInView={{opacity: 1, y: 0}}
          viewport={{once: true, margin: '-80px'}}
          transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
          className="luxury-surface rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
        >
          {/* Left Column: Mission Statement */}
          <div className="lg:col-span-7 p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
            <div>
              <ParticleTitle text="MY MISSION" maxWidth={440} />

              <div className="flex items-center gap-2.5 text-xs font-medium text-accent">
                <KhatamMedallion className="w-4 h-4 shrink-0 animate-gold-pulse" />
                <span>{t.mission.kicker}</span>
              </div>

              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EA]">
                {t.mission.heading}
              </h2>

              <blockquote className="mt-7 font-display text-xl sm:text-2xl lg:text-[1.75rem] leading-[1.42] font-medium text-[#F5F2EA] [text-wrap:balance]">
                &ldquo;{statement}&rdquo;
              </blockquote>
            </div>

            <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-zinc-400">
              <span>{t.mission.footerLeft}</span>
              <span className="text-accent font-medium">{publicNameOverride || t.hero.name}</span>
            </div>
          </div>

          {/* Right Column: Qur'an Visual Atmosphere */}
          <div className="lg:col-span-5 min-h-[280px] lg:min-h-0 border-t lg:border-t-0 lg:border-s border-white/10">
            <div className="relative h-full w-full">
              <ResilientImage
                src={missionQuranImageOverride || SITE_INFO.images.missionQuran}
                alt="Open Holy Quran resting on a carved wooden stand in warm golden light"
                title={t.mission.heading}
                containerClassName="w-full h-full lg:h-full"
                className="lg:h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050505]/70 via-transparent to-transparent"
              />
            </div>
          </div>
        </motion.div>

        {/* Orbital Focus Map with Connected Vectors */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
          whileInView={{opacity: 1, y: 0}}
          viewport={{once: true, margin: '-60px'}}
          transition={{duration: 0.5, ease: [0.16, 1, 0.3, 1]}}
          className="luxury-surface rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
              {t.mission.orbitalHeading}
            </span>
            <span className="font-mono text-[11px] text-zinc-500">
              {activeNode
                ? `${activeNode.label} · ${t.mission.orbitalResetHint}`
                : t.mission.orbitalSelectHint}
            </span>
          </div>

          {/* Desktop Orbital Hub */}
          <div dir="ltr" className="hidden md:block relative h-[300px] mt-4">
            {/* SVG Vector Connectors & Concentric Orbital Rings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 1000 300"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <ellipse
                cx="500"
                cy="150"
                rx="240"
                ry="112"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="4 6"
              />
              <ellipse
                cx="500"
                cy="150"
                rx="380"
                ry="135"
                fill="none"
                stroke="rgba(255,255,255,0.04)"
              />

              {nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                return (
                  <line
                    key={node.id}
                    x1="500"
                    y1="150"
                    x2={node.svgX}
                    y2={node.svgY}
                    stroke={isSelected ? 'rgba(var(--accent-rgb),0.75)' : 'rgba(255,255,255,0.12)'}
                    strokeWidth={isSelected ? 1.5 : 1}
                    strokeDasharray={isSelected ? undefined : '4 5'}
                  />
                );
              })}
            </svg>

            {/* Center Core Hub */}
            <button
              type="button"
              onClick={() => setSelectedNodeId(null)}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full bg-[#F5F2EA] text-[#050505] shadow-[0_0_50px_rgba(var(--accent-rgb),0.28)] ring-4 ring-white/5 flex flex-col items-center justify-center text-center p-3 cursor-pointer transition-transform duration-150 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span className="font-display text-xs font-extrabold tracking-wider uppercase leading-tight">
                {activeNode ? activeNode.label : t.mission.orbitalCenterLabel}
              </span>
            </button>

            {/* Orbiting Nodes */}
            {nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                  className={`absolute ${node.positionClass} px-4 py-2 rounded-lg font-mono text-[11px] tracking-wider border transition-all duration-150 cursor-pointer whitespace-nowrap shadow-lg ${
                    isSelected
                      ? 'bg-accent text-[#050505] border-accent font-semibold scale-105'
                      : 'bg-[#0C0C0C]/95 text-zinc-300 border-white/15 hover:border-accent/65 hover:text-[#F5F2EA]'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>

          {/* Mobile Clean Button Grid */}
          <div className="md:hidden grid grid-cols-2 gap-2.5 mt-4">
            {nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedNodeId(isSelected ? null : node.id)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-medium border text-start transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-accent text-[#050505] border-accent font-semibold'
                      : 'bg-white/[0.03] text-zinc-300 border-white/10'
                  }`}
                >
                  {node.label}
                </button>
              );
            })}
          </div>

          <p className="mt-4 pt-4 border-t border-white/10 text-center text-xs sm:text-sm text-zinc-300">
            {activeNode ? activeNode.description : t.mission.orbitalDefaultSummary}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
