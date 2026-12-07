import {useCallback, useEffect, useState} from 'react';
import {AboutSection} from './components/AboutSection';
import {AdminPortal} from './components/AdminPortal';
import {CalligraphyGallerySection} from './components/CalligraphyGallerySection';
import {ContactSection} from './components/ContactSection';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {HeroSection} from './components/HeroSection';
import {LanguageGate} from './components/LanguageGate';
import {MissionSection} from './components/MissionSection';
import {MouseExperience} from './components/MouseExperience';
import {ParticleBandSection} from './components/ParticleBandSection';
import {ParticleConstellation} from './components/ParticleConstellation';
import {SiteLockedScreen} from './components/SiteLockedScreen';
import {SocialSection} from './components/SocialSection';
import {StartupIntro} from './components/StartupIntro';
import {VideosSection} from './components/VideosSection';
import {
  DEFAULT_ADMIN_SHORTCUT,
  DEFAULT_CALLIGRAPHY_WORKS,
  DEFAULT_SITE_FEATURES,
  DEFAULT_SITE_LOCK,
  DEFAULT_VIDEO_SLOTS,
  SITE_INFO,
  applyThemeToDocument,
  getInitialThemeId,
  matchesAdminShortcut,
  normalizeAdminShortcut,
  normalizeCalligraphyWorks,
  normalizeCustomLinks,
  normalizeSiteFeatures,
  normalizeSiteLock,
  normalizeThemeId,
  safeExternalUrl,
  sanitizeMediaUrl,
  type SiteOverrides,
} from './data/siteContent';
import {LanguageProvider, useLanguage} from './i18n/LanguageContext';
import {fetchPublicSiteConfig, testFirestoreConnection} from './lib/firebase';

const DEFAULT_SITE_DATA: SiteOverrides = {
  videoSlots: DEFAULT_VIDEO_SLOTS,
  calligraphyWorks: DEFAULT_CALLIGRAPHY_WORKS,
  heroIntro: SITE_INFO.heroIntro,
  heroSubtitle: SITE_INFO.heroSubtitle,
  locationText: SITE_INFO.location,
  publicEmail: SITE_INFO.email,
  missionStatement: SITE_INFO.missionStatement,
  aboutParagraphs: SITE_INFO.aboutParagraphs,
  publicName: SITE_INFO.publicName,
  profilePortrait: SITE_INFO.images.profilePortrait,
  aboutArtImage: SITE_INFO.images.aboutArt,
  missionQuranImage: SITE_INFO.images.missionQuran,
  youtubeUrl: SITE_INFO.youtubeUrl,
  youtubeHandle: SITE_INFO.youtubeHandle,
  instagramUrl: SITE_INFO.instagramUrl,
  instagramHandle: SITE_INFO.instagramHandle,
  customLinks: [],
  themeId: getInitialThemeId(),
  siteLock: DEFAULT_SITE_LOCK,
  features: DEFAULT_SITE_FEATURES,
  adminShortcut: DEFAULT_ADMIN_SHORTCUT,
};

