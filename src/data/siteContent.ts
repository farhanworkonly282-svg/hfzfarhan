export type VideoCategory =
  | 'All'
  | "Qur'anic Excerpts"
  | 'Hadith Excerpts'
  | 'Islamic Reminders'
  | 'YouTube Shorts';

export interface VideoSlot {
  id: string;
  slotLabel: string;
  category: Exclude<VideoCategory, 'All'>;
  title: string;
  youtubeUrl: string;
  customThumbnail?: string;
  description: string;
}

export type SiteThemeId =
  | 'gold-obsidian'
  | 'silver-black'
  | 'emerald-obsidian'
  | 'bronze-obsidian';

export interface SiteThemeDefinition {
  id: SiteThemeId;
  name: string;
  subtitle: string;
  accent: string;
  accentLight: string;
  accentDark: string;
  accentRgb: string;
  accentLightRgb: string;
  bgHex: string;
  textHex: string;
}

export const SITE_THEMES: Record<SiteThemeId, SiteThemeDefinition> = {
  'gold-obsidian': {
    id: 'gold-obsidian',
    name: 'Gold & Obsidian',
    subtitle: '24K gold · Royal swirling constellation & Mihrab arch motion',
    accent: '#D4AF37',
    accentLight: '#F5E6B3',
    accentDark: '#AA8220',
    accentRgb: '212, 175, 55',
    accentLightRgb: '245, 230, 179',
    bgHex: '#050505',
    textHex: '#F5F2EA',
  },
  'silver-black': {
    id: 'silver-black',
    name: 'Silver & Black',
    subtitle: 'Platinum silver · Precision light-rain, laser scan & diamond sonar motion',
    accent: '#CBD5E1',
    accentLight: '#F8FAFC',
    accentDark: '#64748B',
    accentRgb: '203, 213, 225',
    accentLightRgb: '248, 250, 252',
    bgHex: '#030304',
    textHex: '#F1F5F9',
  },
  'emerald-obsidian': {
    id: 'emerald-obsidian',
    name: 'Emerald & Black',
    subtitle: 'Emerald green · Flowing aurora waves & rising glowing embers',
    accent: '#34D399',
    accentLight: '#A7F3D0',
    accentDark: '#059669',
    accentRgb: '52, 211, 153',
    accentLightRgb: '167, 243, 208',
    bgHex: '#040605',
    textHex: '#ECFDF5',
  },
  'bronze-obsidian': {
    id: 'bronze-obsidian',
    name: 'Bronze & Black',
    subtitle: 'Copper bronze · Elliptical astrolabe orbits & sunburst ray motion',
    accent: '#D99B52',
    accentLight: '#F5D6AA',
    accentDark: '#9A6324',
    accentRgb: '217, 155, 82',
    accentLightRgb: '245, 214, 170',
    bgHex: '#050404',
    textHex: '#F7F1E8',
  },
};

export function normalizeThemeId(raw: unknown): SiteThemeId {
  if (typeof raw === 'string' && raw in SITE_THEMES) {
    return raw as SiteThemeId;
  }
  return 'gold-obsidian';
}

const THEME_CACHE_KEY = 'hfz_active_theme';

export function getInitialThemeId(): SiteThemeId {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.dataset.siteTheme;
    if (attr && attr in SITE_THEMES) {
      return attr as SiteThemeId;
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const cached = window.localStorage.getItem(THEME_CACHE_KEY);
      if (cached && cached in SITE_THEMES) {
        return cached as SiteThemeId;
      }
    } catch {
      // Ignore storage restrictions
    }
  }
  return 'gold-obsidian';
}

export function getLiveThemeId(): SiteThemeId {
  if (typeof document === 'undefined') return 'gold-obsidian';
  return normalizeThemeId(document.documentElement.dataset.siteTheme);
}

export function getLiveThemeRgb(): {accentRgb: string; accentLightRgb: string} {
  const def = SITE_THEMES[getLiveThemeId()];
  if (def) {
    return {accentRgb: def.accentRgb, accentLightRgb: def.accentLightRgb};
  }
  if (typeof window === 'undefined') {
    return {accentRgb: '212, 175, 55', accentLightRgb: '245, 230, 179'};
  }
  const styles = window.getComputedStyle(document.documentElement);
  const accentRgb = styles.getPropertyValue('--accent-rgb').trim() || '212, 175, 55';
  const accentLightRgb = styles.getPropertyValue('--accent-light-rgb').trim() || '245, 230, 179';
  return {accentRgb, accentLightRgb};
}

