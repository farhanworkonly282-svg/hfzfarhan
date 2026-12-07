export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
  featured?: boolean;
}

export interface SiteTranslations {
  nav: {
    home: string;
    about: string;
    mission: string;
    videos: string;
    contact: string;
    social: string;
    getInTouch: string;
    openMenu: string;
    closeMenu: string;
  };
  hero: {
    welcome: string;
    greetingPrefix: string;
    name: string;
    subtitle: string;
    location: string;
    intro: string;
    exploreCta: string;
    watchCta: string;
    scrollDown: string;
    changeLanguage: string;
  };
  band: {
    labels: [string, string, string, string];
    hint: string;
    tickerPrimary: string[];
    tickerSecondary: string[];
  };
  about: {
    heading: string;
    paragraphs: [string, string, string];
    basedInLabel: string;
    basedInTitle: string;
    basedInSub: string;
    memorisedLabel: string;
    memorisedTitle: string;
    memorisedSub: string;
    learningLabel: string;
    learningTitle: string;
    learningSub: string;
    creativeWorldHeading: string;
    creativeWorldCards: Array<{
      index: string;
      title: string;
      subtitle: string;
    }>;
    whatIDoHeading: string;
    whatIDoSubtitle: string;
    disciplines: Array<{
      num: string;
      title: string;
      description: string;
      actionLabel: string;
      previewTag: string;
      previewSubtitle: string;
    }>;
  };
  mission: {
    kicker: string;
    heading: string;
    statement: string;
    footerLeft: string;
    orbitalHeading: string;
    orbitalResetHint: string;
    orbitalSelectHint: string;
    orbitalCenterLabel: string;
    orbitalDefaultSummary: string;
    nodes: Array<{
      id: string;
      label: string;
      description: string;
    }>;
  };
  videos: {
    heading: string;
    subtitle: string;
    channelCta: string;
    categories: {
      all: string;
      quran: string;
      hadith: string;
      reminders: string;
      shorts: string;
    };
    youtubeVideoTag: string;
    watchVideo: string;
    channelSeries: string;
    openOnYoutube: string;
    defaultSlots: Array<{
      id: string;
      slotLabel: string;
      description: string;
    }>;
  };
  contact: {
    heading: string;
    description: string;
    writeEmail: string;
    copyAddress: string;
    emailCopied: string;
    locationLabel: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    subjectLabel: string;
    subjectPlaceholder: string;
    messageLabel: string;
    messagePlaceholder: string;
    allFieldsRequired: string;
    sendButton: string;
    sendingButton: string;
    deliveredTitle: string;
    deliveredMessage: string;
    sendAnother: string;
    openPrefilledEmail: string;
    errName: string;
    errEmail: string;
    errSubject: string;
    errMessage: string;
  };
  social: {
    heading: string;
    subtitle: string;
    youtubeSubtitle: string;
    youtubeName: string;
    youtubeDesc: string;
    youtubeAction: string;
    instagramSubtitle: string;
    instagramName: string;
    instagramDesc: string;
    instagramAction: string;
  };
  footer: {
    tagline: string;
    navigationLabel: string;
    connectLabel: string;
    changeLanguage: string;
    adminPortal: string;
    returnToTop: string;
    rightsReserved: string;
  };
  gate: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    featuredTitle: string;
    allLanguagesTitle: string;
    showAllButton: string;
    hideAllButton: string;
    translatingStatus: string;
    errorStatus: string;
    noResults: string;
    continueInEnglish: string;
  };
}
