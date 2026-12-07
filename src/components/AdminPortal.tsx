import {useEffect, useMemo, useRef, useState} from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Inbox,
  KeyRound,
  Keyboard,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  Mail,
  MailOpen,
  Menu,
  Palette,
  PenTool,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  Upload,
  User,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {User as FirebaseUser} from 'firebase/auth';
import {
  DEFAULT_ADMIN_SHORTCUT,
  DEFAULT_CALLIGRAPHY_WORKS,
  DEFAULT_SITE_FEATURES,
  DEFAULT_SITE_LOCK,
  DEFAULT_VIDEO_SLOTS,
  SITE_INFO,
  SITE_THEMES,
  VALID_CALLIGRAPHY_STYLES,
  VALID_CUSTOM_LINK_ICONS,
  applyThemeToDocument,
  buildGmailComposeUrl,
  extractYouTubeId,
  formatAdminShortcut,
  getYouTubeThumbnail,
  normalizeAdminShortcut,
  normalizeCalligraphyWorks,
  normalizeCustomLinks,
  normalizeSiteFeatures,
  normalizeSiteLock,
  normalizeThemeId,
  safeExternalUrl,
  sanitizeMediaUrl,
  type AdminShortcutConfig,
  type CalligraphyStyle,
  type CalligraphyWork,
  type CustomLinkIcon,
  type CustomLinkItem,
  type SiteFeatureToggles,
  type SiteLockConfig,
  type SiteOverrides,
  type SiteThemeId,
  type VideoCategory,
  type VideoSlot,
} from '../data/siteContent';
import {
  ADMIN_OWNER_EMAIL,
  deleteInquiryFromFirestore,
  fetchInquiriesFromFirestore,
  isVerifiedOwnerUser,
  signInAdminWithGoogle,
  signOutAdminGoogle,
  subscribeAdminAuthState,
  updateInquiryReadInFirestore,
} from '../lib/firebase';
import {KhatamMedallion} from './IslamicPattern';
import {ResilientImage} from './ResilientImage';

export type {SiteOverrides};

interface InquiryRecord {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
  emailDelivered: boolean;
  read?: boolean;
}

type AdminUserRole = 'admin' | 'editor' | 'moderator' | 'viewer';
type AdminUserStatus = 'active' | 'suspended';

interface ManagedPermissions {
  manageContent: boolean;
  manageMedia: boolean;
  manageLinks: boolean;
  manageSettings: boolean;
  manageUsers: boolean;
  viewAnalytics: boolean;
  manageInquiries: boolean;
}

interface ManagedUserRecord {
  id: string;
  name: string;
  email: string;
  role: AdminUserRole;
  status: AdminUserStatus;
  permissions: ManagedPermissions;
  isPrimary?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface MediaFileRecord {
  filename: string;
  url: string;
  sizeBytes: number;
  createdAt: string;
  usedIn: string[];
}

interface ActivityLogEntry {
  id: string;
  type: 'auth' | 'content' | 'media' | 'users' | 'settings' | 'visitor';
  action: string;
  detail: string;
  createdAt: string;
}

interface AnalyticsSummary {
  totalViews: number;
  last7Days: Array<{date: string; views: number}>;
  eventCounts: Record<string, number>;
  topTargets: Array<{label: string; count: number}>;
  activityLog: ActivityLogEntry[];
}

const PERMISSION_LABELS: Array<{key: keyof ManagedPermissions; label: string}> = [
  {key: 'manageContent', label: 'Pages & Content'},
  {key: 'manageMedia', label: 'Media & Files'},
  {key: 'manageLinks', label: 'Links & Channels'},
  {key: 'manageSettings', label: 'Site Settings'},
  {key: 'manageUsers', label: 'Users & Access'},
  {key: 'viewAnalytics', label: 'Analytics'},
  {key: 'manageInquiries', label: 'Inquiries Inbox'},
];

function defaultPermissionsForRole(role: AdminUserRole): ManagedPermissions {
  if (role === 'admin') {
    return {
      manageContent: true,
      manageMedia: true,
      manageLinks: true,
      manageSettings: true,
      manageUsers: true,
      viewAnalytics: true,
      manageInquiries: true,
    };
  }
  if (role === 'editor') {
    return {
      manageContent: true,
      manageMedia: true,
      manageLinks: true,
      manageSettings: false,
      manageUsers: false,
      viewAnalytics: true,
      manageInquiries: false,
    };
  }
  if (role === 'moderator') {
    return {
      manageContent: false,
      manageMedia: false,
      manageLinks: false,
      manageSettings: false,
      manageUsers: false,
      viewAnalytics: true,
      manageInquiries: true,
    };
  }
  return {
    manageContent: false,
    manageMedia: false,
    manageLinks: false,
    manageSettings: false,
    manageUsers: false,
    viewAnalytics: true,
    manageInquiries: false,
  };
}

interface AdminPortalProps {
  currentSite: SiteOverrides;
  onSiteUpdated: (next: SiteOverrides) => void;
  onExitPortal: () => void;
}

type PortalTab =
  | 'overview'
  | 'users'
  | 'content'
  | 'media'
  | 'videos'
  | 'links'
  | 'appearance'
  | 'analytics'
  | 'inquiries'
  | 'settings';

const SLOT_CATEGORIES: Exclude<VideoCategory, 'All'>[] = [
  "Qur'anic Excerpts",
  'Hadith Excerpts',
  'Islamic Reminders',
  'YouTube Shorts',
];

const LINK_ICON_LABELS: Record<CustomLinkIcon, string> = {
  globe: 'Website / Globe',
  youtube: 'YouTube',
  instagram: 'Instagram',
  send: 'Telegram / Channel',
  message: 'WhatsApp / Community',
  book: 'Book / Articles',
  share: 'Social / Share',
  link: 'External Link',
};

const FEATURE_CONTROLS: Array<{
  key: keyof SiteFeatureToggles;
  label: string;
  description: string;
}> = [
  {
    key: 'startupIntro',
    label: 'Startup Animation Intro',
    description: 'Cinematic golden/metallic emblem & light sweep when visitors arrive.',
  },
  {
    key: 'languageGate',
    label: 'Language Selector Gate & Switcher',
    description: 'Allows visitors to choose from 14+ built-in and live-translated languages.',
  },
  {
    key: 'mouseEffects',
    label: 'Interactive Cursor & Glow Effects',
    description: 'Subtle ambient radial cursor highlight and surface sheen across cards.',
  },
  {
    key: 'showAbout',
    label: 'About Me Section',
    description: 'Displays your biography, academy education, and artwork photograph.',
  },
  {
    key: 'showMission',
    label: 'Mission Section',
    description: "Displays your Qur'an & Hadith mission statement and atmospheric backdrop.",
  },
  {
    key: 'showGallery',
    label: 'Arabic Calligraphy Gallery',
    description: 'Displays your curated Arabic calligraphy plates with script filters & lightbox.',
  },
  {
    key: 'showVideos',
    label: 'Videos & Excerpts Section',
    description: 'Displays your YouTube categories, playable modal cards, and channel links.',
  },
  {
    key: 'showContact',
    label: 'Contact Form Section',
    description: 'Displays your Get in Touch inquiry form and public email details.',
  },
  {
    key: 'showSocial',
    label: 'Social Media & Custom Links Section',
    description: 'Displays YouTube, Instagram, and all enabled custom link cards.',
  },
];

async function safeReadJson<T>(res: Response): Promise<{data: T | null; rawText: string}> {
  const rawText = await res.text().catch(() => '');
  if (!rawText) return {data: null, rawText: ''};
  try {
    return {data: JSON.parse(rawText) as T, rawText};
  } catch {
    return {data: null, rawText};
  }
}

function evaluatePasswordStrength(pwd: string): {
  score: number;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!pwd) {
    return {score: 0, label: 'Enter a password', barClass: 'bg-white/10', textClass: 'text-[#B5AFA2]'};
  }
  if (pwd.length < 8) {
    return {
      score: 1,
      label: 'Too short (minimum 8 characters)',
      barClass: 'bg-red-400',
      textClass: 'text-red-400',
    };
  }
  let points = 1;
  if (pwd.length >= 12) points += 1;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) points += 1;
  if (/\d/.test(pwd)) points += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) points += 1;

  if (points <= 2) {
    return {score: 2, label: 'Fair', barClass: 'bg-amber-400', textClass: 'text-amber-300'};
  }
  if (points === 3) {
    return {score: 3, label: 'Good', barClass: 'bg-[#D4AF37]', textClass: 'text-accent'};
  }
  return {score: 4, label: 'Strong', barClass: 'bg-emerald-400', textClass: 'text-emerald-300'};
}

function mapFirebaseAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
    return `Domain "${host}" is not yet authorized for Google Sign-In. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`;
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Google sign-in popup was closed before completing verification.';
  }
  if (raw.includes('auth/popup-blocked')) {
    return 'Browser blocked the sign-in popup. Allow popups for this site and try again.';
  }
  return raw || 'Google verification failed. Please try again.';
}