export type CustomLinkIcon =
  | 'globe'
  | 'youtube'
  | 'instagram'
  | 'send'
  | 'message'
  | 'book'
  | 'share'
  | 'link';

export interface CustomLinkItem {
  id: string;
  title: string;
  subtitle: string;
  handle: string;
  url: string;
  description: string;
  actionLabel: string;
  icon: CustomLinkIcon;
  enabled: boolean;
}

export interface SiteLockConfig {
  enabled: boolean;
  title: string;
  message: string;
  hasPasscode?: boolean;
}

export const DEFAULT_SITE_LOCK: SiteLockConfig = {
  enabled: false,
  title: 'Website Temporarily Locked',
  message:
    "Assalamu Alaikum. This website is currently paused for updates and will reopen soon, Insha'Allah.",
  hasPasscode: false,
};

export interface SiteFeatureToggles {
  startupIntro: boolean;
  languageGate: boolean;
  mouseEffects: boolean;
  showAbout: boolean;
  showMission: boolean;
  showGallery: boolean;
  showVideos: boolean;
  showContact: boolean;
  showSocial: boolean;
}

export const DEFAULT_SITE_FEATURES: SiteFeatureToggles = {
  startupIntro: true,
  languageGate: true,
  mouseEffects: true,
  showAbout: true,
  showMission: true,
  showGallery: true,
  showVideos: true,
  showContact: true,
  showSocial: true,
};

export type CalligraphyStyle =
  | 'All'
  | 'Thuluth'
  | 'Diwani'
  | 'Kufic'
  | 'Naskh'
  | 'Sunbuli';

export interface CalligraphyWork {
  id: string;
  title: string;
  arabicPhrase: string;
  translation: string;
  style: Exclude<CalligraphyStyle, 'All'>;
  medium: string;
  year: string;
  dimensions: string;
  imageUrl: string;
  description: string;
}

export const VALID_CALLIGRAPHY_STYLES: Exclude<CalligraphyStyle, 'All'>[] = [
  'Thuluth',
  'Diwani',
  'Kufic',
  'Naskh',
  'Sunbuli',
];

export const VALID_CUSTOM_LINK_ICONS: CustomLinkIcon[] = [
  'globe',
  'youtube',
  'instagram',
  'send',
  'message',
  'book',
  'share',
  'link',
];

export interface SiteOverrides {
  videoSlots: VideoSlot[];
  calligraphyWorks: CalligraphyWork[];
  heroIntro: string;
  heroSubtitle: string;
  locationText: string;
  publicEmail: string;
  missionStatement: string;
  aboutParagraphs: string[];
  publicName: string;
  profilePortrait: string;
  aboutArtImage: string;
  missionQuranImage: string;
  youtubeUrl: string;
  youtubeHandle: string;
  instagramUrl: string;
  instagramHandle: string;
  customLinks: CustomLinkItem[];
  themeId: SiteThemeId;
  siteLock: SiteLockConfig;
  features: SiteFeatureToggles;
  adminShortcut: AdminShortcutConfig;
}

export function applyThemeToDocument(themeId: SiteThemeId, persistCache = true): void {
  if (typeof document === 'undefined') return;
  const normalized = normalizeThemeId(themeId);
  if (normalized === 'gold-obsidian') {
    delete document.documentElement.dataset.siteTheme;
  } else {
    document.documentElement.dataset.siteTheme = normalized;
  }
  if (persistCache) {
    try {
      window.localStorage.setItem(THEME_CACHE_KEY, normalized);
    } catch {
      // Ignore storage restrictions
    }
  }
  window.dispatchEvent(new CustomEvent('site-theme-change', {detail: normalized}));
}

