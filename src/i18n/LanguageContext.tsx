import {createContext, useCallback, useContext, useEffect, useState, type ReactNode} from 'react';
import {getLanguageByCode, WORLD_LANGUAGES} from './languages';
import {EN_TRANSLATIONS} from './locales/en';
import {BUILTIN_LOCALES, flattenTranslations, unflattenTranslations} from './translateHelpers';
import type {LanguageOption, SiteTranslations} from './types';

interface LanguageContextValue {
  language: LanguageOption;
  dir: 'ltr' | 'rtl';
  t: SiteTranslations;
  hasChosenLanguage: boolean;
  isGateOpen: boolean;
  isTranslating: boolean;
  translatingTarget: LanguageOption | null;
  translationError: string;
  openLanguageGate: () => void;
  closeLanguageGate: () => void;
  selectLanguage: (code: string) => Promise<void>;
  languages: LanguageOption[];
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({children}: {children: ReactNode}) {
  const [language, setLanguage] = useState<LanguageOption>(() => getLanguageByCode('en'));
  const [translations, setTranslations] = useState<SiteTranslations>(EN_TRANSLATIONS);
  const [hasChosenLanguage, setHasChosenLanguage] = useState(false);
  const [isGateOpen, setIsGateOpen] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatingTarget, setTranslatingTarget] = useState<LanguageOption | null>(null);
  const [translationError, setTranslationError] = useState('');
  const [memoryCache, setMemoryCache] = useState<Record<string, SiteTranslations>>(() => ({
    ...BUILTIN_LOCALES,
  }));

  const dir: 'ltr' | 'rtl' = language.rtl ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language.code;
    document.documentElement.dir = dir;
  }, [language.code, dir]);

  const selectLanguage = useCallback(
    async (code: string) => {
      const target = getLanguageByCode(code);
      setTranslationError('');

      // Check instant built-in or memory-cached locale
      const existing = memoryCache[target.code];
      if (existing) {
        setLanguage(target);
        setTranslations(existing);
        setHasChosenLanguage(true);
        setIsGateOpen(false);
        return;
      }

      // Fetch on-demand translation from server cache / MyMemory
      setIsTranslating(true);
      setTranslatingTarget(target);
      try {
        const flatSource = flattenTranslations(EN_TRANSLATIONS);
        // Omit gate internal strings from translation batch to reduce latency
        const siteStrings: Record<string, string> = {};
        for (const [k, v] of Object.entries(flatSource)) {
          if (!k.startsWith('gate.')) {
            siteStrings[k] = v;
          }
        }

        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            targetLang: target.code,
            strings: siteStrings,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          translated?: Record<string, string>;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.translated) {
          setTranslationError(data.error || EN_TRANSLATIONS.gate.errorStatus);
          return;
        }

        const merged = unflattenTranslations(data.translated, EN_TRANSLATIONS);
        setMemoryCache((prev) => ({...prev, [target.code]: merged}));
        setLanguage(target);
        setTranslations(merged);
        setHasChosenLanguage(true);
        setIsGateOpen(false);
      } catch {
        setTranslationError(EN_TRANSLATIONS.gate.errorStatus);
      } finally {
        setIsTranslating(false);
        setTranslatingTarget(null);
      }
    },
    [memoryCache],
  );

  const openLanguageGate = useCallback(() => {
    setTranslationError('');
    setIsGateOpen(true);
  }, []);

  const closeLanguageGate = useCallback(() => {
    if (hasChosenLanguage) {
      setIsGateOpen(false);
    }
  }, [hasChosenLanguage]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        dir,
        t: translations,
        hasChosenLanguage,
        isGateOpen,
        isTranslating,
        translatingTarget,
        translationError,
        openLanguageGate,
        closeLanguageGate,
        selectLanguage,
        languages: WORLD_LANGUAGES,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