export function AdminPortal({
  currentSite,
  onSiteUpdated,
  onExitPortal,
}: AdminPortalProps) {
  // Session state uses server-issued HttpOnly cookie (credentials: 'include') + in-memory Bearer backup (never localStorage)
  const [sessionActive, setSessionActive] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [emailConfigured, setEmailConfigured] = useState(false);
  const [serverAuthReady, setServerAuthReady] = useState(false);
  const [dbSetupComplete, setDbSetupComplete] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');
  const [statusRetryCount, setStatusRetryCount] = useState(0);

  const [passcode, setPasscode] = useState('');
  const [showGatePass, setShowGatePass] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Content & Profile drafts
  const [draftVideos, setDraftVideos] = useState<VideoSlot[]>(currentSite.videoSlots);
  const [draftGalleryWorks, setDraftGalleryWorks] = useState<CalligraphyWork[]>(
    normalizeCalligraphyWorks(currentSite.calligraphyWorks),
  );
  const [draftPublicName, setDraftPublicName] = useState(currentSite.publicName);
  const [draftHeroSubtitle, setDraftHeroSubtitle] = useState(currentSite.heroSubtitle);
  const [draftLocationText, setDraftLocationText] = useState(currentSite.locationText);
  const [draftPublicEmail, setDraftPublicEmail] = useState(currentSite.publicEmail);
  const [draftHeroIntro, setDraftHeroIntro] = useState(currentSite.heroIntro);
  const [draftMission, setDraftMission] = useState(currentSite.missionStatement);
  const [draftAbout, setDraftAbout] = useState<string>(currentSite.aboutParagraphs.join('\n\n'));

  // Image drafts & upload refs
  const [draftProfilePortrait, setDraftProfilePortrait] = useState(currentSite.profilePortrait);
  const [draftAboutArtImage, setDraftAboutArtImage] = useState(currentSite.aboutArtImage);
  const [draftMissionQuranImage, setDraftMissionQuranImage] = useState(currentSite.missionQuranImage);
  const [uploadingField, setUploadingField] = useState<
    null | 'profilePortrait' | 'aboutArtImage' | 'missionQuranImage'
  >(null);
  const [imageFeedback, setImageFeedback] = useState('');
  const portraitInputRef = useRef<HTMLInputElement | null>(null);
  const aboutArtInputRef = useRef<HTMLInputElement | null>(null);
  const missionImgInputRef = useRef<HTMLInputElement | null>(null);

  // Links & Channels drafts
  const [draftYoutubeUrl, setDraftYoutubeUrl] = useState(currentSite.youtubeUrl);
  const [draftYoutubeHandle, setDraftYoutubeHandle] = useState(currentSite.youtubeHandle);
  const [draftInstagramUrl, setDraftInstagramUrl] = useState(currentSite.instagramUrl);
  const [draftInstagramHandle, setDraftInstagramHandle] = useState(currentSite.instagramHandle);
  const [draftCustomLinks, setDraftCustomLinks] = useState<CustomLinkItem[]>(
    normalizeCustomLinks(currentSite.customLinks),
  );

  // Theme, Lock & Feature Toggles drafts
  const [draftThemeId, setDraftThemeId] = useState<SiteThemeId>(
    normalizeThemeId(currentSite.themeId),
  );
  const [draftSiteLock, setDraftSiteLock] = useState<SiteLockConfig>(
    normalizeSiteLock(currentSite.siteLock),
  );
  const [draftVisitorPasscode, setDraftVisitorPasscode] = useState('');
  const [clearVisitorPasscode, setClearVisitorPasscode] = useState(false);
  const [draftFeatures, setDraftFeatures] = useState<SiteFeatureToggles>(
    normalizeSiteFeatures(currentSite.features),
  );

  // Quick Access shortcut draft
  const [draftShortcut, setDraftShortcut] = useState<AdminShortcutConfig>(
    normalizeAdminShortcut(currentSite.adminShortcut),
  );
  const [recordingShortcut, setRecordingShortcut] = useState(false);
  const [shortcutFeedback, setShortcutFeedback] = useState('');

  const [saveFeedback, setSaveFeedback] = useState('');
  const [saveIsError, setSaveIsError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gmailSaving, setGmailSaving] = useState(false);
  const [gmailFeedback, setGmailFeedback] = useState('');
  const [gmailIsError, setGmailIsError] = useState(false);

  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquirySearch, setInquirySearch] = useState('');

  // Change admin password state (Settings)
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [showCurPass, setShowCurPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmNewPass, setShowConfirmNewPass] = useState(false);
  const [passChangeSubmitting, setPassChangeSubmitting] = useState(false);
  const [passChangeMsg, setPassChangeMsg] = useState('');
  const [passChangeIsError, setPassChangeIsError] = useState(false);

  // Users & Permissions management state
  const [managedUsers, setManagedUsers] = useState<ManagedUserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | AdminUserRole>('all');
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRole, setNewUserRole] = useState<AdminUserRole>('editor');
  const [newUserPerms, setNewUserPerms] = useState<ManagedPermissions>(() =>
    defaultPermissionsForRole('editor'),
  );
  const [userFeedback, setUserFeedback] = useState('');
  const [userIsError, setUserIsError] = useState(false);
  const [userSaving, setUserSaving] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);

  // Media Library management state
  const [mediaFiles, setMediaFiles] = useState<MediaFileRecord[]>([]);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaLibFeedback, setMediaLibFeedback] = useState('');
  const [copiedMediaUrl, setCopiedMediaUrl] = useState('');
  const libraryUploadRef = useRef<HTMLInputElement | null>(null);

  // Analytics & Activity state
  const [analyticsData, setAnalyticsData] = useState<AnalyticsSummary | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [activityFilter, setActivityFilter] = useState<string>('all');

  // Website Data import/export state
  const [dataImportText, setDataImportText] = useState('');
  const [dataFeedback, setDataFeedback] = useState('');
  const [dataIsError, setDataIsError] = useState(false);
  const [cloudVerifyFeedback, setCloudVerifyFeedback] = useState('');
  const [workspaceError, setWorkspaceError] = useState('');

  useEffect(() => {
    setDraftVideos(currentSite.videoSlots);
    setDraftGalleryWorks(normalizeCalligraphyWorks(currentSite.calligraphyWorks));
    setDraftPublicName(currentSite.publicName);
    setDraftHeroSubtitle(currentSite.heroSubtitle);
    setDraftLocationText(currentSite.locationText);
    setDraftPublicEmail(currentSite.publicEmail);
    setDraftHeroIntro(currentSite.heroIntro);
    setDraftMission(currentSite.missionStatement);
    setDraftAbout(currentSite.aboutParagraphs.join('\n\n'));
    setDraftProfilePortrait(currentSite.profilePortrait);
    setDraftAboutArtImage(currentSite.aboutArtImage);
    setDraftMissionQuranImage(currentSite.missionQuranImage);
    setDraftYoutubeUrl(currentSite.youtubeUrl);
    setDraftYoutubeHandle(currentSite.youtubeHandle);
    setDraftInstagramUrl(currentSite.instagramUrl);
    setDraftInstagramHandle(currentSite.instagramHandle);
    setDraftCustomLinks(normalizeCustomLinks(currentSite.customLinks));
    setDraftThemeId(normalizeThemeId(currentSite.themeId));
    setDraftSiteLock(normalizeSiteLock(currentSite.siteLock));
    setDraftFeatures(normalizeSiteFeatures(currentSite.features));
    setDraftShortcut(normalizeAdminShortcut(currentSite.adminShortcut));
  }, [currentSite]);

  useEffect(() => {
    const unsubscribe = subscribeAdminAuthState((user) => {
      setFirebaseUser(user);
      setFirebaseAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const getOwnerIdToken = async (forceRefresh = false): Promise<string> => {
    if (!firebaseUser || !isVerifiedOwnerUser(firebaseUser)) return '';
    return firebaseUser.getIdToken(forceRefresh).catch(() => '');
  };

  const adminFetch = async (
    url: string,
    init: {
      method?: string;
      body?: unknown;
      includeJson?: boolean;
      forceRefreshIdToken?: boolean;
    } = {},
  ): Promise<Response> => {
    const buildHeaders = async (forceRefresh: boolean): Promise<Record<string, string>> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (init.includeJson) headers['Content-Type'] = 'application/json';
      if (token) headers.Authorization = `Bearer ${token}`;
      const idToken = await getOwnerIdToken(forceRefresh);
      if (idToken) headers['X-Firebase-Token'] = idToken;
      return headers;
    };

    let res = await fetch(url, {
      method: init.method || 'GET',
      credentials: 'include',
      headers: await buildHeaders(Boolean(init.forceRefreshIdToken)),
      ...(init.body !== undefined ? {body: JSON.stringify(init.body)} : {}),
    });

    if (
      res.status === 401 &&
      !init.forceRefreshIdToken &&
      firebaseUser &&
      isVerifiedOwnerUser(firebaseUser)
    ) {
      const errData = (await res
        .clone()
        .json()
        .catch(() => ({}))) as {error?: string};
      if (errData?.error?.toLowerCase().includes('google verification')) {
        res = await fetch(url, {
          method: init.method || 'GET',
          credentials: 'include',
          headers: await buildHeaders(true),
          ...(init.body !== undefined ? {body: JSON.stringify(init.body)} : {}),
        });
      }
    }

    return res;
  };

  useEffect(() => {
    if (!firebaseAuthReady) return;
    let cancelled = false;
    const controller = new AbortController();
    setStatusLoading(true);
    setStatusError('');

    const fetchStatusOnce = async () => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (firebaseUser && isVerifiedOwnerUser(firebaseUser)) {
        const idToken = await firebaseUser.getIdToken().catch(() => '');
        if (idToken) headers['X-Firebase-Token'] = idToken;
      }

      const timeoutId = window.setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch('/api/admin/status', {
          credentials: 'include',
          headers,
          cache: 'no-store',
          signal: controller.signal,
        });
        const {data} = await safeReadJson<{
          authenticated?: boolean;
          emailConfigured?: boolean;
          serverAuthReady?: boolean;
          dbSetupComplete?: boolean;
          error?: string;
        }>(res);
        return {res, data};
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    (async () => {
      try {
        let result = await fetchStatusOnce();
        if (!result.res.ok && result.res.status >= 500 && !cancelled) {
          await new Promise((r) => window.setTimeout(r, 450));
          result = await fetchStatusOnce();
        }
        const {res, data} = result;
        if (!res.ok || !data) {
          throw new Error(data?.error || `Server returned HTTP ${res.status}`);
        }
        if (cancelled) return;
        setAuthError('');
        setStatusError('');
        setEmailConfigured(Boolean(data.emailConfigured));
        setServerAuthReady(Boolean(data.serverAuthReady));
        setDbSetupComplete(Boolean(data.dbSetupComplete));
        setSessionActive(Boolean(data.authenticated));
        if (!data.authenticated && token) {
          setToken(null);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          const msg =
            err instanceof DOMException && err.name === 'AbortError'
              ? 'Admin server request timed out. Please retry.'
              : err instanceof Error && err.message
                ? err.message
                : 'Unable to reach server admin status.';
          setStatusError(msg);
        }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [statusRetryCount, firebaseUser, firebaseAuthReady]);

  const refreshAdminWorkspace = async () => {
    if (!sessionActive) return;
    setWorkspaceError('');
    setInquiriesLoading(true);
    setUsersLoading(true);
    setMediaLoading(true);
    setAnalyticsLoading(true);

    let unauthorizedDetected = false;
    const failedEndpoints: string[] = [];

    const readProtected = async <T,>(
      url: string,
      label: string,
    ): Promise<T | null> => {
      try {
        const res = await adminFetch(url);
        if (res.status === 401) {
          unauthorizedDetected = true;
          return null;
        }
        const {data} = await safeReadJson<T & {error?: string}>(res);
        if (!res.ok || !data) {
          failedEndpoints.push(`${label} (HTTP ${res.status})`);
          return null;
        }
        return data;
      } catch {
        failedEndpoints.push(label);
        return null;
      }
    };

    try {
      const [inqApiRes, inqFsRes, usersRes, mediaRes, analyticsRes] = await Promise.allSettled([
        readProtected<{inquiries?: InquiryRecord[]}>('/api/admin/inquiries', 'Inquiries').then(
          (d) => (Array.isArray(d?.inquiries) ? d.inquiries : []),
        ),
        firebaseUser && isVerifiedOwnerUser(firebaseUser)
          ? fetchInquiriesFromFirestore()
          : Promise.resolve([] as InquiryRecord[]),
        readProtected<{users?: ManagedUserRecord[]}>('/api/admin/users', 'Users').then((d) =>
          d ? (Array.isArray(d.users) ? d.users : []) : null,
        ),
        readProtected<{files?: MediaFileRecord[]}>('/api/admin/media', 'Media').then((d) =>
          d ? (Array.isArray(d.files) ? d.files : []) : null,
        ),
        readProtected<AnalyticsSummary>('/api/admin/analytics', 'Analytics'),
      ]);

      if (unauthorizedDetected) {
        setToken(null);
        setSessionActive(false);
        setAuthError('Your admin session expired. Please sign in again.');
        return;
      }

      const mergedMap = new Map<string, InquiryRecord>();
      if (inqApiRes.status === 'fulfilled') {
        for (const item of inqApiRes.value) mergedMap.set(item.id, item);
      }
      if (inqFsRes.status === 'fulfilled') {
        for (const item of inqFsRes.value) mergedMap.set(item.id, item);
      }
      setInquiries(
        Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      );
      if (usersRes.status === 'fulfilled' && usersRes.value) {
        setManagedUsers(usersRes.value);
      }
      if (mediaRes.status === 'fulfilled' && mediaRes.value) {
        setMediaFiles(mediaRes.value);
      }
      if (analyticsRes.status === 'fulfilled' && analyticsRes.value) {
        setAnalyticsData(analyticsRes.value);
      }
      if (failedEndpoints.length > 0) {
        setWorkspaceError(
          `Some admin data could not be loaded: ${failedEndpoints.join(', ')}.`,
        );
      }
    } finally {
      setInquiriesLoading(false);
      setUsersLoading(false);
      setMediaLoading(false);
      setAnalyticsLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionActive) return;
    void refreshAdminWorkspace();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionActive, firebaseUser]);

  const configuredVideoCount = useMemo(
    () =>
      draftVideos.filter((v) => Boolean(extractYouTubeId(v.youtubeUrl) && v.title.trim())).length,
    [draftVideos],
  );

  const enabledCustomLinkCount = useMemo(
    () => draftCustomLinks.filter((l) => l.enabled && Boolean(safeExternalUrl(l.url))).length,
    [draftCustomLinks],
  );

  const unreadCount = useMemo(
    () => inquiries.filter((item) => !item.read).length,
    [inquiries],
  );

  const filteredInquiries = useMemo(() => {
    const q = inquirySearch.trim().toLowerCase();
    if (!q) return inquiries;
    return inquiries.filter(
      (item) =>
        item.fullName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q),
    );
  }, [inquiries, inquirySearch]);

  const handleExit = () => {
    applyThemeToDocument(currentSite.themeId);
    onExitPortal();
  };

  const handleGoogleVerify = async () => {
    setGoogleBusy(true);
    setCloudVerifyFeedback('');
    try {
      await signInAdminWithGoogle();
      setCloudVerifyFeedback('Google owner account linked for Cloud Firestore sync.');
      setStatusRetryCount((c) => c + 1);
    } catch (err) {
      setCloudVerifyFeedback(mapFirebaseAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode) {
      setAuthError('Please enter the admin password.');
      return;
    }
    setAuthSubmitting(true);
    setAuthError('');
    try {
      let idToken = '';
      if (!serverAuthReady && dbSetupComplete && (!firebaseUser || !isVerifiedOwnerUser(firebaseUser))) {
        try {
          const ownerAuth = await signInAdminWithGoogle();
          idToken = ownerAuth.idToken;
        } catch (googleErr) {
          setAuthError(mapFirebaseAuthError(googleErr));
          return;
        }
      } else {
        idToken = await getOwnerIdToken();
      }

      const sendLogin = async (tokenToUse: string) =>
        fetch('/api/admin/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({passcode, ...(tokenToUse ? {idToken: tokenToUse} : {})}),
        });

      let res = await sendLogin(idToken);
      let {data} = await safeReadJson<{
        token?: string;
        authenticated?: boolean;
        ownerVerifyRequired?: boolean;
        error?: string;
      }>(res);

      if (!res.ok && data?.ownerVerifyRequired && !idToken) {
        try {
          const ownerAuth = await signInAdminWithGoogle();
          idToken = ownerAuth.idToken;
          res = await sendLogin(idToken);
          ({data} = await safeReadJson<{
            token?: string;
            authenticated?: boolean;
            ownerVerifyRequired?: boolean;
            error?: string;
          }>(res));
        } catch (googleErr) {
          setAuthError(mapFirebaseAuthError(googleErr));
          return;
        }
      }

      if (!res.ok || (!data?.token && !data?.authenticated)) {
        setAuthError(
          data?.error ||
            (res.ok
              ? 'Server returned an unexpected response.'
              : `Invalid admin password or login failed (HTTP ${res.status}).`),
        );
        return;
      }
      setToken(data.token || null);
      setSessionActive(true);
      setPasscode('');
      setActiveTab('overview');
    } catch {
      setAuthError('Could not reach the admin server. Please check your connection and retry.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await adminFetch('/api/admin/logout', {method: 'POST'}).catch(() => undefined);
    setToken(null);
    setSessionActive(false);
    setMobileNavOpen(false);
  };

  const handleFullSignOut = async () => {
    await handleLogout();
    await signOutAdminGoogle().catch(() => {});
  };

  const showFeedback = (message: string, isError = false) => {
    setSaveFeedback(message);
    setSaveIsError(isError);
    if (!isError) {
      window.setTimeout(() => setSaveFeedback(''), 3000);
    }
  };

  const handleSaveSite = async () => {
    if (!sessionActive) return;
    setSaveFeedback('');
    setSaveIsError(false);

    const paragraphs = draftAbout
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    const cleanedEmail = draftPublicEmail.trim() || SITE_INFO.email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanedEmail)) {
      showFeedback('Please enter a valid public contact email address.', true);
      return;
    }

    const safeYtUrl = safeExternalUrl(draftYoutubeUrl);
    if (!safeYtUrl) {
      showFeedback('Please enter a valid YouTube channel URL starting with https://', true);
      return;
    }

    const safeIgUrl = safeExternalUrl(draftInstagramUrl);
    if (!safeIgUrl) {
      showFeedback('Please enter a valid Instagram URL starting with https://', true);
      return;
    }

    const validatedLinks: CustomLinkItem[] = [];
    for (let i = 0; i < draftCustomLinks.length; i++) {
      const link = draftCustomLinks[i];
      const safeUrl = safeExternalUrl(link.url);
      if (!safeUrl) {
        showFeedback(
          `Custom link #${i + 1} (${link.title || 'Untitled'}) needs a valid https:// or http:// URL.`,
          true,
        );
        return;
      }
      validatedLinks.push({
        ...link,
        title: link.title.trim() || 'Custom Link',
        subtitle: link.subtitle.trim() || 'Official Link',
        handle: link.handle.trim(),
        url: safeUrl,
        description: link.description.trim(),
        actionLabel: link.actionLabel.trim() || 'Visit Link',
      });
    }

    if (
      draftVisitorPasscode &&
      (draftVisitorPasscode.length < 4 || draftVisitorPasscode.length > 128)
    ) {
      showFeedback('Visitor unlock passcode must be between 4 and 128 characters.', true);
      return;
    }

    setSaving(true);
    try {
      const normalizedShortcut = normalizeAdminShortcut(draftShortcut);
      const cleanedName = draftPublicName.trim().replace(/\s+/g, ' ') || SITE_INFO.publicName;
      const cleanedSubtitle = draftHeroSubtitle.trim() || SITE_INFO.heroSubtitle;
      const cleanedLocation = draftLocationText.trim() || SITE_INFO.location;
      const cleanedYtHandle = draftYoutubeHandle.trim() || SITE_INFO.youtubeHandle;
      const cleanedIgHandle = draftInstagramHandle.trim() || SITE_INFO.instagramHandle;

      const safePortrait =
        sanitizeMediaUrl(draftProfilePortrait) || SITE_INFO.images.profilePortrait;
      const safeAboutArt = sanitizeMediaUrl(draftAboutArtImage) || SITE_INFO.images.aboutArt;
      const safeMissionImg =
        sanitizeMediaUrl(draftMissionQuranImage) || SITE_INFO.images.missionQuran;

      const lockPayload = {
        enabled: Boolean(draftSiteLock.enabled),
        title: draftSiteLock.title.trim() || DEFAULT_SITE_LOCK.title,
        message: draftSiteLock.message.trim() || DEFAULT_SITE_LOCK.message,
      };

      const res = await adminFetch('/api/admin/site-data', {
        method: 'PUT',
        includeJson: true,
        body: {
          videoSlots: draftVideos,
          calligraphyWorks: draftGalleryWorks,
          heroIntro: draftHeroIntro,
          heroSubtitle: cleanedSubtitle,
          locationText: cleanedLocation,
          publicEmail: cleanedEmail,
          missionStatement: draftMission,
          aboutParagraphs: paragraphs.length > 0 ? paragraphs : SITE_INFO.aboutParagraphs,
          publicName: cleanedName,
          profilePortrait: safePortrait,
          aboutArtImage: safeAboutArt,
          missionQuranImage: safeMissionImg,
          youtubeUrl: safeYtUrl,
          youtubeHandle: cleanedYtHandle,
          instagramUrl: safeIgUrl,
          instagramHandle: cleanedIgHandle,
          customLinks: validatedLinks,
          themeId: draftThemeId,
          siteLock: lockPayload,
          ...(draftVisitorPasscode ? {siteLockPasscode: draftVisitorPasscode} : {}),
          ...(clearVisitorPasscode ? {clearSiteLockPasscode: true} : {}),
          features: draftFeatures,
          adminShortcut: normalizedShortcut,
        },
      });

      const {data: parsedResponse} = await safeReadJson<
        Partial<SiteOverrides> & {error?: string}
      >(res);
      const responseData = parsedResponse || {};
      if (res.status === 401) {
        setToken(null);
        setSessionActive(false);
        return;
      }
      if (!res.ok) {
        showFeedback(
          responseData.error || `Could not save changes (HTTP ${res.status}).`,
          true,
        );
        return;
      }

      const nextLock = normalizeSiteLock(
        responseData.siteLock || {
          ...lockPayload,
          hasPasscode: draftVisitorPasscode
            ? true
            : clearVisitorPasscode
              ? false
              : draftSiteLock.hasPasscode,
        },
      );

      const nextSite: SiteOverrides = {
        videoSlots: draftVideos,
        calligraphyWorks: draftGalleryWorks,
        heroIntro: draftHeroIntro,
        heroSubtitle: cleanedSubtitle,
        locationText: cleanedLocation,
        publicEmail: cleanedEmail,
        missionStatement: draftMission,
        aboutParagraphs: paragraphs.length > 0 ? paragraphs : SITE_INFO.aboutParagraphs,
        publicName: cleanedName,
        profilePortrait: safePortrait,
        aboutArtImage: safeAboutArt,
        missionQuranImage: safeMissionImg,
        youtubeUrl: safeYtUrl,
        youtubeHandle: cleanedYtHandle,
        instagramUrl: safeIgUrl,
        instagramHandle: cleanedIgHandle,
        customLinks: validatedLinks,
        themeId: draftThemeId,
        siteLock: nextLock,
        features: draftFeatures,
        adminShortcut: normalizedShortcut,
      };

      setDraftPublicName(cleanedName);
      setDraftHeroSubtitle(cleanedSubtitle);
      setDraftLocationText(cleanedLocation);
      setDraftPublicEmail(cleanedEmail);
      setDraftProfilePortrait(safePortrait);
      setDraftAboutArtImage(safeAboutArt);
      setDraftMissionQuranImage(safeMissionImg);
      setDraftCustomLinks(validatedLinks);
      setDraftSiteLock(nextLock);
      setDraftVisitorPasscode('');
      setClearVisitorPasscode(false);
      applyThemeToDocument(draftThemeId);
      onSiteUpdated(nextSite);
      showFeedback('Changes published to live website.');
    } catch {
      showFeedback('Network error saving changes.', true);
    } finally {
      setSaving(false);
    }
  };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'profilePortrait' | 'aboutArtImage' | 'missionQuranImage',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !sessionActive) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setImageFeedback('Please choose a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setImageFeedback('Image must be smaller than 4 MB.');
      return;
    }

    setUploadingField(field);
    setImageFeedback('Uploading image...');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const uploadRes = await adminFetch('/api/admin/upload-portrait', {
          method: 'POST',
          includeJson: true,
          body: {dataUrl},
        });
        const {data: uploadData} = await safeReadJson<{url?: string; error?: string}>(uploadRes);
        if (!uploadRes.ok || !uploadData?.url) {
          setImageFeedback(uploadData?.error || `Upload failed (HTTP ${uploadRes.status}).`);
          return;
        }

        if (field === 'profilePortrait') setDraftProfilePortrait(uploadData.url);
        if (field === 'aboutArtImage') setDraftAboutArtImage(uploadData.url);
        if (field === 'missionQuranImage') setDraftMissionQuranImage(uploadData.url);

        const saveRes = await adminFetch('/api/admin/site-data', {
          method: 'PUT',
          includeJson: true,
          body: {[field]: uploadData.url},
        });
        if (saveRes.ok) {
          onSiteUpdated({
            ...currentSite,
            [field]: uploadData.url,
          });
          setImageFeedback('Image uploaded and published live.');
          window.setTimeout(() => setImageFeedback(''), 3000);
        } else {
          setImageFeedback('Image uploaded — click Publish Changes to apply.');
        }
      } catch {
        setImageFeedback('Network error uploading image.');
      } finally {
        setUploadingField(null);
      }
    };
    reader.onerror = () => {
      setUploadingField(null);
      setImageFeedback('Could not read selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSelectTheme = (nextTheme: SiteThemeId) => {
    setDraftThemeId(nextTheme);
    applyThemeToDocument(nextTheme, false);
  };

  const handleSaveContactGmail = async () => {
    if (!sessionActive) return;
    const cleanedEmail = draftPublicEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanedEmail) || cleanedEmail.length > 254) {
      setGmailIsError(true);
      setGmailFeedback('Please enter a valid Contact Gmail address.');
      return;
    }

    setGmailSaving(true);
    setGmailFeedback('');
    setGmailIsError(false);
    try {
      const res = await adminFetch('/api/admin/site-data', {
        method: 'PUT',
        includeJson: true,
        body: {publicEmail: cleanedEmail},
      });
      const {data} = await safeReadJson<{error?: string}>(res);
      if (res.status === 401) {
        setToken(null);
        setSessionActive(false);
        return;
      }
      if (!res.ok) {
        setGmailIsError(true);
        setGmailFeedback(data?.error || 'Could not update Contact Gmail. Please try again.');
        return;
      }

      setDraftPublicEmail(cleanedEmail);
      onSiteUpdated({
        ...currentSite,
        publicEmail: cleanedEmail,
      });
      setGmailIsError(false);
      setGmailFeedback(`Contact Gmail updated to ${cleanedEmail}.`);
      window.setTimeout(() => setGmailFeedback(''), 3500);
    } catch {
      setGmailIsError(true);
      setGmailFeedback('Network error updating Contact Gmail.');
    } finally {
      setGmailSaving(false);
    }
  };

  const handleSaveShortcut = async (nextShortcut: AdminShortcutConfig) => {
    if (!sessionActive) return;
    const normalized = normalizeAdminShortcut(nextShortcut);
    setSaving(true);
    setShortcutFeedback('');
    try {
      const res = await adminFetch('/api/admin/site-data', {
        method: 'PUT',
        includeJson: true,
        body: {adminShortcut: normalized},
      });
      const {data} = await safeReadJson<{error?: string}>(res);
      if (!res.ok) {
        setShortcutFeedback(data?.error || `Could not update shortcut (HTTP ${res.status}).`);
        return;
      }
      setDraftShortcut(normalized);
      onSiteUpdated({
        ...currentSite,
        adminShortcut: normalized,
      });
      setShortcutFeedback(`Quick access updated to ${formatAdminShortcut(normalized)}.`);
      window.setTimeout(() => setShortcutFeedback(''), 3000);
    } catch {
      setShortcutFeedback('Network error saving quick access shortcut.');
    } finally {
      setSaving(false);
    }
  };

  const handleShortcutRecorderKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setRecordingShortcut(false);
      e.currentTarget.blur();
      return;
    }
    const rawKey = e.key.toUpperCase();
    const isAlphaNum = /^[A-Z0-9]$/.test(rawKey);
    if (!isAlphaNum) return;

    const hasCtrlOrMeta = e.ctrlKey || e.metaKey;
    if (!hasCtrlOrMeta && !e.altKey) {
      setShortcutFeedback('Hold Ctrl (or Cmd) or Alt together with your chosen letter/number.');
      return;
    }

    const captured: AdminShortcutConfig = {
      ctrl: hasCtrlOrMeta,
      shift: e.shiftKey,
      alt: e.altKey,
      key: rawKey,
    };
    setDraftShortcut(captured);
    setRecordingShortcut(false);
    setShortcutFeedback(
      `Captured ${formatAdminShortcut(captured)} — click Save Quick Access to apply.`,
    );
  };

  const handleResetDefaults = async () => {
    if (!sessionActive) return;
    setSaving(true);
    try {
      await adminFetch('/api/admin/site-data', {method: 'DELETE'});
      const defaults: SiteOverrides = {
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
        themeId: 'gold-obsidian',
        siteLock: DEFAULT_SITE_LOCK,
        features: DEFAULT_SITE_FEATURES,
        adminShortcut: DEFAULT_ADMIN_SHORTCUT,
      };
      setDraftVideos(defaults.videoSlots);
      setDraftGalleryWorks(defaults.calligraphyWorks);
      setDraftPublicName(defaults.publicName);
      setDraftHeroSubtitle(defaults.heroSubtitle);
      setDraftLocationText(defaults.locationText);
      setDraftPublicEmail(defaults.publicEmail);
      setDraftHeroIntro(defaults.heroIntro);
      setDraftMission(defaults.missionStatement);
      setDraftAbout(defaults.aboutParagraphs.join('\n\n'));
      setDraftProfilePortrait(defaults.profilePortrait);
      setDraftAboutArtImage(defaults.aboutArtImage);
      setDraftMissionQuranImage(defaults.missionQuranImage);
      setDraftYoutubeUrl(defaults.youtubeUrl);
      setDraftYoutubeHandle(defaults.youtubeHandle);
      setDraftInstagramUrl(defaults.instagramUrl);
      setDraftInstagramHandle(defaults.instagramHandle);
      setDraftCustomLinks([]);
      setDraftThemeId('gold-obsidian');
      setDraftSiteLock(DEFAULT_SITE_LOCK);
      setDraftVisitorPasscode('');
      setClearVisitorPasscode(false);
      setDraftFeatures(DEFAULT_SITE_FEATURES);
      setDraftShortcut(DEFAULT_ADMIN_SHORTCUT);
      setGmailFeedback('');
      setGmailIsError(false);
      applyThemeToDocument('gold-obsidian');
      onSiteUpdated(defaults);
      showFeedback('Restored all website settings and content to defaults.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleRead = async (item: InquiryRecord) => {
    if (!sessionActive) return;
    const nextRead = !item.read;
    setInquiries((prev) =>
      prev.map((entry) => (entry.id === item.id ? {...entry, read: nextRead} : entry)),
    );
    if (firebaseUser && isVerifiedOwnerUser(firebaseUser)) {
      await updateInquiryReadInFirestore(item.id, nextRead).catch(() => {});
    }
    await adminFetch(`/api/admin/inquiries/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      includeJson: true,
      body: {read: nextRead},
    }).catch(() => undefined);
  };

  const handleDeleteInquiry = async (id: string) => {
    if (!sessionActive) return;
    setInquiries((prev) => prev.filter((entry) => entry.id !== id));
    if (firebaseUser && isVerifiedOwnerUser(firebaseUser)) {
      await deleteInquiryFromFirestore(id).catch(() => {});
    }
    await adminFetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }).catch(() => undefined);
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionActive) return;
    setPassChangeMsg('');
    setPassChangeIsError(false);

    if (!currentPassInput) {
      setPassChangeIsError(true);
      setPassChangeMsg('Please enter your current passcode.');
      return;
    }
    if (newPassInput.length < 8) {
      setPassChangeIsError(true);
      setPassChangeMsg('New passcode must be at least 8 characters long.');
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      setPassChangeIsError(true);
      setPassChangeMsg('New passcode and Confirm New Passcode do not match.');
      return;
    }
    if (newPassInput === currentPassInput) {
      setPassChangeIsError(true);
      setPassChangeMsg('New passcode must be different from your current passcode.');
      return;
    }

    setPassChangeSubmitting(true);
    try {
      const idToken = await getOwnerIdToken(true);
      const res = await adminFetch('/api/admin/change-passcode', {
        method: 'POST',
        includeJson: true,
        forceRefreshIdToken: Boolean(idToken),
        body: {
          currentPasscode: currentPassInput,
          newPasscode: newPassInput,
          confirmNewPasscode: confirmNewPassInput,
          ...(idToken ? {idToken} : {}),
        },
      });
      const {data} = await safeReadJson<{
        ok?: boolean;
        token?: string;
        rotated?: boolean;
        requireRelogin?: boolean;
        message?: string;
        error?: string;
      }>(res);
      if (!res.ok) {
        setPassChangeIsError(true);
        setPassChangeMsg(data?.error || 'Could not update password. Please verify your entries.');
        if (res.status === 401 && data?.error?.toLowerCase().includes('session invalidated')) {
          setToken(null);
          setSessionActive(false);
        }
        return;
      }

      if (data?.token) {
        setToken(data.token);
      }
      setSessionActive(true);
      setCurrentPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      setPassChangeIsError(false);
      setPassChangeMsg(
        data?.message ||
          'Admin password updated securely. Your current session remains active.',
      );
      void refreshAdminWorkspace();
    } catch {
      setPassChangeIsError(true);
      setPassChangeMsg('Network error updating password. Please try again.');
    } finally {
      setPassChangeSubmitting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionActive) return;
    setUserFeedback('');
    setUserIsError(false);
    if (newUserName.trim().length < 2) {
      setUserIsError(true);
      setUserFeedback('Enter a name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newUserEmail.trim())) {
      setUserIsError(true);
      setUserFeedback('Enter a valid email address.');
      return;
    }
    setUserSaving(true);
    try {
      const res = await adminFetch('/api/admin/users', {
        method: 'POST',
        includeJson: true,
        body: {
          name: newUserName.trim(),
          email: newUserEmail.trim(),
          role: newUserRole,
          status: 'active',
          permissions: newUserPerms,
        },
      });
      const {data} = await safeReadJson<{users?: ManagedUserRecord[]; error?: string}>(res);
      if (!res.ok || !data?.users) {
        setUserIsError(true);
        setUserFeedback(data?.error || 'Could not add user.');
        return;
      }
      setManagedUsers(data.users);
      setNewUserName('');
      setNewUserEmail('');
      setNewUserRole('editor');
      setNewUserPerms(defaultPermissionsForRole('editor'));
      setUserFeedback('User added with configured role and permissions.');
      void refreshAdminWorkspace();
    } catch {
      setUserIsError(true);
      setUserFeedback('Network error creating user.');
    } finally {
      setUserSaving(false);
    }
  };

  const handleUpdateUser = async (
    id: string,
    patch: {
      role?: AdminUserRole;
      status?: AdminUserStatus;
      permissions?: ManagedPermissions;
      applyRoleDefaults?: boolean;
    },
  ) => {
    if (!sessionActive) return;
    setUserFeedback('');
    setUserIsError(false);
    try {
      const res = await adminFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        includeJson: true,
        body: patch,
      });
      const {data} = await safeReadJson<{users?: ManagedUserRecord[]; error?: string}>(res);
      if (!res.ok || !data?.users) {
        setUserIsError(true);
        setUserFeedback(data?.error || 'Could not update user access.');
        return;
      }
      setManagedUsers(data.users);
      setUserFeedback('User role and permissions updated.');
    } catch {
      setUserIsError(true);
      setUserFeedback('Network error updating user.');
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!sessionActive) return;
    setUserFeedback('');
    setUserIsError(false);
    try {
      const res = await adminFetch(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const {data} = await safeReadJson<{users?: ManagedUserRecord[]; error?: string}>(res);
      if (!res.ok || !data?.users) {
        setUserIsError(true);
        setUserFeedback(data?.error || 'Could not delete user.');
        return;
      }
      setManagedUsers(data.users);
      if (editingUserId === id) setEditingUserId(null);
      setUserFeedback('User removed.');
    } catch {
      setUserIsError(true);
      setUserFeedback('Network error removing user.');
    }
  };

  const handleLibraryFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !sessionActive) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setMediaLibFeedback('Please choose a PNG, JPG, or WebP image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setMediaLibFeedback('Image must be smaller than 4 MB.');
      return;
    }
    setMediaUploading(true);
    setMediaLibFeedback('Uploading media...');
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const res = await adminFetch('/api/admin/upload-portrait', {
          method: 'POST',
          includeJson: true,
          body: {dataUrl},
        });
        const {data} = await safeReadJson<{url?: string; error?: string}>(res);
        if (!res.ok || !data?.url) {
          setMediaLibFeedback(data?.error || 'Upload failed.');
          return;
        }
        setMediaLibFeedback('Media uploaded to library.');
        void refreshAdminWorkspace();
      } catch {
        setMediaLibFeedback('Network error uploading file.');
      } finally {
        setMediaUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAssignMediaToSlot = async (
    url: string,
    field: 'profilePortrait' | 'aboutArtImage' | 'missionQuranImage',
  ) => {
    if (!sessionActive) return;
    if (field === 'profilePortrait') setDraftProfilePortrait(url);
    if (field === 'aboutArtImage') setDraftAboutArtImage(url);
    if (field === 'missionQuranImage') setDraftMissionQuranImage(url);
    const res = await adminFetch('/api/admin/site-data', {
      method: 'PUT',
      includeJson: true,
      body: {[field]: url},
    });
    if (res.ok) {
      onSiteUpdated({...currentSite, [field]: url});
      setMediaLibFeedback(`Assigned image to ${field === 'profilePortrait' ? 'Profile Portrait' : field === 'aboutArtImage' ? 'About Artwork' : 'Mission Backdrop'} and published live.`);
      void refreshAdminWorkspace();
    } else {
      setMediaLibFeedback('Draft updated — click Publish Changes to apply.');
    }
  };

  const handleDeleteMedia = async (filename: string) => {
    if (!sessionActive) return;
    const res = await adminFetch(`/api/admin/media/${encodeURIComponent(filename)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setMediaFiles((prev) => prev.filter((f) => f.filename !== filename));
      setMediaLibFeedback(`Deleted ${filename}.`);
    } else {
      setMediaLibFeedback('Could not delete media file.');
    }
  };

  const handleResetAnalytics = async () => {
    if (!sessionActive) return;
    const res = await adminFetch('/api/admin/analytics', {method: 'DELETE'});
    if (res.ok) {
      void refreshAdminWorkspace();
    }
  };

  const handleExportWebsiteData = async () => {
    if (!sessionActive) return;
    setDataFeedback('');
    setDataIsError(false);
    try {
      const res = await adminFetch('/api/admin/export');
      const {data} = await safeReadJson<Record<string, unknown>>(res);
      if (!res.ok || !data) {
        setDataIsError(true);
        setDataFeedback('Could not export website data.');
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `site-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDataFeedback('Downloaded full website data JSON backup.');
    } catch {
      setDataIsError(true);
      setDataFeedback('Error generating data backup.');
    }
  };

  const handleImportWebsiteData = async () => {
    if (!sessionActive || !dataImportText.trim()) return;
    setDataFeedback('');
    setDataIsError(false);
    try {
      const parsed = JSON.parse(dataImportText) as Record<string, unknown>;
      const payload =
        parsed.siteData && typeof parsed.siteData === 'object'
          ? (parsed.siteData as Record<string, unknown>)
          : parsed;
      const res = await adminFetch('/api/admin/site-data', {
        method: 'PUT',
        includeJson: true,
        body: payload,
      });
      const {data} = await safeReadJson<Partial<SiteOverrides> & {error?: string}>(res);
      if (!res.ok) {
        setDataIsError(true);
        setDataFeedback(data?.error || 'Could not import configuration JSON.');
        return;
      }
      const nextSite: SiteOverrides = {
        ...currentSite,
        ...data,
        calligraphyWorks: normalizeCalligraphyWorks(
          data?.calligraphyWorks ?? currentSite.calligraphyWorks,
        ),
        themeId: normalizeThemeId(data?.themeId ?? currentSite.themeId),
        customLinks: normalizeCustomLinks(data?.customLinks ?? currentSite.customLinks),
        siteLock: normalizeSiteLock(data?.siteLock ?? currentSite.siteLock),
        features: normalizeSiteFeatures(data?.features ?? currentSite.features),
        adminShortcut: normalizeAdminShortcut(data?.adminShortcut ?? currentSite.adminShortcut),
      };
      applyThemeToDocument(nextSite.themeId);
      onSiteUpdated(nextSite);
      setDataImportText('');
      setDataFeedback('Imported and published website data configuration.');
      void refreshAdminWorkspace();
    } catch {
      setDataIsError(true);
      setDataFeedback('Invalid JSON format. Paste a valid exported site configuration.');
    }
  };

  const moveVideoSlot = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draftVideos.length) return;
    setDraftVideos((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const addVideoSlot = () => {
    const nextIdx = draftVideos.length + 1;
    setDraftVideos((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        slotLabel: `Slot ${String(nextIdx).padStart(2, '0')} · Islamic Reminders`,
        category: 'Islamic Reminders',
        title: '',
        youtubeUrl: '',
        customThumbnail: '',
        description: 'Ready for your YouTube video link from @depthsofislam.',
      },
    ]);
  };

  const addCustomLink = () => {
    setDraftCustomLinks((prev) => [
      ...prev,
      {
        id: `link-${Date.now()}`,
        title: '',
        subtitle: 'Featured Link',
        handle: '',
        url: '',
        description: '',
        actionLabel: 'Visit Link',
        icon: 'globe',
        enabled: true,
      },
    ]);
  };

  const moveCustomLink = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draftCustomLinks.length) return;
    setDraftCustomLinks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  const addCalligraphyWork = () => {
    setDraftGalleryWorks((prev) => [
      ...prev,
      {
        id: `cal-${Date.now()}`,
        title: 'New Calligraphy Plate',
        arabicPhrase: 'بِسْمِ اللَّهِ',
        translation: 'In the name of Allah.',
        style: 'Thuluth',
        medium: 'Reed Qalam & Ink on Dark Paper',
        year: String(new Date().getFullYear()),
        dimensions: '45 × 60 cm',
        imageUrl: '/src/assets/images/calligraphy_thuluth_gold_1796102308846.jpg',
        description: '',
      },
    ]);
  };

  const moveCalligraphyWork = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= draftGalleryWorks.length) return;
    setDraftGalleryWorks((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  };

  // Unauthenticated Gate View — single Admin Password input + Login button only
  if (!sessionActive) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-page)] flex flex-col">
        <header className="luxury-header h-16 px-6 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <KhatamMedallion className="w-5 h-5 text-accent" />
            <span className="font-display text-lg font-semibold">
              {currentSite.publicName || SITE_INFO.publicName} · Admin Portal
            </span>
          </div>

          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/25 hover:border-accent rounded-lg transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Website</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="w-full max-w-md luxury-surface rounded-2xl p-8">
            {statusLoading ? (
              <p className="text-center text-sm text-[#B5AFA2]">Verifying portal status...</p>
            ) : statusError ? (
              <div className="space-y-4 text-center">
                <div className="inline-flex items-center gap-2 text-red-400 text-xs font-medium">
                  <Lock className="w-4 h-4" />
                  <span>Admin API Unavailable</span>
                </div>
                <h1 className="font-display text-2xl font-semibold text-[var(--text-page)]">
                  Unable to Reach Admin Server
                </h1>
                <p className="text-xs text-[#B5AFA2] leading-relaxed">{statusError}</p>
                <button
                  type="button"
                  onClick={() => setStatusRetryCount((c) => c + 1)}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg gold-button cursor-pointer"
                >
                  Retry Connection
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 text-accent text-xs font-medium">
                    <Lock className="w-4 h-4" />
                    <span>Protected Administrator Portal</span>
                  </div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Admin Portal
                  </h1>
                  <p className="text-sm text-[#B5AFA2] leading-relaxed">
                    Enter your Admin Password to access full website controls.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="portal-login-pass"
                    className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                  >
                    Admin Password
                  </label>
                  <div className="relative">
                    <input
                      id="portal-login-pass"
                      type={showGatePass ? 'text' : 'password'}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      autoFocus
                      autoComplete="current-password"
                      placeholder="Enter Admin Password"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#080808] border border-accent/35 rounded-lg text-[var(--text-page)] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGatePass((s) => !s)}
                      aria-label={showGatePass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#B5AFA2] hover:text-accent cursor-pointer"
                    >
                      {showGatePass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="p-3 rounded-lg bg-red-500/10 border border-red-400/35 text-xs text-red-300 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                >
                  {authSubmitting ? 'Signing In...' : 'Login'}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  const navItems: {
    id: PortalTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    {id: 'overview', label: 'Overview', icon: LayoutDashboard},
    {id: 'users', label: 'Users & Permissions', icon: Users, count: managedUsers.length},
    {id: 'content', label: 'Pages & Content', icon: FileText},
    {id: 'media', label: 'Media & Files', icon: FolderOpen, count: mediaFiles.length},
    {id: 'videos', label: 'Videos Manager', icon: Video, count: draftVideos.length},
    {id: 'links', label: 'Links & Channels', icon: Link2, count: enabledCustomLinkCount},
    {id: 'appearance', label: 'Theme, Lock & Controls', icon: Palette},
    {id: 'analytics', label: 'Analytics & Activity', icon: BarChart3},
    {
      id: 'inquiries',
      label: 'Inquiries Inbox',
      icon: Inbox,
      count: unreadCount || inquiries.length,
    },
    {id: 'settings', label: 'Settings & Data', icon: Settings},
  ];

  const showPublishButton =
    activeTab === 'videos' ||
    activeTab === 'content' ||
    activeTab === 'links' ||
    activeTab === 'appearance';

  const activeThemeDef = SITE_THEMES[draftThemeId];

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--text-page)] flex flex-col">
      {/* Top Portal Header */}
      <header className="sticky top-0 z-30 luxury-header h-16 px-4 sm:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-lg bg-[#121212] border border-accent/25 text-[var(--text-page)] hover:border-accent cursor-pointer"
          >
            {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <KhatamMedallion className="w-5 h-5 text-accent shrink-0" />
          <span className="font-display text-base sm:text-lg font-semibold truncate">
            {currentSite.publicName} · Admin Portal
          </span>
          {currentSite.siteLock.enabled && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium rounded-md bg-red-500/15 border border-red-400/35 text-red-300">
              <Lock className="w-3 h-3" />
              <span>Site Locked</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {showPublishButton && (
            <button
              type="button"
              onClick={handleSaveSite}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Publish Changes'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/25 hover:border-accent rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">View Site</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left Sidebar Navigation */}
        <aside className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block lg:col-span-3 space-y-2`}>
          <nav
            aria-label="Admin Portal Sections"
            className="flex flex-col gap-1.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`flex items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-accent text-[#080808] font-semibold'
                      : 'text-[#B5AFA2] hover:text-[var(--text-page)] hover:bg-[#121212]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        active ? 'text-[#080808]' : 'text-accent'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {saveFeedback && (
            <div
              className={`mt-4 p-3 rounded-xl bg-[#121212] border text-xs flex items-start gap-2 ${
                saveIsError
                  ? 'border-red-400/40 text-red-300'
                  : 'border-accent/35 text-accent'
              }`}
            >
              <Check className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{saveFeedback}</span>
            </div>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-8">
          {workspaceError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-400/35 text-xs text-red-300 flex items-center justify-between gap-3">
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{workspaceError}</span>
              </span>
              <button
                type="button"
                onClick={() => void refreshAdminWorkspace()}
                className="px-3 py-1 rounded-md bg-red-500/20 hover:bg-red-500/30 text-red-200 font-medium shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                  Portal Overview
                </h1>
                <p className="mt-1 text-sm text-[#B5AFA2]">
                  Full control over website theme colors, links, profile, photos, site lock,
                  sections, and incoming messages for {currentSite.publicName}.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="luxury-surface rounded-2xl p-5">
                  <div className="text-xs text-[#B5AFA2]">Website Status</div>
                  <div
                    className={`mt-2 font-display text-2xl font-semibold ${
                      currentSite.siteLock.enabled ? 'text-red-300' : 'text-accent'
                    }`}
                  >
                    {currentSite.siteLock.enabled ? 'Locked' : 'Live Public'}
                  </div>
                </div>

                <div className="luxury-surface rounded-2xl p-5">
                  <div className="text-xs text-[#B5AFA2]">Active Color Theme</div>
                  <div className="mt-2 font-display text-xl font-semibold text-[var(--text-page)] truncate">
                    {SITE_THEMES[normalizeThemeId(currentSite.themeId)].name}
                  </div>
                </div>

                <div className="luxury-surface rounded-2xl p-5">
                  <div className="text-xs text-[#B5AFA2]">Linked Videos / Custom Links</div>
                  <div className="mt-2 font-display text-2xl font-semibold text-[var(--text-page)] tabular-nums">
                    {configuredVideoCount} / {enabledCustomLinkCount}
                  </div>
                </div>

                <div className="luxury-surface rounded-2xl p-5">
                  <div className="text-xs text-[#B5AFA2]">Unread Inquiries</div>
                  <div className="mt-2 font-display text-2xl font-semibold text-accent tabular-nums">
                    {unreadCount} ({emailConfigured ? 'Mail Active' : 'Inbox'})
                  </div>
                </div>
              </div>

              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                    Quick Controls
                  </h2>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Jump straight to editing any part of your live website.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                  >
                    Manage Users &amp; Permissions
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('content')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Edit Pages, Profile &amp; Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('media')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Media &amp; Files ({mediaFiles.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('analytics')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Analytics &amp; Activity ({analyticsData?.totalViews ?? 0} views)
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('appearance')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Change Theme &amp; Site Lock
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('links')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Add &amp; Edit Links
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('videos')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Manage YouTube Videos
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('inquiries')}
                    className="px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer"
                  >
                    Open Inbox &amp; Contact Gmail
                  </button>
                </div>

                <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-xs text-[#D5CFC2]">
                    <Mail className="w-4 h-4 text-accent shrink-0" />
                    <span>
                      Active Contact Gmail:{' '}
                      <strong className="text-[var(--text-page)] font-medium">
                        {currentSite.publicEmail}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('links')}
                    className="text-xs font-medium text-accent hover:underline cursor-pointer"
                  >
                    Change Contact Gmail
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* USERS & PERMISSIONS TAB */}
          {activeTab === 'users' && (() => {
            const q = userSearch.trim().toLowerCase();
            const filteredUsers = managedUsers.filter((u) => {
              const matchesRole = userRoleFilter === 'all' || u.role === userRoleFilter;
              const matchesSearch =
                !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
              return matchesRole && matchesSearch;
            });

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                      Users &amp; Permissions
                    </h1>
                    <p className="mt-1 text-sm text-[#B5AFA2]">
                      Manage administrators, editors, moderators, viewers, and granular section
                      permissions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void refreshAdminWorkspace()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/25 hover:border-accent rounded-lg cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>

                {/* Add User Form */}
                <form
                  onSubmit={handleCreateUser}
                  className="luxury-surface rounded-2xl p-6 space-y-5"
                >
                  <div className="flex items-center gap-2.5">
                    <UserPlus className="w-5 h-5 text-accent" />
                    <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                      Add New User
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="new-user-name"
                        className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="new-user-name"
                        type="text"
                        maxLength={80}
                        value={newUserName}
                        onChange={(e) => setNewUserName(e.target.value)}
                        placeholder="e.g. Content Editor"
                        className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-user-email"
                        className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                      >
                        Email Address
                      </label>
                      <input
                        id="new-user-email"
                        type="email"
                        maxLength={254}
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        placeholder="user@example.com"
                        className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="new-user-role"
                        className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                      >
                        Role Preset
                      </label>
                      <select
                        id="new-user-role"
                        value={newUserRole}
                        onChange={(e) => {
                          const role = e.target.value as AdminUserRole;
                          setNewUserRole(role);
                          setNewUserPerms(defaultPermissionsForRole(role));
                        }}
                        className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      >
                        <option value="admin">Administrator</option>
                        <option value="editor">Editor</option>
                        <option value="moderator">Moderator</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#D5CFC2]">Access Permissions</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {PERMISSION_LABELS.map((perm) => {
                        const checked = newUserPerms[perm.key];
                        return (
                          <button
                            key={perm.key}
                            type="button"
                            onClick={() =>
                              setNewUserPerms((prev) => ({
                                ...prev,
                                [perm.key]: !prev[perm.key],
                              }))
                            }
                            className={`px-3 py-2 text-xs rounded-lg border text-left transition-colors cursor-pointer ${
                              checked
                                ? 'bg-accent/15 border-accent/50 text-[var(--text-page)]'
                                : 'bg-[#080808] border-white/10 text-[#B5AFA2]'
                            }`}
                          >
                            {checked ? '✓ ' : ''}
                            {perm.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {userFeedback && (
                    <div
                      className={`p-3 rounded-lg border text-xs ${
                        userIsError
                          ? 'bg-red-500/10 border-red-400/35 text-red-300'
                          : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                      }`}
                    >
                      {userFeedback}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={userSaving}
                      className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{userSaving ? 'Adding User...' : 'Add User'}</span>
                    </button>
                  </div>
                </form>

                {/* Users Filter & List */}
                <div className="luxury-surface rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3 justify-between">
                    <div className="relative flex-1 max-w-sm">
                      <Search className="w-4 h-4 text-[#B5AFA2] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search users by name or email..."
                        className="w-full pl-9 pr-3 py-2 text-xs bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>
                    <select
                      value={userRoleFilter}
                      onChange={(e) =>
                        setUserRoleFilter(e.target.value as 'all' | AdminUserRole)
                      }
                      className="px-3 py-2 text-xs bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    >
                      <option value="all">All Roles ({managedUsers.length})</option>
                      <option value="admin">Admins</option>
                      <option value="editor">Editors</option>
                      <option value="moderator">Moderators</option>
                      <option value="viewer">Viewers</option>
                    </select>
                  </div>

                  {usersLoading ? (
                    <p className="text-sm text-[#B5AFA2] py-6 text-center">Loading users...</p>
                  ) : filteredUsers.length === 0 ? (
                    <p className="text-sm text-[#B5AFA2] py-6 text-center">
                      No matching users found.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredUsers.map((user) => {
                        const isEditing = editingUserId === user.id;
                        return (
                          <div
                            key={user.id}
                            className="p-4 rounded-xl bg-[#080808] border border-white/10 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm text-[var(--text-page)]">
                                    {user.name}
                                  </span>
                                  {user.isPrimary && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-accent/20 text-accent">
                                      Primary Owner
                                    </span>
                                  )}
                                  <span
                                    className={`px-2 py-0.5 text-[10px] font-mono rounded ${
                                      user.status === 'active'
                                        ? 'bg-emerald-500/15 text-emerald-300'
                                        : 'bg-red-500/15 text-red-300'
                                    }`}
                                  >
                                    {user.status}
                                  </span>
                                </div>
                                <div className="text-xs text-[#B5AFA2] font-mono mt-0.5">
                                  {user.email}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  disabled={user.isPrimary}
                                  value={user.role}
                                  onChange={(e) =>
                                    void handleUpdateUser(user.id, {
                                      role: e.target.value as AdminUserRole,
                                      applyRoleDefaults: true,
                                    })
                                  }
                                  className="px-2.5 py-1.5 text-xs bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] disabled:opacity-60"
                                >
                                  <option value="admin">Admin</option>
                                  <option value="editor">Editor</option>
                                  <option value="moderator">Moderator</option>
                                  <option value="viewer">Viewer</option>
                                </select>

                                {!user.isPrimary && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleUpdateUser(user.id, {
                                          status:
                                            user.status === 'active' ? 'suspended' : 'active',
                                        })
                                      }
                                      className="px-2.5 py-1.5 text-xs bg-[#121212] border border-white/15 hover:border-accent rounded-lg text-[#D5CFC2] cursor-pointer"
                                    >
                                      {user.status === 'active' ? 'Suspend' : 'Activate'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingUserId(isEditing ? null : user.id)
                                      }
                                      className="px-2.5 py-1.5 text-xs bg-[#121212] border border-accent/30 text-accent rounded-lg cursor-pointer"
                                    >
                                      {isEditing ? 'Hide Permissions' : 'Permissions'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteUser(user.id)}
                                      className="p-1.5 text-zinc-400 hover:text-red-400 cursor-pointer"
                                      aria-label={`Remove ${user.name}`}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {isEditing && !user.isPrimary && (
                              <div className="pt-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {PERMISSION_LABELS.map((perm) => {
                                  const enabled = user.permissions[perm.key];
                                  return (
                                    <button
                                      key={perm.key}
                                      type="button"
                                      onClick={() =>
                                        void handleUpdateUser(user.id, {
                                          permissions: {
                                            ...user.permissions,
                                            [perm.key]: !enabled,
                                          },
                                        })
                                      }
                                      className={`px-2.5 py-1.5 text-xs rounded-lg border text-left cursor-pointer ${
                                        enabled
                                          ? 'bg-accent/15 border-accent/50 text-[var(--text-page)]'
                                          : 'bg-[#121212] border-white/10 text-[#B5AFA2]'
                                      }`}
                                    >
                                      {enabled ? '✓ ' : ''}
                                      {perm.label}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* MEDIA & FILES LIBRARY TAB */}
          {activeTab === 'media' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Media &amp; Files
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Upload images, assign them directly to website sections, copy asset URLs, or
                    delete unused files.
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <input
                    ref={libraryUploadRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLibraryFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={mediaUploading}
                    onClick={() => libraryUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{mediaUploading ? 'Uploading...' : 'Upload Image'}</span>
                  </button>
                </div>
              </div>

              {mediaLibFeedback && (
                <div className="p-3 rounded-xl bg-[#121212] border border-accent/35 text-xs text-accent">
                  {mediaLibFeedback}
                </div>
              )}

              {mediaLoading ? (
                <div className="luxury-surface rounded-2xl p-10 text-center text-sm text-[#B5AFA2]">
                  Loading uploaded media...
                </div>
              ) : mediaFiles.length === 0 ? (
                <div className="luxury-surface rounded-2xl p-12 text-center space-y-3">
                  <FolderOpen className="w-8 h-8 text-accent mx-auto opacity-70" />
                  <p className="text-sm text-[#B5AFA2]">
                    No uploaded files in the media library yet. Upload a PNG, JPG, or WebP image to
                    get started.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {mediaFiles.map((file) => (
                    <div
                      key={file.filename}
                      className="luxury-surface rounded-2xl p-4 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="aspect-video rounded-xl overflow-hidden bg-[#080808] border border-white/10">
                          <ResilientImage
                            src={file.url}
                            alt={file.filename}
                            title={file.filename}
                            containerClassName="w-full h-full"
                            className="object-cover"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-[var(--text-page)] truncate">
                            {file.filename}
                          </div>
                          <div className="text-[11px] text-[#B5AFA2] font-mono tabular-nums">
                            {(file.sizeBytes / 1024).toFixed(1)} KB ·{' '}
                            {new Date(file.createdAt).toLocaleDateString()}
                          </div>
                          {file.usedIn.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {file.usedIn.map((tag) => (
                                <span
                                  key={tag}
                                  className="px-2 py-0.5 text-[10px] rounded bg-accent/20 text-accent"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleAssignMediaToSlot(file.url, 'profilePortrait')}
                            className="px-2 py-1 text-[11px] bg-[#121212] border border-white/15 hover:border-accent rounded text-[#D5CFC2] cursor-pointer"
                          >
                            Set Portrait
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleAssignMediaToSlot(file.url, 'aboutArtImage')}
                            className="px-2 py-1 text-[11px] bg-[#121212] border border-white/15 hover:border-accent rounded text-[#D5CFC2] cursor-pointer"
                          >
                            Set About Art
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleAssignMediaToSlot(file.url, 'missionQuranImage')
                            }
                            className="px-2 py-1 text-[11px] bg-[#121212] border border-white/15 hover:border-accent rounded text-[#D5CFC2] cursor-pointer"
                          >
                            Set Mission
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(file.url);
                              setCopiedMediaUrl(file.url);
                              window.setTimeout(() => setCopiedMediaUrl(''), 2000);
                            }}
                            className="inline-flex items-center gap-1 text-xs text-accent hover:underline cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            <span>{copiedMediaUrl === file.url ? 'Copied!' : 'Copy URL'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteMedia(file.filename)}
                            className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ANALYTICS & ACTIVITY TAB */}
          {activeTab === 'analytics' && (() => {
            const maxViews = Math.max(
              1,
              ...(analyticsData?.last7Days.map((d) => d.views) || [1]),
            );
            const filteredLogs = (analyticsData?.activityLog || []).filter(
              (entry) => activityFilter === 'all' || entry.type === activityFilter,
            );

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                      Analytics &amp; Activity
                    </h1>
                    <p className="mt-1 text-sm text-[#B5AFA2]">
                      Track real visitor pageviews, link &amp; video interactions, and admin audit
                      activity.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void refreshAdminWorkspace()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/25 hover:border-accent rounded-lg cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleResetAnalytics()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-300 bg-red-500/10 border border-red-400/30 hover:bg-red-500/20 rounded-lg cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset Counters</span>
                    </button>
                  </div>
                </div>

                {analyticsLoading && !analyticsData ? (
                  <div className="luxury-surface rounded-2xl p-10 text-center text-sm text-[#B5AFA2]">
                    Loading website analytics...
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="luxury-surface rounded-2xl p-5">
                        <div className="text-xs text-[#B5AFA2]">Total Pageviews</div>
                        <div className="mt-2 font-display text-3xl font-semibold text-accent tabular-nums">
                          {analyticsData?.totalViews ?? 0}
                        </div>
                      </div>
                      <div className="luxury-surface rounded-2xl p-5">
                        <div className="text-xs text-[#B5AFA2]">Video Plays</div>
                        <div className="mt-2 font-display text-3xl font-semibold text-[var(--text-page)] tabular-nums">
                          {analyticsData?.eventCounts.video_click ?? 0}
                        </div>
                      </div>
                      <div className="luxury-surface rounded-2xl p-5">
                        <div className="text-xs text-[#B5AFA2]">Channel Clicks</div>
                        <div className="mt-2 font-display text-3xl font-semibold text-[var(--text-page)] tabular-nums">
                          {analyticsData?.eventCounts.link_click ?? 0}
                        </div>
                      </div>
                      <div className="luxury-surface rounded-2xl p-5">
                        <div className="text-xs text-[#B5AFA2]">Contact Submissions</div>
                        <div className="mt-2 font-display text-3xl font-semibold text-[var(--text-page)] tabular-nums">
                          {analyticsData?.eventCounts.contact_submit ?? 0}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-7 luxury-surface rounded-2xl p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <BarChart3 className="w-4 h-4 text-accent" />
                          <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                            Last 7 Days Pageviews
                          </h2>
                        </div>
                        <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
                          {(analyticsData?.last7Days || []).map((day) => (
                            <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                              <span className="text-[11px] font-mono text-accent tabular-nums">
                                {day.views}
                              </span>
                              <div className="w-full bg-white/5 rounded-t-md flex-1 flex items-end overflow-hidden">
                                <div
                                  className="w-full bg-accent/80 rounded-t-md transition-all"
                                  style={{
                                    height: `${Math.max(6, Math.round((day.views / maxViews) * 100))}%`,
                                  }}
                                />
                              </div>
                              <span className="text-[10px] font-mono text-[#B5AFA2]">
                                {day.date.slice(5)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="lg:col-span-5 luxury-surface rounded-2xl p-6 space-y-4">
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-accent" />
                          <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                            Top Targets
                          </h2>
                        </div>
                        {(analyticsData?.topTargets || []).length === 0 ? (
                          <p className="text-xs text-[#B5AFA2]">
                            Visitor interactions will appear here once recorded.
                          </p>
                        ) : (
                          <ul className="space-y-2.5 text-xs">
                            {(analyticsData?.topTargets || []).map((item) => (
                              <li
                                key={item.label}
                                className="flex items-center justify-between gap-2 pb-2 border-b border-white/5"
                              >
                                <span className="text-[#D5CFC2] truncate">{item.label}</span>
                                <span className="font-mono text-accent tabular-nums">
                                  {item.count}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    <div className="luxury-surface rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                          Activity Log
                        </h2>
                        <select
                          value={activityFilter}
                          onChange={(e) => setActivityFilter(e.target.value)}
                          className="px-3 py-1.5 text-xs bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)]"
                        >
                          <option value="all">All Events</option>
                          <option value="auth">Authentication</option>
                          <option value="content">Content</option>
                          <option value="media">Media</option>
                          <option value="users">Users</option>
                          <option value="settings">Settings</option>
                          <option value="visitor">Visitor Actions</option>
                        </select>
                      </div>

                      {filteredLogs.length === 0 ? (
                        <p className="text-xs text-[#B5AFA2]">No activity entries recorded yet.</p>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                          {filteredLogs.map((entry) => (
                            <div
                              key={entry.id}
                              className="p-3 rounded-xl bg-[#080808] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <span className="font-medium text-[var(--text-page)]">
                                  {entry.action}
                                </span>
                                {entry.detail && (
                                  <span className="text-[#B5AFA2]"> — {entry.detail}</span>
                                )}
                              </div>
                              <span className="font-mono text-[11px] text-[#B5AFA2] tabular-nums">
                                {new Date(entry.createdAt).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* THEME, LOCK & CONTROLS TAB */}
          {activeTab === 'appearance' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Theme, Lock &amp; Site Controls
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Switch your website color palette (including Silver &amp; Black), lock public
                    access, or toggle website features and sections.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveSite}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Publish Appearance & Lock'}</span>
                </button>
              </div>

              {/* Color Theme Selector */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2.5">
                    <Palette className="w-5 h-5 text-accent" />
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                        Website Color Theme
                      </h2>
                      <p className="text-xs text-[#B5AFA2]">
                        Click any palette for an instant live preview across buttons, accents, SVG
                        motifs, and particle animations.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-accent">
                    Selected: {activeThemeDef.name}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(Object.keys(SITE_THEMES) as SiteThemeId[]).map((themeKey) => {
                    const theme = SITE_THEMES[themeKey];
                    const selected = draftThemeId === themeKey;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handleSelectTheme(theme.id)}
                        className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'bg-accent/15 border-accent ring-2 ring-accent/40'
                            : 'bg-[#080808] border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <div className="font-display text-lg font-semibold text-[var(--text-page)]">
                              {theme.name}
                            </div>
                            <div className="text-xs text-[#B5AFA2] mt-0.5">{theme.subtitle}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className="w-6 h-6 rounded-full border border-white/25"
                              style={{backgroundColor: theme.bgHex}}
                              title="Background"
                            />
                            <span
                              className="w-6 h-6 rounded-full border border-white/25"
                              style={{backgroundColor: theme.accent}}
                              title="Primary Accent"
                            />
                            <span
                              className="w-6 h-6 rounded-full border border-white/25"
                              style={{backgroundColor: theme.accentLight}}
                              title="Highlight"
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Website Lock / Maintenance Mode */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    {draftSiteLock.enabled ? (
                      <Lock className="w-5 h-5 text-red-400" />
                    ) : (
                      <Unlock className="w-5 h-5 text-accent" />
                    )}
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                        Website Lock Mode
                      </h2>
                      <p className="text-xs text-[#B5AFA2]">
                        Pause public visitor access with a custom notice and optional visitor
                        passcode. Your Admin Portal always remains accessible.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDraftSiteLock((prev) => ({
                        ...prev,
                        enabled: !prev.enabled,
                      }))
                    }
                    className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      draftSiteLock.enabled
                        ? 'bg-red-500/20 border-red-400/50 text-red-200 hover:bg-red-500/30'
                        : 'bg-[#080808] border-accent/35 text-accent hover:border-accent'
                    }`}
                  >
                    {draftSiteLock.enabled ? (
                      <>
                        <Lock className="w-3.5 h-3.5" />
                        <span>Website Locked (Click to Unlock)</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Website Live (Click to Lock)</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label
                      htmlFor="portal-lock-title"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Lock Screen Heading
                    </label>
                    <input
                      id="portal-lock-title"
                      type="text"
                      maxLength={140}
                      value={draftSiteLock.title}
                      onChange={(e) =>
                        setDraftSiteLock((prev) => ({...prev, title: e.target.value}))
                      }
                      placeholder={DEFAULT_SITE_LOCK.title}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-lock-message"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Lock Screen Message
                    </label>
                    <textarea
                      id="portal-lock-message"
                      rows={3}
                      maxLength={600}
                      value={draftSiteLock.message}
                      onChange={(e) =>
                        setDraftSiteLock((prev) => ({...prev, message: e.target.value}))
                      }
                      placeholder={DEFAULT_SITE_LOCK.message}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div className="p-4 rounded-xl bg-[#080808] border border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-page)]">
                        <ShieldCheck className="w-4 h-4 text-accent" />
                        <span>Optional Visitor Unlock Passcode</span>
                      </div>
                      <span className="text-xs font-mono text-accent">
                        {draftVisitorPasscode
                          ? 'New passcode queued'
                          : clearVisitorPasscode
                            ? 'Passcode will be removed'
                            : draftSiteLock.hasPasscode
                              ? 'Visitor passcode active'
                              : 'No visitor passcode set'}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="password"
                        value={draftVisitorPasscode}
                        onChange={(e) => {
                          setDraftVisitorPasscode(e.target.value);
                          if (e.target.value) setClearVisitorPasscode(false);
                        }}
                        placeholder={
                          draftSiteLock.hasPasscode
                            ? 'Enter new passcode to replace existing (4+ chars)'
                            : 'Leave empty to lock without visitor passcode'
                        }
                        className="flex-1 px-3.5 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                      {(draftSiteLock.hasPasscode || draftVisitorPasscode) && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraftVisitorPasscode('');
                            setClearVisitorPasscode(true);
                          }}
                          className="px-3.5 py-2 text-xs font-medium text-red-300 bg-red-500/10 border border-red-400/30 rounded-lg hover:bg-red-500/20 cursor-pointer whitespace-nowrap"
                        >
                          Remove Passcode
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Feature & Section Visibility Toggles */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2.5">
                  <Sliders className="w-5 h-5 text-accent" />
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                      Website Features &amp; Sections
                    </h2>
                    <p className="text-xs text-[#B5AFA2]">
                      Enable or hide any section or interactive effect across your live portfolio.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {FEATURE_CONTROLS.map((ctrl) => {
                    const enabled = draftFeatures[ctrl.key];
                    return (
                      <button
                        key={ctrl.key}
                        type="button"
                        onClick={() =>
                          setDraftFeatures((prev) => ({
                            ...prev,
                            [ctrl.key]: !prev[ctrl.key],
                          }))
                        }
                        className={`text-left p-4 rounded-xl border transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                          enabled
                            ? 'bg-accent/10 border-accent/35'
                            : 'bg-[#080808] border-white/10 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-medium text-[var(--text-page)]">
                            {ctrl.label}
                          </div>
                          <div className="text-xs text-[#B5AFA2] leading-relaxed">
                            {ctrl.description}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                            enabled
                              ? 'bg-accent text-[#080808]'
                              : 'bg-white/10 text-zinc-300'
                          }`}
                        >
                          {enabled ? (
                            <>
                              <Eye className="w-3 h-3" />
                              <span>On</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" />
                              <span>Hidden</span>
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handleSaveSite}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save & Publish Controls'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* LINKS & CHANNELS TAB */}
          {activeTab === 'links' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Links &amp; Channels
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Update your YouTube &amp; Instagram links or add custom social/community links
                    to your website and footer.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addCustomLink}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Link</span>
                </button>
              </div>

              {/* Official Gmail & Social Channels */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2.5">
                  <Globe className="w-5 h-5 text-accent" />
                  <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                    Official Gmail &amp; Social Channels
                  </h2>
                </div>

                <div className="p-4 rounded-xl bg-[#080808] border border-accent/25 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="portal-links-gmail"
                      className="flex items-center gap-2 text-xs font-semibold text-[var(--text-page)]"
                    >
                      <Mail className="w-3.5 h-3.5 text-accent" />
                      <span>Contact Gmail</span>
                    </label>
                    <span className="text-[11px] text-[#B5AFA2]">
                      Updates Contact section, Footer, Lock screen, and Gmail compose links
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="portal-links-gmail"
                      type="email"
                      maxLength={254}
                      value={draftPublicEmail}
                      onChange={(e) => setDraftPublicEmail(e.target.value)}
                      placeholder={SITE_INFO.email}
                      className="flex-1 px-3.5 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <button
                      type="button"
                      onClick={() => void handleSaveContactGmail()}
                      disabled={gmailSaving}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60 shrink-0"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{gmailSaving ? 'Saving...' : 'Save Gmail'}</span>
                    </button>
                  </div>
                  {gmailFeedback && (
                    <p
                      className={`text-xs ${
                        gmailIsError ? 'text-red-400' : 'text-accent'
                      }`}
                    >
                      {gmailFeedback}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="portal-yt-handle"
                      className="block text-xs font-medium text-[#D5CFC2]"
                    >
                      YouTube Handle
                    </label>
                    <input
                      id="portal-yt-handle"
                      type="text"
                      maxLength={80}
                      value={draftYoutubeHandle}
                      onChange={(e) => setDraftYoutubeHandle(e.target.value)}
                      placeholder={SITE_INFO.youtubeHandle}
                      className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="portal-yt-url"
                      className="block text-xs font-medium text-[#D5CFC2]"
                    >
                      YouTube Channel URL
                    </label>
                    <input
                      id="portal-yt-url"
                      type="url"
                      value={draftYoutubeUrl}
                      onChange={(e) => setDraftYoutubeUrl(e.target.value)}
                      placeholder={SITE_INFO.youtubeUrl}
                      className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="portal-ig-handle"
                      className="block text-xs font-medium text-[#D5CFC2]"
                    >
                      Instagram Handle
                    </label>
                    <input
                      id="portal-ig-handle"
                      type="text"
                      maxLength={80}
                      value={draftInstagramHandle}
                      onChange={(e) => setDraftInstagramHandle(e.target.value)}
                      placeholder={SITE_INFO.instagramHandle}
                      className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="portal-ig-url"
                      className="block text-xs font-medium text-[#D5CFC2]"
                    >
                      Instagram URL
                    </label>
                    <input
                      id="portal-ig-url"
                      type="url"
                      value={draftInstagramUrl}
                      onChange={(e) => setDraftInstagramUrl(e.target.value)}
                      placeholder={SITE_INFO.instagramUrl}
                      className="w-full px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Links Manager */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                      Custom Links ({draftCustomLinks.length})
                    </h2>
                    <p className="text-xs text-[#B5AFA2]">
                      Enabled links appear in the Social Media &amp; Links section and Footer.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addCustomLink}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-accent bg-[#080808] border border-accent/35 hover:border-accent rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Link Card</span>
                  </button>
                </div>

                {draftCustomLinks.length === 0 ? (
                  <div className="p-8 rounded-xl bg-[#080808] border border-white/10 text-center space-y-3">
                    <p className="text-sm text-[#B5AFA2]">
                      No custom links added yet. Add Telegram, WhatsApp Channel, Linktree, Book,
                      or Website links anytime.
                    </p>
                    <button
                      type="button"
                      onClick={addCustomLink}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create First Custom Link</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {draftCustomLinks.map((link, idx) => (
                      <div
                        key={link.id}
                        className="p-5 rounded-xl bg-[#080808] border border-white/10 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-mono text-accent tabular-nums">
                            Link #{idx + 1}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftCustomLinks((prev) =>
                                  prev.map((item) =>
                                    item.id === link.id
                                      ? {...item, enabled: !item.enabled}
                                      : item,
                                  ),
                                )
                              }
                              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                                link.enabled
                                  ? 'bg-accent text-[#080808]'
                                  : 'bg-white/10 text-zinc-300'
                              }`}
                            >
                              {link.enabled ? 'Visible' : 'Hidden'}
                            </button>

                            <button
                              type="button"
                              onClick={() => moveCustomLink(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move link up"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => moveCustomLink(idx, 1)}
                              disabled={idx === draftCustomLinks.length - 1}
                              aria-label="Move link down"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDraftCustomLinks((prev) =>
                                  prev.filter((item) => item.id !== link.id),
                                )
                              }
                              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-400 cursor-pointer ml-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            maxLength={80}
                            value={link.title}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id ? {...item, title: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="Title (e.g. Telegram Channel)"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <input
                            type="text"
                            maxLength={60}
                            value={link.subtitle}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id
                                    ? {...item, subtitle: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Subtitle badge (e.g. Daily Notes)"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <select
                            value={link.icon}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id
                                    ? {...item, icon: e.target.value as CustomLinkIcon}
                                    : item,
                                ),
                              )
                            }
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          >
                            {VALID_CUSTOM_LINK_ICONS.map((ic) => (
                              <option key={ic} value={ic}>
                                {LINK_ICON_LABELS[ic]}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="url"
                            value={link.url}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id ? {...item, url: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="https://..."
                            className="sm:col-span-2 px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <input
                            type="text"
                            maxLength={80}
                            value={link.handle}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id ? {...item, handle: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="@handle (optional)"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            maxLength={260}
                            value={link.description}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id
                                    ? {...item, description: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Short description shown on link card"
                            className="sm:col-span-2 px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <input
                            type="text"
                            maxLength={48}
                            value={link.actionLabel}
                            onChange={(e) =>
                              setDraftCustomLinks((prev) =>
                                prev.map((item) =>
                                  item.id === link.id
                                    ? {...item, actionLabel: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Button text (Visit Link)"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveSite}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save & Publish Links'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PROFILE, PHOTOS & SITE CONTENT TAB */}
          {activeTab === 'content' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Profile, Photos &amp; Copy
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Edit your display name, role subtitle, location, contact email, photos,
                    introduction, biography, and mission live.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleResetDefaults}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All to Defaults</span>
                </button>
              </div>

              {/* Public Identity & Contact Details */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex items-center gap-2 text-xs font-medium text-accent">
                  <User className="w-4 h-4" />
                  <span>Public Identity &amp; Contact Info</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="portal-public-name"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Display Name
                    </label>
                    <input
                      id="portal-public-name"
                      type="text"
                      maxLength={80}
                      value={draftPublicName}
                      onChange={(e) => setDraftPublicName(e.target.value)}
                      placeholder={SITE_INFO.publicName}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-hero-subtitle"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Hero Role Subtitle
                    </label>
                    <input
                      id="portal-hero-subtitle"
                      type="text"
                      maxLength={140}
                      value={draftHeroSubtitle}
                      onChange={(e) => setDraftHeroSubtitle(e.target.value)}
                      placeholder={SITE_INFO.heroSubtitle}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-location"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Location Text
                    </label>
                    <input
                      id="portal-location"
                      type="text"
                      maxLength={140}
                      value={draftLocationText}
                      onChange={(e) => setDraftLocationText(e.target.value)}
                      placeholder={SITE_INFO.location}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-public-email"
                      className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                    >
                      Contact Gmail Address
                    </label>
                    <input
                      id="portal-public-email"
                      type="email"
                      maxLength={254}
                      value={draftPublicEmail}
                      onChange={(e) => setDraftPublicEmail(e.target.value)}
                      placeholder={SITE_INFO.email}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                    <p className="mt-1.5 text-[11px] text-[#B5AFA2]">
                      Shown in your Contact section, Footer, Lock screen, and Gmail compose links.
                    </p>
                  </div>
                </div>
              </div>

              {/* Website Photos Manager (Profile, About Artwork, Mission Backdrop) */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-accent">
                    <ImageIcon className="w-4 h-4" />
                    <span>Website Photos (Upload up to 4 MB or paste URL)</span>
                  </div>
                  {imageFeedback && (
                    <span className="text-xs text-accent font-medium">{imageFeedback}</span>
                  )}
                </div>

                {/* 1. Profile Portrait */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-4 rounded-xl bg-[#080808] border border-white/10">
                  <div className="md:col-span-3">
                    <div className="aspect-square w-full max-w-[160px] mx-auto rounded-xl overflow-hidden border border-accent/35 bg-[#121212]">
                      <ResilientImage
                        src={draftProfilePortrait}
                        alt={draftPublicName || SITE_INFO.publicName}
                        title={draftPublicName || SITE_INFO.publicName}
                        containerClassName="w-full h-full"
                        className="object-cover object-top"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-9 space-y-2.5">
                    <div className="text-sm font-semibold text-[var(--text-page)]">
                      Profile Portrait (Hero Section)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={portraitInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleImageFileUpload(e, 'profilePortrait')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => portraitInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingField === 'profilePortrait'
                            ? 'Uploading...'
                            : 'Upload Portrait'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftProfilePortrait(SITE_INFO.images.profilePortrait)}
                        className="px-3 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                      >
                        Reset Default
                      </button>
                    </div>
                    <input
                      type="text"
                      value={draftProfilePortrait}
                      onChange={(e) => setDraftProfilePortrait(e.target.value)}
                      placeholder="/assets/... or https://..."
                      className="w-full px-3 py-2 text-xs font-mono bg-[#121212] border border-white/15 rounded-lg text-zinc-300 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>

                {/* 2. About Artwork Image */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-4 rounded-xl bg-[#080808] border border-white/10">
                  <div className="md:col-span-3">
                    <div className="aspect-[4/3] w-full max-w-[180px] mx-auto rounded-xl overflow-hidden border border-accent/35 bg-[#121212]">
                      <ResilientImage
                        src={draftAboutArtImage}
                        alt="About Calligraphy & Art"
                        title="About Calligraphy & Art"
                        containerClassName="w-full h-full"
                        className="object-cover"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-9 space-y-2.5">
                    <div className="text-sm font-semibold text-[var(--text-page)]">
                      About Section Artwork Image
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={aboutArtInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleImageFileUpload(e, 'aboutArtImage')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => aboutArtInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingField === 'aboutArtImage' ? 'Uploading...' : 'Upload Art Photo'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftAboutArtImage(SITE_INFO.images.aboutArt)}
                        className="px-3 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                      >
                        Reset Default
                      </button>
                    </div>
                    <input
                      type="text"
                      value={draftAboutArtImage}
                      onChange={(e) => setDraftAboutArtImage(e.target.value)}
                      placeholder="/src/assets/... or https://..."
                      className="w-full px-3 py-2 text-xs font-mono bg-[#121212] border border-white/15 rounded-lg text-zinc-300 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>

                {/* 3. Mission Qur'an Atmospheric Image */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center p-4 rounded-xl bg-[#080808] border border-white/10">
                  <div className="md:col-span-3">
                    <div className="aspect-video w-full max-w-[180px] mx-auto rounded-xl overflow-hidden border border-accent/35 bg-[#121212]">
                      <ResilientImage
                        src={draftMissionQuranImage}
                        alt="Mission Backdrop"
                        title="Mission Backdrop"
                        containerClassName="w-full h-full"
                        className="object-cover"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-9 space-y-2.5">
                    <div className="text-sm font-semibold text-[var(--text-page)]">
                      Mission Section Background Image
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={missionImgInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleImageFileUpload(e, 'missionQuranImage')}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={uploadingField !== null}
                        onClick={() => missionImgInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingField === 'missionQuranImage'
                            ? 'Uploading...'
                            : 'Upload Mission Photo'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftMissionQuranImage(SITE_INFO.images.missionQuran)}
                        className="px-3 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                      >
                        Reset Default
                      </button>
                    </div>
                    <input
                      type="text"
                      value={draftMissionQuranImage}
                      onChange={(e) => setDraftMissionQuranImage(e.target.value)}
                      placeholder="/src/assets/... or https://..."
                      className="w-full px-3 py-2 text-xs font-mono bg-[#121212] border border-white/15 rounded-lg text-zinc-300 focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>
                </div>
              </div>

              {/* Site Copy Editor */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div>
                  <label
                    htmlFor="portal-hero-intro"
                    className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                  >
                    Home Hero Introduction
                  </label>
                  <textarea
                    id="portal-hero-intro"
                    rows={3}
                    value={draftHeroIntro}
                    onChange={(e) => setDraftHeroIntro(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="portal-about"
                    className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                  >
                    About Me Paragraphs (separate paragraphs with a blank line)
                  </label>
                  <textarea
                    id="portal-about"
                    rows={7}
                    value={draftAbout}
                    onChange={(e) => setDraftAbout(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div>
                  <label
                    htmlFor="portal-mission"
                    className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                  >
                    Mission Statement
                  </label>
                  <textarea
                    id="portal-mission"
                    rows={3}
                    value={draftMission}
                    onChange={(e) => setDraftMission(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#080808] border border-accent/25 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveSite}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save & Publish Profile, Photos & Copy'}</span>
                  </button>
                </div>
              </div>

              {/* Arabic Calligraphy Gallery Editor */}
              <div className="luxury-surface rounded-2xl p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <PenTool className="w-4 h-4 text-accent" />
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                        Arabic Calligraphy Gallery ({draftGalleryWorks.length})
                      </h2>
                      <p className="text-xs text-[#B5AFA2]">
                        Manage plates, Arabic script phrases, translations, mediums, and images for
                        your dedicated Calligraphy Gallery.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={addCalligraphyWork}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Calligraphy Plate</span>
                  </button>
                </div>

                <div className="space-y-4">
                  {draftGalleryWorks.map((work, idx) => (
                    <div
                      key={work.id}
                      className="p-4 sm:p-5 rounded-xl bg-[#080808] border border-white/10 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
                    >
                      <div className="md:col-span-3 aspect-[4/3] rounded-lg overflow-hidden border border-accent/25 bg-[#121212]">
                        <ResilientImage
                          src={work.imageUrl}
                          alt={work.title}
                          title={work.title}
                          containerClassName="w-full h-full"
                          className="object-cover"
                        />
                      </div>

                      <div className="md:col-span-9 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-mono text-accent tabular-nums">
                            Plate #{idx + 1} · {work.style}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => moveCalligraphyWork(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move artwork up"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveCalligraphyWork(idx, 1)}
                              disabled={idx === draftGalleryWorks.length - 1}
                              aria-label="Move artwork down"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            {draftGalleryWorks.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftGalleryWorks((prev) =>
                                    prev.filter((item) => item.id !== work.id),
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-400 cursor-pointer ml-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <input
                            type="text"
                            maxLength={120}
                            value={work.title}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id ? {...item, title: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="Artwork title"
                            className="sm:col-span-2 px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                          <select
                            value={work.style}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id
                                    ? {
                                        ...item,
                                        style: e.target.value as Exclude<CalligraphyStyle, 'All'>,
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          >
                            {VALID_CALLIGRAPHY_STYLES.map((st) => (
                              <option key={st} value={st}>
                                {st} Script
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            dir="rtl"
                            maxLength={240}
                            value={work.arabicPhrase}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id
                                    ? {...item, arabicPhrase: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Arabic phrase"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-accent focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                          <input
                            type="text"
                            maxLength={320}
                            value={work.translation}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id
                                    ? {...item, translation: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="English translation"
                            className="px-3 py-2 text-sm bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <input
                            type="text"
                            maxLength={140}
                            value={work.medium}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id ? {...item, medium: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="Medium"
                            className="sm:col-span-2 px-3 py-2 text-xs bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                          <input
                            type="text"
                            maxLength={48}
                            value={work.dimensions}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id
                                    ? {...item, dimensions: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Dimensions"
                            className="px-3 py-2 text-xs bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                          <input
                            type="text"
                            maxLength={16}
                            value={work.year}
                            onChange={(e) =>
                              setDraftGalleryWorks((prev) =>
                                prev.map((item) =>
                                  item.id === work.id ? {...item, year: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="Year"
                            className="px-3 py-2 text-xs bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                        </div>

                        <input
                          type="text"
                          value={work.imageUrl}
                          onChange={(e) =>
                            setDraftGalleryWorks((prev) =>
                              prev.map((item) =>
                                item.id === work.id ? {...item, imageUrl: e.target.value} : item,
                              ),
                            )
                          }
                          placeholder="/src/assets/images/... or /api/uploads/..."
                          className="w-full px-3 py-2 text-xs font-mono bg-[#121212] border border-white/15 rounded-lg text-zinc-300 focus:outline-none focus:ring-2 focus:ring-accent"
                        />

                        <input
                          type="text"
                          maxLength={420}
                          value={work.description}
                          onChange={(e) =>
                            setDraftGalleryWorks((prev) =>
                              prev.map((item) =>
                                item.id === work.id
                                  ? {...item, description: e.target.value}
                                  : item,
                              ),
                            )
                          }
                          placeholder="Curatorial note / description"
                          className="w-full px-3 py-2 text-xs bg-[#121212] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSaveSite}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save & Publish Gallery'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIDEOS MANAGER TAB */}
          {activeTab === 'videos' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Videos Manager
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Paste real YouTube or Shorts URLs from {draftYoutubeHandle}. Thumbnails preview
                    automatically.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addVideoSlot}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Video Slot</span>
                </button>
              </div>

              <div className="space-y-5">
                {draftVideos.map((slot, idx) => {
                  const validId = extractYouTubeId(slot.youtubeUrl);
                  const previewThumb = getYouTubeThumbnail(slot.youtubeUrl, slot.customThumbnail);

                  return (
                    <div
                      key={slot.id}
                      className="luxury-surface rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start"
                    >
                      <div className="md:col-span-4 aspect-video rounded-xl overflow-hidden bg-[#121212] border border-accent/20">
                        <ResilientImage
                          src={previewThumb || SITE_INFO.images.videoStudio}
                          alt={slot.title || slot.slotLabel}
                          title={slot.title || slot.slotLabel}
                          containerClassName="w-full h-full"
                          className={validId ? 'opacity-95' : 'opacity-40'}
                        />
                      </div>

                      <div className="md:col-span-8 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-mono text-accent tabular-nums">
                            #{idx + 1} · {validId ? `YouTube ID: ${validId}` : 'Awaiting YouTube URL'}
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => moveVideoSlot(idx, -1)}
                              disabled={idx === 0}
                              aria-label="Move slot up"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveVideoSlot(idx, 1)}
                              disabled={idx === draftVideos.length - 1}
                              aria-label="Move slot down"
                              className="p-1.5 text-[#B5AFA2] hover:text-[var(--text-page)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            {draftVideos.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftVideos((prev) =>
                                    prev.filter((item) => item.id !== slot.id),
                                  )
                                }
                                className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-red-400 cursor-pointer ml-2"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={slot.title}
                            onChange={(e) =>
                              setDraftVideos((prev) =>
                                prev.map((item) =>
                                  item.id === slot.id ? {...item, title: e.target.value} : item,
                                ),
                              )
                            }
                            placeholder="Exact YouTube video title"
                            className="px-3 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <select
                            value={slot.category}
                            onChange={(e) =>
                              setDraftVideos((prev) =>
                                prev.map((item) =>
                                  item.id === slot.id
                                    ? {
                                        ...item,
                                        category: e.target.value as Exclude<VideoCategory, 'All'>,
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="px-3 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          >
                            {SLOT_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="url"
                            value={slot.youtubeUrl}
                            onChange={(e) =>
                              setDraftVideos((prev) =>
                                prev.map((item) =>
                                  item.id === slot.id
                                    ? {...item, youtubeUrl: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="https://www.youtube.com/watch?v=..."
                            className="px-3 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />

                          <input
                            type="url"
                            value={slot.customThumbnail || ''}
                            onChange={(e) =>
                              setDraftVideos((prev) =>
                                prev.map((item) =>
                                  item.id === slot.id
                                    ? {...item, customThumbnail: e.target.value}
                                    : item,
                                ),
                              )
                            }
                            placeholder="Custom thumbnail URL (optional)"
                            className="px-3 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                          />
                        </div>

                        <input
                          type="text"
                          value={slot.description}
                          onChange={(e) =>
                            setDraftVideos((prev) =>
                              prev.map((item) =>
                                item.id === slot.id ? {...item, description: e.target.value} : item,
                              ),
                            )
                          }
                          placeholder="Short description"
                          className="w-full px-3 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveSite}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Saving...' : 'Save & Publish Video Slots'}</span>
                </button>
              </div>
            </div>
          )}

          {/* INQUIRIES INBOX TAB */}
          {activeTab === 'inquiries' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Inquiries Inbox
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Messages submitted through your public Get in Touch form.
                  </p>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-[#B5AFA2] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={inquirySearch}
                    onChange={(e) => setInquirySearch(e.target.value)}
                    placeholder="Search inquiries..."
                    className="w-full pl-9 pr-3 py-2 text-xs bg-[#121212] border border-accent/25 rounded-lg text-[var(--text-page)] placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                </div>
              </div>

              {/* Contact Gmail Quick Editor */}
              <div className="luxury-surface rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="portal-inbox-gmail"
                    className="flex items-center gap-2 text-sm font-semibold text-[var(--text-page)]"
                  >
                    <Mail className="w-4 h-4 text-accent" />
                    <span>Contact Gmail</span>
                  </label>
                  <span className="text-xs text-[#B5AFA2]">
                    Current public &amp; delivery Gmail:{' '}
                    <span className="text-[var(--text-page)] font-medium">
                      {currentSite.publicEmail}
                    </span>
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="portal-inbox-gmail"
                    type="email"
                    maxLength={254}
                    value={draftPublicEmail}
                    onChange={(e) => setDraftPublicEmail(e.target.value)}
                    placeholder={SITE_INFO.email}
                    className="flex-1 px-3.5 py-2 text-sm bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveContactGmail()}
                    disabled={gmailSaving}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{gmailSaving ? 'Saving...' : 'Save Gmail'}</span>
                  </button>
                </div>
                {gmailFeedback && (
                  <p className={`text-xs ${gmailIsError ? 'text-red-400' : 'text-accent'}`}>
                    {gmailFeedback}
                  </p>
                )}
              </div>

              {inquiriesLoading ? (
                <div className="luxury-surface rounded-2xl p-8 text-center text-sm text-[#B5AFA2]">
                  Loading messages...
                </div>
              ) : filteredInquiries.length === 0 ? (
                <div className="luxury-surface rounded-2xl p-12 text-center text-sm text-[#B5AFA2]">
                  {inquirySearch ? 'No inquiries match your search.' : 'No contact inquiries yet.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredInquiries.map((item) => (
                    <div
                      key={item.id}
                      className={`luxury-surface rounded-2xl p-6 space-y-3 ${
                        item.read ? 'opacity-80' : 'border-accent/45'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="font-display text-xl font-semibold text-[var(--text-page)]">
                            {item.subject}
                          </span>
                          {!item.read && (
                            <span className="text-xs font-medium text-accent">· Unread</span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-[#B5AFA2] font-mono tabular-nums">
                          <span>{new Date(item.createdAt).toLocaleString()}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleRead(item)}
                            className="inline-flex items-center gap-1 text-accent hover:underline cursor-pointer font-sans"
                          >
                            <MailOpen className="w-3.5 h-3.5" />
                            <span>{item.read ? 'Mark Unread' : 'Mark Read'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteInquiry(item.id)}
                            className="text-zinc-400 hover:text-red-400 cursor-pointer font-sans"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-accent">
                        From: {item.fullName} ({item.email}) ·{' '}
                        {item.emailDelivered ? 'Delivered via Email' : 'Saved in Portal Inbox'}
                      </div>

                      <p className="text-sm leading-relaxed text-[#D5CFC2] whitespace-pre-wrap">
                        {item.message}
                      </p>

                      <a
                        href={buildGmailComposeUrl({
                          to: item.email,
                          subject: `Re: ${item.subject}`,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Reply to {item.email}</span>
                      </a>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SECURITY & ACCOUNT SETTINGS TAB */}
          {activeTab === 'settings' && (() => {
            const newPassStrength = evaluatePasswordStrength(newPassInput);
            const passwordsMatch =
              Boolean(confirmNewPassInput) && newPassInput === confirmNewPassInput;
            const passwordsMismatch =
              Boolean(confirmNewPassInput) && newPassInput !== confirmNewPassInput;

            return (
              <div className="space-y-6">
                <div>
                  <h1 className="font-display text-3xl font-semibold text-[var(--text-page)]">
                    Security &amp; Account Settings
                  </h1>
                  <p className="mt-1 text-sm text-[#B5AFA2]">
                    Update your Admin Portal password, manage account verification, customize
                    quick-access shortcuts, and verify deployment readiness.
                  </p>
                </div>

                {/* Change Password + Account Status Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Dedicated Change Passcode Form */}
                  <div className="lg:col-span-7 luxury-surface rounded-2xl p-6 sm:p-7 space-y-5 border border-accent/30">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-accent/15 border border-accent/35 flex items-center justify-center shrink-0">
                          <KeyRound className="w-4 h-4 text-accent" />
                        </div>
                        <div>
                          <h2 className="font-display text-2xl font-semibold text-[var(--text-page)]">
                            Portal Passcode
                          </h2>
                          <p className="text-xs text-[#B5AFA2]">
                            Change your Admin Portal passcode. Requires your current passcode and
                            saves securely with scrypt hashing in the persistent database.
                          </p>
                        </div>
                      </div>
                    </div>

                    {!isVerifiedOwnerUser(firebaseUser) && (
                      <div className="p-3.5 rounded-xl bg-accent/10 border border-accent/35 text-xs text-[#D5CFC2] space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <span>
                            Verify your Google owner account ({ADMIN_OWNER_EMAIL}) to store passcode
                            updates in Cloud Firestore.
                          </span>
                          <button
                            type="button"
                            onClick={handleGoogleVerify}
                            disabled={googleBusy}
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                          >
                            {googleBusy ? 'Verifying...' : 'Verify Google Owner'}
                          </button>
                        </div>
                        {cloudVerifyFeedback && (
                          <p className="text-[11px] text-accent">{cloudVerifyFeedback}</p>
                        )}
                      </div>
                    )}

                    <form onSubmit={handleChangePasscode} className="space-y-4">
                      <div>
                        <label
                          htmlFor="cur-pass"
                          className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                        >
                          Current Passcode
                        </label>
                        <div className="relative">
                          <input
                            id="cur-pass"
                            type={showCurPass ? 'text' : 'password'}
                            value={currentPassInput}
                            onChange={(e) => setCurrentPassInput(e.target.value)}
                            autoComplete="current-password"
                            placeholder="Enter current admin passcode"
                            className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#080808] border border-accent/35 rounded-lg text-[var(--text-page)] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => setShowCurPass((v) => !v)}
                            aria-label={showCurPass ? 'Hide current passcode' : 'Show current passcode'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#B5AFA2] hover:text-accent cursor-pointer"
                          >
                            {showCurPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="new-pass"
                          className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                        >
                          New Passcode (minimum 8 characters)
                        </label>
                        <div className="relative">
                          <input
                            id="new-pass"
                            type={showNewPass ? 'text' : 'password'}
                            value={newPassInput}
                            onChange={(e) => setNewPassInput(e.target.value)}
                            autoComplete="new-password"
                            placeholder="At least 8 characters"
                            className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#080808] border border-accent/35 rounded-lg text-[var(--text-page)] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPass((v) => !v)}
                            aria-label={showNewPass ? 'Hide new passcode' : 'Show new passcode'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#B5AFA2] hover:text-accent cursor-pointer"
                          >
                            {showNewPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>

                        {/* Live Password Strength Indicator */}
                        <div className="mt-2.5 space-y-1.5">
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4].map((step) => (
                              <div
                                key={step}
                                className={`h-1.5 rounded-full transition-colors ${
                                  newPassStrength.score >= step
                                    ? newPassStrength.barClass
                                    : 'bg-white/10'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className={newPassStrength.textClass}>
                              Strength: {newPassStrength.label}
                            </span>
                            <span className="text-[#B5AFA2]">
                              Use letters, numbers &amp; symbols
                            </span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="confirm-new-pass"
                          className="block text-xs font-medium text-[#D5CFC2] mb-1.5"
                        >
                          Confirm New Passcode
                        </label>
                        <div className="relative">
                          <input
                            id="confirm-new-pass"
                            type={showConfirmNewPass ? 'text' : 'password'}
                            value={confirmNewPassInput}
                            onChange={(e) => setConfirmNewPassInput(e.target.value)}
                            autoComplete="new-password"
                            placeholder="Re-enter new passcode"
                            className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-[#080808] border border-accent/35 rounded-lg text-[var(--text-page)] placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmNewPass((v) => !v)}
                            aria-label={
                              showConfirmNewPass
                                ? 'Hide confirm new passcode'
                                : 'Show confirm new passcode'
                            }
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#B5AFA2] hover:text-accent cursor-pointer"
                          >
                            {showConfirmNewPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {passwordsMatch && (
                          <p className="mt-1.5 text-[11px] text-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Passcodes match</span>
                          </p>
                        )}
                        {passwordsMismatch && (
                          <p className="mt-1.5 text-[11px] text-red-400 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Passcodes do not match</span>
                          </p>
                        )}
                      </div>

                      {passChangeMsg && (
                        <div
                          className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                            passChangeIsError
                              ? 'bg-red-500/10 border-red-400/35 text-red-300'
                              : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                          }`}
                        >
                          {passChangeIsError ? (
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <span>{passChangeMsg}</span>
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
                        <span className="text-[11px] text-[#B5AFA2]">
                          Stored securely using scrypt hashing in persistent cloud database.
                        </span>
                        <button
                          type="submit"
                          disabled={passChangeSubmitting}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>
                            {passChangeSubmitting ? 'Updating Passcode...' : 'Update Passcode'}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Account & Session Summary */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="luxury-surface rounded-2xl p-6 space-y-4">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-5 h-5 text-accent" />
                        <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                          Administrator Account
                        </h2>
                      </div>
                      <ul className="space-y-3 text-xs text-[#D5CFC2]">
                        <li className="flex items-center justify-between gap-3">
                          <span className="text-[#B5AFA2]">Verified Owner</span>
                          <span className="font-mono text-[var(--text-page)] truncate">
                            {firebaseUser?.email || ADMIN_OWNER_EMAIL}
                          </span>
                        </li>
                        <li className="flex items-center justify-between gap-3">
                          <span className="text-[#B5AFA2]">Credential Storage</span>
                          <span className="text-accent font-medium">Persistent Cloud Database</span>
                        </li>
                        <li className="flex items-center justify-between gap-3">
                          <span className="text-[#B5AFA2]">Session Authentication</span>
                          <span className="text-emerald-300 font-medium">
                            Active HttpOnly Session
                          </span>
                        </li>
                      </ul>
                      <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/25 hover:border-accent rounded-lg cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 text-accent" />
                          <span>Sign Out Portal</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleFullSignOut}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Full Google Sign Out</span>
                        </button>
                      </div>
                    </div>

                    <div className="luxury-surface rounded-2xl p-6 space-y-4">
                      <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                        SEO &amp; Delivery Checklist
                      </h2>
                      <ul className="space-y-2.5 text-sm text-[#D5CFC2]">
                        <li className="flex items-center justify-between">
                          <span>Canonical Domain</span>
                          <span className="font-mono text-xs text-accent">
                            hfzfarhangdr.vercel.app
                          </span>
                        </li>
                        <li className="flex items-center justify-between">
                          <span>Outbound Mail Service</span>
                          <span className="font-mono text-xs text-accent">
                            {emailConfigured ? 'Configured' : 'Set RESEND_API_KEY'}
                          </span>
                        </li>
                        <li className="flex items-center justify-between">
                          <span>Sitemap XML</span>
                          <a
                            href="/sitemap.xml"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                          >
                            <span>/sitemap.xml</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </li>
                        <li className="flex items-center justify-between">
                          <span>Robots Policy</span>
                          <a
                            href="/robots.txt"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                          >
                            <span>/robots.txt</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Quick Access Shortcut Customizer */}
                <div className="luxury-surface rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Keyboard className="w-5 h-5 text-accent" />
                      <div>
                        <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                          Quick Access Shortcut
                        </h2>
                        <p className="text-xs text-[#B5AFA2]">
                          Choose the key combination that opens or exits your Admin Portal from
                          anywhere on the site.
                        </p>
                      </div>
                    </div>
                    <div className="font-mono text-xs px-3 py-1.5 rounded-lg bg-[#080808] border border-accent/40 text-accent">
                      Active: {formatAdminShortcut(currentSite.adminShortcut)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-5 space-y-1.5">
                      <span className="block text-xs text-[#D5CFC2]">Record From Keyboard</span>
                      <button
                        type="button"
                        data-shortcut-recorder="true"
                        onClick={() => {
                          setRecordingShortcut(true);
                          setShortcutFeedback(
                            'Press your key combination now (e.g. Ctrl + Shift + K)...',
                          );
                        }}
                        onBlur={() => setRecordingShortcut(false)}
                        onKeyDown={handleShortcutRecorderKeyDown}
                        className={`w-full px-4 py-2.5 text-xs font-mono rounded-lg border text-left transition-colors cursor-pointer ${
                          recordingShortcut
                            ? 'bg-accent/15 border-accent text-[var(--text-page)] ring-2 ring-accent/50'
                            : 'bg-[#080808] border-white/15 hover:border-accent/60 text-zinc-300'
                        }`}
                      >
                        {recordingShortcut
                          ? 'Listening... press Ctrl/Alt + Key (Esc to cancel)'
                          : `Click here & press keys (${formatAdminShortcut(draftShortcut)})`}
                      </button>
                    </div>

                    <div className="md:col-span-4 space-y-1.5">
                      <span className="block text-xs text-[#D5CFC2]">Modifiers</span>
                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            {id: 'ctrl', label: 'Ctrl / Cmd'},
                            {id: 'shift', label: 'Shift'},
                            {id: 'alt', label: 'Alt'},
                          ] as const
                        ).map((mod) => {
                          const active = draftShortcut[mod.id];
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              onClick={() => {
                                setDraftShortcut((prev) => {
                                  const next = {...prev, [mod.id]: !prev[mod.id]};
                                  if (!next.ctrl && !next.alt) {
                                    return prev;
                                  }
                                  return next;
                                });
                              }}
                              className={`px-3 py-2 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-accent text-[#080808] border-accent font-semibold'
                                  : 'bg-[#080808] text-zinc-400 border-white/15 hover:border-white/30'
                              }`}
                            >
                              {mod.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="md:col-span-3 space-y-1.5">
                      <label htmlFor="portal-shortcut-key" className="block text-xs text-[#D5CFC2]">
                        Key (A–Z / 0–9)
                      </label>
                      <input
                        id="portal-shortcut-key"
                        type="text"
                        maxLength={1}
                        value={draftShortcut.key}
                        onChange={(e) => {
                          const ch = e.target.value.trim().toUpperCase();
                          if (!ch || /^[A-Z0-9]$/.test(ch)) {
                            setDraftShortcut((prev) => ({
                              ...prev,
                              key: ch || prev.key,
                            }));
                          }
                        }}
                        className="w-full px-3 py-2 text-sm font-mono uppercase text-center bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>
                  </div>

                  {shortcutFeedback && <p className="text-xs text-accent">{shortcutFeedback}</p>}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <span className="font-mono text-xs text-zinc-400">
                      New shortcut preview:{' '}
                      <span className="text-[var(--text-page)] font-semibold">
                        {formatAdminShortcut(draftShortcut)}
                      </span>
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSaveShortcut(DEFAULT_ADMIN_SHORTCUT)}
                        disabled={saving}
                        className="px-3.5 py-2 text-xs font-medium text-[#B5AFA2] hover:text-[var(--text-page)] bg-[#121212] border border-white/10 rounded-lg cursor-pointer"
                      >
                        Reset Default
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveShortcut(draftShortcut)}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer disabled:opacity-60"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{saving ? 'Saving...' : 'Save Quick Access'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Website Data Backup & Import */}
                <div className="luxury-surface rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <Database className="w-5 h-5 text-accent" />
                      <div>
                        <h2 className="font-display text-xl font-semibold text-[var(--text-page)]">
                          Website Data Backup &amp; Restore
                        </h2>
                        <p className="text-xs text-[#B5AFA2]">
                          Export a complete JSON backup of your website content, links, users, and
                          analytics or restore configuration from JSON.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleExportWebsiteData()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg gold-button cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download JSON Backup</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="portal-data-import"
                      className="block text-xs font-medium text-[#D5CFC2]"
                    >
                      Import Website Configuration JSON
                    </label>
                    <textarea
                      id="portal-data-import"
                      rows={4}
                      value={dataImportText}
                      onChange={(e) => setDataImportText(e.target.value)}
                      placeholder="Paste exported JSON backup here to restore site settings and content..."
                      className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#080808] border border-white/15 rounded-lg text-[var(--text-page)] focus:outline-none focus:ring-2 focus:ring-accent"
                    />
                  </div>

                  {dataFeedback && (
                    <div
                      className={`p-3 rounded-lg border text-xs ${
                        dataIsError
                          ? 'bg-red-500/10 border-red-400/35 text-red-300'
                          : 'bg-emerald-500/10 border-emerald-400/35 text-emerald-300'
                      }`}
                    >
                      {dataFeedback}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!dataImportText.trim()}
                      onClick={() => void handleImportWebsiteData()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[var(--text-page)] bg-[#121212] border border-accent/30 hover:border-accent rounded-lg cursor-pointer disabled:opacity-40"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import &amp; Publish JSON</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      </div>
    </div>
  );
}