export function normalizeSiteLock(raw: unknown): SiteLockConfig {
  if (!raw || typeof raw !== 'object') return {...DEFAULT_SITE_LOCK};
  const obj = raw as Record<string, unknown>;
  return {
    enabled: Boolean(obj.enabled),
    title:
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim().slice(0, 140)
        : DEFAULT_SITE_LOCK.title,
    message:
      typeof obj.message === 'string' && obj.message.trim()
        ? obj.message.trim().slice(0, 600)
        : DEFAULT_SITE_LOCK.message,
    hasPasscode: Boolean(obj.hasPasscode),
  };
}

export function normalizeSiteFeatures(raw: unknown): SiteFeatureToggles {
  if (!raw || typeof raw !== 'object') return {...DEFAULT_SITE_FEATURES};
  const obj = raw as Record<string, unknown>;
  return {
    startupIntro:
      typeof obj.startupIntro === 'boolean' ? obj.startupIntro : DEFAULT_SITE_FEATURES.startupIntro,
    languageGate:
      typeof obj.languageGate === 'boolean' ? obj.languageGate : DEFAULT_SITE_FEATURES.languageGate,
    mouseEffects:
      typeof obj.mouseEffects === 'boolean' ? obj.mouseEffects : DEFAULT_SITE_FEATURES.mouseEffects,
    showAbout: typeof obj.showAbout === 'boolean' ? obj.showAbout : DEFAULT_SITE_FEATURES.showAbout,
    showMission:
      typeof obj.showMission === 'boolean' ? obj.showMission : DEFAULT_SITE_FEATURES.showMission,
    showGallery:
      typeof obj.showGallery === 'boolean' ? obj.showGallery : DEFAULT_SITE_FEATURES.showGallery,
    showVideos: typeof obj.showVideos === 'boolean' ? obj.showVideos : DEFAULT_SITE_FEATURES.showVideos,
    showContact:
      typeof obj.showContact === 'boolean' ? obj.showContact : DEFAULT_SITE_FEATURES.showContact,
    showSocial: typeof obj.showSocial === 'boolean' ? obj.showSocial : DEFAULT_SITE_FEATURES.showSocial,
  };
}

export function normalizeCustomLinks(raw: unknown): CustomLinkItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 16).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const icon =
      typeof obj.icon === 'string' &&
      VALID_CUSTOM_LINK_ICONS.includes(obj.icon as CustomLinkIcon)
        ? (obj.icon as CustomLinkIcon)
        : 'globe';
    return {
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 64)
          : `link-${idx + 1}`,
      title: typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : 'Custom Link',
      subtitle: typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 60) : 'Official Link',
      handle: typeof obj.handle === 'string' ? obj.handle.trim().slice(0, 80) : '',
      url: typeof obj.url === 'string' ? safeExternalUrl(obj.url) || '' : '',
      description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 260) : '',
      actionLabel:
        typeof obj.actionLabel === 'string' && obj.actionLabel.trim()
          ? obj.actionLabel.trim().slice(0, 48)
          : 'Visit Link',
      icon,
      enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
    };
  });
}

export const SITE_INFO = {
  publicName: 'Hafiz Muhamed Farhan',
  handle: 'HfzFarhanGDR',
  websiteUrl: 'https://hfzfarhangdr.vercel.app',
  heroHeading: "Assalamu Alaikum, I'm Hafiz Muhamed Farhan",
  heroSubtitle: 'Islamic Content Creator | Hafiz | Creative Artist',
  location: 'Gudalur, The Nilgiris, Tamil Nadu, India',
  heroIntro:
    "Welcome to my personal space. Having memorised the Holy Qur'an at GIFT Islamic Academy, Gudalur, and currently learning at Islamic Da'wa Academy, Akode, I share heartfelt reflections, authentic reminders, Arabic calligraphy, and creative artwork.",
  aboutHeading: 'A Little About Me',
  aboutParagraphs: [
    "My name is Hafiz Muhamed Farhan, and I hail from the serene hills of Gudalur in The Nilgiris, Tamil Nadu, India. By the grace of Allah, I memorised the entire Holy Qur'an at GIFT Islamic Academy, Gudalur—a foundational journey that continues to shape my character, perspective, and daily rhythm.",
    "Currently, I am continuing my Islamic studies at Islamic Da'wa Academy, Akode, deepening my connection to the Qur'an and authentic Hadith while preparing meaningful lessons to share with people.",
    'Alongside my studies and Islamic content creation, I have a deep appreciation for Arabic calligraphy, drawing, and creative visual expression. I enjoy bringing traditional artistic forms and thoughtful digital storytelling together.',
  ],
  education: {
    memorisedAt: 'GIFT Islamic Academy, Gudalur',
    studyingAt: "Islamic Da'wa Academy, Akode",
  },
  missionHeading: 'My Mission',
  missionStatement:
    "To share the messages and lessons I have learned from the Qur'an and authentic Hadith with people, inspiring hearts and encouraging everyone to follow the guidance of Islam.",
  email: 'farhanart282@gmail.com',
  youtubeUrl: 'https://www.youtube.com/@depthsofislam',
  youtubeHandle: '@depthsofislam',
  instagramUrl: 'https://www.instagram.com/farha_n_7143/',
  instagramHandle: '@farha_n_7143',
  images: {
    profilePortrait: '/assets/aistudio/image_cc584880.png',
    aboutArt: '/src/assets/images/hfz_work_calligraphy_1795795539759.jpg',
    missionQuran: '/src/assets/images/mission_quran_atmosphere_1795796531213.jpg',
    videoStudio: '/src/assets/images/hfz_work_youtube_studio_1795795540160.jpg',
  },
};

