import {useMemo, useState} from 'react';
import {AlertCircle, Check, Globe, Loader2, RotateCcw, Search, X} from 'lucide-react';
import {motion, useReducedMotion} from 'motion/react';
import {SITE_INFO} from '../data/siteContent';
import {useLanguage} from '../i18n/LanguageContext';
import {KhatamMedallion} from './IslamicPattern';

export function LanguageGate({
  publicNameOverride,
  onReplayIntro,
}: {
  publicNameOverride?: string;
  onReplayIntro?: () => void;
}) {
  const {
    language,
    t,
    hasChosenLanguage,
    isTranslating,
    translatingTarget,
    translationError,
    closeLanguageGate,
    selectLanguage,
    languages,
  } = useLanguage();

  const prefersReducedMotion = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllLanguages, setShowAllLanguages] = useState(false);

  const featuredLanguages = useMemo(
    () => languages.filter((item) => item.featured),
    [languages],
  );

  const otherLanguages = useMemo(
    () => languages.filter((item) => !item.featured),
    [languages],
  );

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;
    return languages.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.nativeName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q),
    );
  }, [languages, searchQuery]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-gate-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#050505]/92 backdrop-blur-xl flex items-start sm:items-center justify-center p-4 sm:p-8"
    >
      <motion.div
        initial={prefersReducedMotion ? false : {opacity: 0, y: 16, scale: 0.98}}
        animate={{opacity: 1, y: 0, scale: 1}}
        transition={{duration: 0.35, ease: [0.16, 1, 0.3, 1]}}
        className="relative w-full max-w-4xl luxury-surface rounded-2xl p-6 sm:p-10 my-auto shadow-2xl"
      >
        {/* Close option only after user has already entered site once */}
        {hasChosenLanguage && !isTranslating && (
          <button
            type="button"
            onClick={closeLanguageGate}
            aria-label="Close language selector"
            className="absolute top-5 right-5 w-10 h-10 rounded-full border border-white/15 hover:border-accent text-zinc-400 hover:text-accent flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Header */}
        <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
          <motion.div
            initial={prefersReducedMotion ? false : {opacity: 0, y: -8}}
            animate={{opacity: 1, y: 0}}
            transition={{duration: 0.45, delay: 0.1}}
            className="inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-[0.2em] text-accent"
          >
            <motion.span
              animate={prefersReducedMotion ? undefined : {rotate: 360}}
              transition={{duration: 18, repeat: Infinity, ease: 'linear'}}
              className="inline-flex"
            >
              <KhatamMedallion className="w-4 h-4" />
            </motion.span>
            <span>{publicNameOverride || SITE_INFO.publicName}</span>
          </motion.div>

          <h1
            id="language-gate-title"
            className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F2EA] [text-wrap:balance]"
          >
            {t.gate.title}
          </h1>

          <p className="mt-2.5 text-sm sm:text-base text-zinc-400 leading-relaxed">
            {t.gate.subtitle}
          </p>
        </div>

        {/* Search All Languages */}
        <div className="mt-7 max-w-xl mx-auto">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              disabled={isTranslating}
              placeholder={t.gate.searchPlaceholder}
              className="w-full pl-11 pr-4 py-3 text-sm bg-[#080808] border border-white/15 rounded-full text-[#F5F2EA] placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-60"
            />
          </div>
        </div>

        {/* Live Translation Loading State */}
        {isTranslating && translatingTarget && (
          <div className="mt-6 flex items-center justify-center gap-3 py-4 px-5 rounded-xl bg-accent/10 border border-accent/35 text-sm text-[#F5F2EA]">
            <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
            <span>
              {t.gate.translatingStatus}{' '}
              <strong className="text-accent">
                {translatingTarget.nativeName} ({translatingTarget.name})
              </strong>
              ...
            </span>
          </div>
        )}

        {/* Translation Error Notice (Honest Failure Fallback) */}
        {translationError && !isTranslating && (
          <div
            role="alert"
            className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-red-950/30 border border-red-500/35 text-xs text-red-300"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{translationError}</span>
            </div>
            <button
              type="button"
              onClick={() => void selectLanguage('en')}
              className="px-3.5 py-1.5 rounded-full gold-button text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {t.gate.continueInEnglish}
            </button>
          </div>
        )}

        {/* Language Grid */}
        <div className="mt-7 space-y-6">
          {filteredList ? (
            filteredList.length === 0 ? (
              <p className="py-8 text-center text-sm text-zinc-500">
                {t.gate.noResults}
              </p>
            ) : (
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-500 mb-3">
                  {t.gate.allLanguagesTitle} ({filteredList.length})
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 max-h-72 overflow-y-auto pr-1">
                  {filteredList.map((item) => {
                    const active = hasChosenLanguage && language.code === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        disabled={isTranslating}
                        onClick={() => void selectLanguage(item.code)}
                        className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                          active
                            ? 'bg-accent/15 border-accent text-[#F5F2EA]'
                            : 'bg-white/[0.03] border-white/10 hover:border-accent/55 text-[#F5F2EA]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm truncate">
                            {item.nativeName}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {item.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          ) : (
            <>
              {/* Featured Instant Languages */}
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent mb-3">
                  {t.gate.featuredTitle}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {featuredLanguages.map((item) => {
                    const active = hasChosenLanguage && language.code === item.code;
                    return (
                      <button
                        key={item.code}
                        type="button"
                        disabled={isTranslating}
                        onClick={() => void selectLanguage(item.code)}
                        className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                          active
                            ? 'bg-accent/15 border-accent text-[#F5F2EA]'
                            : 'bg-white/[0.03] border-white/10 hover:border-accent/60 text-[#F5F2EA]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-sm truncate">
                            {item.nativeName}
                          </span>
                          {active && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {item.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Expandable All World Languages Drawer */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-2 text-xs text-zinc-400">
                    <Globe className="w-3.5 h-3.5 text-accent" />
                    <span>{languages.length} languages available</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {onReplayIntro && (
                      <button
                        type="button"
                        disabled={isTranslating}
                        onClick={onReplayIntro}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-accent bg-white/[0.03] border border-white/15 hover:border-accent/50 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Replay Intro</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={isTranslating}
                      onClick={() => setShowAllLanguages((prev) => !prev)}
                      className="px-4 py-1.5 text-xs font-medium text-accent bg-white/[0.03] border border-accent/30 hover:border-accent rounded-full transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {showAllLanguages ? t.gate.hideAllButton : t.gate.showAllButton}
                    </button>
                  </div>
                </div>

                {showAllLanguages && (
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
                    {otherLanguages.map((item) => {
                      const active = hasChosenLanguage && language.code === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          disabled={isTranslating}
                          onClick={() => void selectLanguage(item.code)}
                          className={`text-left px-3 py-2 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 ${
                            active
                              ? 'bg-accent/15 border-accent text-[#F5F2EA]'
                              : 'bg-white/[0.02] border-white/10 hover:border-accent/55 text-[#F5F2EA]'
                          }`}
                        >
                          <div className="text-xs font-medium truncate">
                            {item.nativeName}
                          </div>
                          <div className="text-[10px] text-zinc-400 truncate">
                            {item.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}