function isAdminPath(): boolean {
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

function PortfolioShell() {
  const {isGateOpen} = useLanguage();
  const [siteData, setSiteData] = useState<SiteOverrides>(DEFAULT_SITE_DATA);
  const [siteDataLoaded, setSiteDataLoaded] = useState(false);
  const [visitorUnlocked, setVisitorUnlocked] = useState(false);
  const [hasCustomCopy, setHasCustomCopy] = useState({
    heroIntro: false,
    heroSubtitle: false,
    locationText: false,
    missionStatement: false,
    aboutParagraphs: false,
    publicName: false,
    profilePortrait: false,
    aboutArtImage: false,
    missionQuranImage: false,
  });
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => isAdminPath());
  const [showIntro, setShowIntro] = useState<boolean>(() => !isAdminPath());

  useEffect(() => {
    document.documentElement.classList.add('dark');
    void testFirestoreConnection();
    if (!isAdminPath()) {
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({type: 'pageview', label: window.location.pathname || '/'}),
      }).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    applyThemeToDocument(siteData.themeId, siteDataLoaded);
  }, [siteData.themeId, siteDataLoaded]);

  const computeCustomFlags = useCallback((next: SiteOverrides) => ({
    heroIntro: next.heroIntro.trim() !== SITE_INFO.heroIntro.trim(),
    heroSubtitle: next.heroSubtitle.trim() !== SITE_INFO.heroSubtitle.trim(),
    locationText: next.locationText.trim() !== SITE_INFO.location.trim(),
    missionStatement: next.missionStatement.trim() !== SITE_INFO.missionStatement.trim(),
    aboutParagraphs: next.aboutParagraphs.join('\n') !== SITE_INFO.aboutParagraphs.join('\n'),
    publicName: next.publicName.trim() !== SITE_INFO.publicName,
    profilePortrait: next.profilePortrait.trim() !== SITE_INFO.images.profilePortrait,
    aboutArtImage: next.aboutArtImage.trim() !== SITE_INFO.images.aboutArt,
    missionQuranImage: next.missionQuranImage.trim() !== SITE_INFO.images.missionQuran,
  }), []);

  const openPortal = useCallback(() => {
    setIsAdminRoute(true);
    if (!isAdminPath()) {
      window.history.pushState({admin: true}, '', '/admin');
    }
  }, []);

  const exitPortal = useCallback(() => {
    setIsAdminRoute(false);
    if (isAdminPath()) {
      window.history.pushState({admin: false}, '', '/');
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminRoute(isAdminPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load persisted site overrides (fast /api/site-data first, synchronized with Firestore site_config/main)
  useEffect(() => {
    let cancelled = false;
    let apiData: Partial<SiteOverrides> | null = null;
    let fsData: Partial<SiteOverrides> | null = null;

    const commitResolved = (data: Partial<SiteOverrides> | null, markLoaded: boolean) => {
      if (cancelled) return;
      if (!data) {
        if (markLoaded) setSiteDataLoaded(true);
        return;
      }

      const nextHeroIntro =
        typeof data.heroIntro === 'string' && data.heroIntro.trim()
          ? data.heroIntro.trim()
          : SITE_INFO.heroIntro;
      const nextHeroSubtitle =
        typeof data.heroSubtitle === 'string' && data.heroSubtitle.trim()
          ? data.heroSubtitle.trim()
          : SITE_INFO.heroSubtitle;
      const nextLocationText =
        typeof data.locationText === 'string' && data.locationText.trim()
          ? data.locationText.trim()
          : SITE_INFO.location;
      const nextPublicEmail =
        typeof data.publicEmail === 'string' && data.publicEmail.trim()
          ? data.publicEmail.trim()
          : SITE_INFO.email;
      const nextMission =
        typeof data.missionStatement === 'string' && data.missionStatement.trim()
          ? data.missionStatement.trim()
          : SITE_INFO.missionStatement;
      const nextAbout =
        Array.isArray(data.aboutParagraphs) && data.aboutParagraphs.length > 0
          ? data.aboutParagraphs
          : SITE_INFO.aboutParagraphs;
      const nextPublicName =
        typeof data.publicName === 'string' && data.publicName.trim()
          ? data.publicName.trim()
          : SITE_INFO.publicName;
      const nextPortrait =
        sanitizeMediaUrl(data.profilePortrait) || SITE_INFO.images.profilePortrait;
      const nextAboutArt =
        sanitizeMediaUrl(data.aboutArtImage) || SITE_INFO.images.aboutArt;
      const nextMissionImg =
        sanitizeMediaUrl(data.missionQuranImage) || SITE_INFO.images.missionQuran;
      const nextFeatures = normalizeSiteFeatures(data.features);
      const nextThemeId = normalizeThemeId(data.themeId);

      // Apply theme synchronously before mounting StartupIntro or updating React state
      applyThemeToDocument(nextThemeId);

      const nextSite: SiteOverrides = {
        videoSlots:
          Array.isArray(data.videoSlots) && data.videoSlots.length > 0
            ? data.videoSlots
            : DEFAULT_VIDEO_SLOTS,
        calligraphyWorks: normalizeCalligraphyWorks(data.calligraphyWorks),
        heroIntro: nextHeroIntro,
        heroSubtitle: nextHeroSubtitle,
        locationText: nextLocationText,
        publicEmail: nextPublicEmail,
        missionStatement: nextMission,
        aboutParagraphs: nextAbout,
        publicName: nextPublicName,
        profilePortrait: nextPortrait,
        aboutArtImage: nextAboutArt,
        missionQuranImage: nextMissionImg,
        youtubeUrl:
          (typeof data.youtubeUrl === 'string' && safeExternalUrl(data.youtubeUrl)) ||
          SITE_INFO.youtubeUrl,
        youtubeHandle:
          typeof data.youtubeHandle === 'string' && data.youtubeHandle.trim()
            ? data.youtubeHandle.trim()
            : SITE_INFO.youtubeHandle,
        instagramUrl:
          (typeof data.instagramUrl === 'string' && safeExternalUrl(data.instagramUrl)) ||
          SITE_INFO.instagramUrl,
        instagramHandle:
          typeof data.instagramHandle === 'string' && data.instagramHandle.trim()
            ? data.instagramHandle.trim()
            : SITE_INFO.instagramHandle,
        customLinks: normalizeCustomLinks(data.customLinks),
        themeId: nextThemeId,
        siteLock: normalizeSiteLock(data.siteLock),
        features: nextFeatures,
        adminShortcut: normalizeAdminShortcut(data.adminShortcut),
      };

      setSiteData(nextSite);
      setHasCustomCopy(computeCustomFlags(nextSite));
      if (!nextFeatures.startupIntro) {
        setShowIntro(false);
      }
      if (markLoaded) {
        setSiteDataLoaded(true);
      }
    };

    const apiPromise = fetch('/api/site-data')
      .then((res) => (res.ok ? (res.json() as Promise<Partial<SiteOverrides>>) : null))
      .then((resData) => {
        apiData = resData;
        if (resData) {
          commitResolved({...(resData || {}), ...(fsData || {})}, true);
        }
        return resData;
      })
      .catch(() => null);

    const firestorePromise = fetchPublicSiteConfig()
      .then((resData) => {
        fsData = resData;
        if (resData) {
          commitResolved({...(apiData || {}), ...(resData || {})}, true);
        }
        return resData;
      })
      .catch(() => null);

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) setSiteDataLoaded(true);
    }, 2200);

    Promise.all([apiPromise, firestorePromise]).finally(() => {
      window.clearTimeout(fallbackTimer);
      if (!cancelled && !apiData && !fsData) {
        setSiteDataLoaded(true);
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, [computeCustomFlags]);

  // Global customizable shortcut listener to toggle Admin Portal
  useEffect(() => {
    const togglePortal = () => {
      if (isAdminPath()) {
        exitPortal();
      } else {
        openPortal();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (document.activeElement?.closest('[data-shortcut-recorder="true"]')) {
        return;
      }

      if (matchesAdminShortcut(e, siteData.adminShortcut)) {
        e.preventDefault();
        e.stopPropagation();
        togglePortal();
      }
    };

    window.addEventListener('keydown', handleKeyDown, {capture: true});
    return () => {
      window.removeEventListener('keydown', handleKeyDown, {capture: true});
    };
  }, [openPortal, exitPortal, siteData.adminShortcut]);

  if (isAdminRoute) {
    return (
      <AdminPortal
        currentSite={siteData}
        onSiteUpdated={(next) => {
          setSiteData(next);
          setHasCustomCopy(computeCustomFlags(next));
          if (!next.siteLock.enabled) {
            setVisitorUnlocked(false);
          }
        }}
        onExitPortal={exitPortal}
      />
    );
  }

  if (!siteDataLoaded) {
    return (
      <div
        className="min-h-screen bg-[var(--bg-page)]"
        aria-busy="true"
        aria-label="Loading website"
      />
    );
  }

  const isLocked = siteData.siteLock.enabled && !visitorUnlocked;
  const introActive = siteData.features.startupIntro && showIntro;

  return (
    <div className="relative min-h-screen flex flex-col bg-[var(--bg-page)] text-[var(--text-page)]">
      <ParticleConstellation />
      {siteData.features.mouseEffects && <MouseExperience />}

      {isLocked ? (
        <SiteLockedScreen
          publicName={siteData.publicName}
          publicEmail={siteData.publicEmail}
          siteLock={siteData.siteLock}
          onUnlocked={() => setVisitorUnlocked(true)}
        />
      ) : (
        <>
          {introActive && (
            <StartupIntro
              publicName={hasCustomCopy.publicName ? siteData.publicName : undefined}
              themeId={siteData.themeId}
              onComplete={() => setShowIntro(false)}
            />
          )}

          {!introActive && siteData.features.languageGate && isGateOpen && (
            <LanguageGate
              publicNameOverride={hasCustomCopy.publicName ? siteData.publicName : undefined}
              onReplayIntro={siteData.features.startupIntro ? () => setShowIntro(true) : undefined}
            />
          )}

          <div className="relative z-10 flex flex-col min-h-screen">
            <Header
              publicNameOverride={hasCustomCopy.publicName ? siteData.publicName : undefined}
              features={siteData.features}
            />

            <main className="flex-1">
              <HeroSection
                heroIntroOverride={hasCustomCopy.heroIntro ? siteData.heroIntro : undefined}
                heroSubtitleOverride={
                  hasCustomCopy.heroSubtitle ? siteData.heroSubtitle : undefined
                }
                locationOverride={
                  hasCustomCopy.locationText ? siteData.locationText : undefined
                }
                publicNameOverride={hasCustomCopy.publicName ? siteData.publicName : undefined}
                profilePortraitOverride={
                  hasCustomCopy.profilePortrait ? siteData.profilePortrait : undefined
                }
                showVideos={siteData.features.showVideos}
                showLanguageSwitcher={siteData.features.languageGate}
              />
              <ParticleBandSection />
              {siteData.features.showAbout && (
                <AboutSection
                  aboutParagraphsOverride={
                    hasCustomCopy.aboutParagraphs ? siteData.aboutParagraphs : undefined
                  }
                  aboutArtImageOverride={
                    hasCustomCopy.aboutArtImage ? siteData.aboutArtImage : undefined
                  }
                />
              )}
              {siteData.features.showMission && (
                <MissionSection
                  missionStatementOverride={
                    hasCustomCopy.missionStatement ? siteData.missionStatement : undefined
                  }
                  missionQuranImageOverride={
                    hasCustomCopy.missionQuranImage ? siteData.missionQuranImage : undefined
                  }
                  publicNameOverride={hasCustomCopy.publicName ? siteData.publicName : undefined}
                />
              )}
              {siteData.features.showGallery && (
                <CalligraphyGallerySection works={siteData.calligraphyWorks} />
              )}
              {siteData.features.showVideos && (
                <VideosSection
                  slots={siteData.videoSlots}
                  youtubeUrlOverride={siteData.youtubeUrl}
                  youtubeHandleOverride={siteData.youtubeHandle}
                />
              )}
              {siteData.features.showContact && (
                <ContactSection
                  publicEmailOverride={siteData.publicEmail}
                  locationOverride={
                    hasCustomCopy.locationText ? siteData.locationText : undefined
                  }
                />
              )}
              {siteData.features.showSocial && (
                <SocialSection
                  youtubeUrlOverride={siteData.youtubeUrl}
                  youtubeHandleOverride={siteData.youtubeHandle}
                  instagramUrlOverride={siteData.instagramUrl}
                  instagramHandleOverride={siteData.instagramHandle}
                  customLinks={siteData.customLinks}
                />
              )}
            </main>

            <Footer
              publicNameOverride={hasCustomCopy.publicName ? siteData.publicName : undefined}
              publicEmailOverride={siteData.publicEmail}
              locationOverride={hasCustomCopy.locationText ? siteData.locationText : undefined}
              youtubeUrlOverride={siteData.youtubeUrl}
              youtubeHandleOverride={siteData.youtubeHandle}
              instagramUrlOverride={siteData.instagramUrl}
              instagramHandleOverride={siteData.instagramHandle}
              customLinks={siteData.customLinks}
              features={siteData.features}
            />
          </div>
        </>
      )}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <PortfolioShell />
    </LanguageProvider>
  );
}