export const DEFAULT_VIDEO_SLOTS: VideoSlot[] = [
  {
    id: 'slot-quran-excerpts',
    slotLabel: "Slot 01 · Qur'anic Excerpts",
    category: "Qur'anic Excerpts",
    title: '',
    youtubeUrl: '',
    description:
      "Ready for your Qur'anic excerpt or recitation video link from @depthsofislam.",
  },
  {
    id: 'slot-hadith-excerpts',
    slotLabel: 'Slot 02 · Hadith Excerpts',
    category: 'Hadith Excerpts',
    title: '',
    youtubeUrl: '',
    description:
      'Ready for your authentic Hadith reflection video link from @depthsofislam.',
  },
  {
    id: 'slot-islamic-reminders',
    slotLabel: 'Slot 03 · Islamic Reminders',
    category: 'Islamic Reminders',
    title: '',
    youtubeUrl: '',
    description:
      'Ready for your Islamic reminder video link from @depthsofislam.',
  },
  {
    id: 'slot-youtube-shorts',
    slotLabel: 'Slot 04 · YouTube Shorts',
    category: 'YouTube Shorts',
    title: '',
    youtubeUrl: '',
    description:
      'Ready for your short-form vertical reflection link from @depthsofislam.',
  },
];

export const DEFAULT_CALLIGRAPHY_WORKS: CalligraphyWork[] = [
  {
    id: 'cal-thuluth-gold',
    title: 'Bismillah ar-Rahman ar-Rahim',
    arabicPhrase: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    translation: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
    style: 'Thuluth',
    medium: '24K Gold Leaf & Sumi Ink on Hand-Burnished Ahar Paper',
    year: '2025',
    dimensions: '50 × 70 cm',
    imageUrl: '/src/assets/images/calligraphy_thuluth_gold_1796102308846.jpg',
    description:
      'Classical monumental Thuluth composition balancing sweeping ascenders and rhythmic diacritical balance with subtle gold illumination.',
  },
  {
    id: 'cal-diwani-silver',
    title: 'Wa Huwa Ma‘akum Aynama Kuntum',
    arabicPhrase: 'وَهُوَ مَعَكُمْ أَيْنَ مَا كُنتُمْ',
    translation: 'And He is with you wherever you are. (Qur’an 57:4)',
    style: 'Diwani',
    medium: 'Metallic Silver Ink on Obsidian Art Board',
    year: '2025',
    dimensions: '45 × 60 cm',
    imageUrl: '/src/assets/images/calligraphy_diwani_silver_1796102309275.jpg',
    description:
      'Fluid, interlocking Diwani Jali strokes crafted with hand-cut bamboo qalam in luminous silver on deep obsidian textured ground.',
  },
  {
    id: 'cal-kufic-geometric',
    title: 'SubhanAllahi wa Bihamdihi',
    arabicPhrase: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    translation: 'Glory be to Allah and praise Him.',
    style: 'Kufic',
    medium: 'Architectural Square Kufic · Burnished Gold & Matte Obsidian',
    year: '2024',
    dimensions: '60 × 60 cm',
    imageUrl: '/src/assets/images/calligraphy_kufic_geometric_1796102309797.jpg',
    description:
      'Geometric Kufic tessellation built around an eight-fold Khatam proportion grid, bridging architectural precision with sacred dhikr.',
  },
  {
    id: 'cal-naskh-manuscript',
    title: 'Al-Hamdulillahi Rabbil-‘Alamin',
    arabicPhrase: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    translation: 'All praise is due to Allah, Lord of all the worlds. (Qur’an 1:2)',
    style: 'Naskh',
    medium: 'Hand-Cut Reed Qalam, Traditional Walnut Ink & Gold Rule',
    year: '2024',
    dimensions: '40 × 55 cm',
    imageUrl: '/src/assets/images/calligraphy_naskh_manuscript_1796102310961.jpg',
    description:
      'Crisp classical Naskh manuscript study honoring timeless Qur’anic legibility, measured vowel balance, and fine illuminated margins.',
  },
  {
    id: 'cal-sunbuli-emerald',
    title: 'Fabi-Ayyi Ala-i Rabbikuma Tukadhdhiban',
    arabicPhrase: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ',
    translation: 'So which of the favors of your Lord would you deny? (Qur’an 55:13)',
    style: 'Sunbuli',
    medium: 'Emerald Verdigris & Gold Pigment on Dyed Dark Parchment',
    year: '2025',
    dimensions: '50 × 65 cm',
    imageUrl: '/src/assets/images/calligraphy_sunbuli_emerald_1796102311212.jpg',
    description:
      'Flowing Sunbuli composition featuring organic ear-of-wheat terminals and emerald botanical scrollwork framing Surah Ar-Rahman.',
  },
  {
    id: 'cal-qalam-study',
    title: 'Nun wal-Qalami wa Ma Yasturun',
    arabicPhrase: 'ن ۚ وَالْقَلَمِ وَمَا يَسْطُرُونَ',
    translation: 'Nun. By the pen and what they inscribe. (Qur’an 68:1)',
    style: 'Thuluth',
    medium: 'Reed Qalam Study on Dark Mineral Slate',
    year: '2024',
    dimensions: '42 × 58 cm',
    imageUrl: '/src/assets/images/hfz_work_calligraphy_1795795539759.jpg',
    description:
      'Studio qalam proportion exercise exploring classical dot measurement, ink flow, and sacred geometry compass arcs.',
  },
];

export function normalizeCalligraphyWorks(raw: unknown): CalligraphyWork[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_CALLIGRAPHY_WORKS;
  return raw.slice(0, 24).map((item, idx) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const rawStyle = typeof obj.style === 'string' ? obj.style.trim() : 'Thuluth';
    const style: Exclude<CalligraphyStyle, 'All'> = VALID_CALLIGRAPHY_STYLES.includes(
      rawStyle as Exclude<CalligraphyStyle, 'All'>,
    )
      ? (rawStyle as Exclude<CalligraphyStyle, 'All'>)
      : 'Thuluth';
    const imageUrl =
      sanitizeMediaUrl(obj.imageUrl) || DEFAULT_CALLIGRAPHY_WORKS[0].imageUrl;
    return {
      id:
        typeof obj.id === 'string' && obj.id.trim()
          ? obj.id.trim().slice(0, 64)
          : `cal-${idx + 1}`,
      title:
        typeof obj.title === 'string' && obj.title.trim()
          ? obj.title.trim().slice(0, 120)
          : 'Calligraphy Study',
      arabicPhrase:
        typeof obj.arabicPhrase === 'string' ? obj.arabicPhrase.trim().slice(0, 240) : '',
      translation:
        typeof obj.translation === 'string' ? obj.translation.trim().slice(0, 320) : '',
      style,
      medium:
        typeof obj.medium === 'string' && obj.medium.trim()
          ? obj.medium.trim().slice(0, 140)
          : 'Reed Qalam & Ink',
      year:
        typeof obj.year === 'string' && obj.year.trim()
          ? obj.year.trim().slice(0, 16)
          : '2025',
      dimensions:
        typeof obj.dimensions === 'string' && obj.dimensions.trim()
          ? obj.dimensions.trim().slice(0, 48)
          : '45 × 60 cm',
      imageUrl,
      description:
        typeof obj.description === 'string' ? obj.description.trim().slice(0, 420) : '',
    };
  });
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const regex of patterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function getYouTubeThumbnail(url: string, customThumbnail?: string): string | null {
  if (customThumbnail && customThumbnail.trim()) {
    const safeThumb = safeExternalUrl(customThumbnail.trim());
    if (safeThumb) return safeThumb;
  }
  const id = extractYouTubeId(url);
  if (!id) return null;
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

export function safeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return null;
}

export function buildGmailComposeUrl(options: {
  to: string;
  subject?: string;
  body?: string;
}): string {
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: options.to,
  });
  if (options.subject) params.set('su', options.subject);
  if (options.body) params.set('body', options.body);
  return `https://mail.google.com/mail/?${params.toString()}`;
}

export interface AdminShortcutConfig {
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  key: string;
}

export const DEFAULT_ADMIN_SHORTCUT: AdminShortcutConfig = {
  ctrl: true,
  shift: true,
  alt: false,
  key: 'F',
};

export function normalizeAdminShortcut(raw: unknown): AdminShortcutConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_ADMIN_SHORTCUT;
  const obj = raw as Record<string, unknown>;
  const ctrl = typeof obj.ctrl === 'boolean' ? obj.ctrl : DEFAULT_ADMIN_SHORTCUT.ctrl;
  const shift = typeof obj.shift === 'boolean' ? obj.shift : DEFAULT_ADMIN_SHORTCUT.shift;
  const alt = typeof obj.alt === 'boolean' ? obj.alt : DEFAULT_ADMIN_SHORTCUT.alt;
  const rawKey = typeof obj.key === 'string' ? obj.key.trim().toUpperCase() : '';
  const validKey = /^[A-Z0-9]$/.test(rawKey) ? rawKey : DEFAULT_ADMIN_SHORTCUT.key;

  if (!ctrl && !alt) {
    return {
      ctrl: true,
      shift,
      alt: false,
      key: validKey,
    };
  }

  return {ctrl, shift, alt, key: validKey};
}

export function formatAdminShortcut(shortcut?: AdminShortcutConfig): string {
  const cfg = normalizeAdminShortcut(shortcut);
  const parts: string[] = [];
  if (cfg.ctrl) parts.push('Ctrl');
  if (cfg.shift) parts.push('Shift');
  if (cfg.alt) parts.push('Alt');
  parts.push(cfg.key);
  return parts.join(' + ');
}

export function matchesAdminShortcut(
  e: KeyboardEvent,
  shortcut?: AdminShortcutConfig,
): boolean {
  const cfg = normalizeAdminShortcut(shortcut);
  const hasCtrlOrMeta = e.ctrlKey || e.metaKey;
  if (hasCtrlOrMeta !== cfg.ctrl) return false;
  if (e.shiftKey !== cfg.shift) return false;
  if (e.altKey !== cfg.alt) return false;

  const targetUpper = cfg.key.toUpperCase();
  const keyMatch = e.key.toUpperCase() === targetUpper;
  const codeMatch =
    e.code === `Key${targetUpper}` || e.code === `Digit${targetUpper}`;
  return keyMatch || codeMatch;
}

export function splitParticleNameLines(name: string): string[] {
  const cleaned = name.trim().replace(/\s+/g, ' ');
  if (!cleaned) return ['HAFIZ MUHAMED', 'FARHAN'];
  const words = cleaned.split(' ');
  if (words.length <= 1) return [cleaned.toUpperCase()];
  if (words.length === 2) return [words[0].toUpperCase(), words[1].toUpperCase()];
  const splitIdx = Math.ceil(words.length / 2);
  return [
    words.slice(0, splitIdx).join(' ').toUpperCase(),
    words.slice(splitIdx).join(' ').toUpperCase(),
  ];
}

export function sanitizeMediaUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    (trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/api/uploads/') ||
      trimmed.startsWith('/src/assets/')) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }
  return safeExternalUrl(trimmed) || '';
}
