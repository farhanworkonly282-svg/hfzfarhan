import crypto from 'crypto';
import express from 'express';
import type {Express, NextFunction, Request, RequestHandler, Response} from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {fileURLToPath} from 'url';

const IS_VERCEL = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.AWS_LAMBDA_FUNCTION_NAME,
);
const ADMIN_OWNER_EMAIL = 'farhanworkonly282@gmail.com';
const DEFAULT_RECIPIENT_EMAILS = ['farhanart282@gmail.com', 'farhanworkonly282@gmail.com'];
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  const candidates: string[] = [path.resolve(process.cwd(), 'firebase-applet-config.json')];
  try {
    const currentFile =
      typeof import.meta !== 'undefined' && typeof import.meta.url === 'string'
        ? fileURLToPath(import.meta.url)
        : '';
    if (currentFile) {
      candidates.push(path.resolve(path.dirname(currentFile), '..', 'firebase-applet-config.json'));
    }
  } catch {
    // Ignore non-URL module contexts
  }

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        return JSON.parse(fs.readFileSync(candidate, 'utf8')) as FirebaseAppletConfig;
      }
    } catch {
      // Try next candidate
    }
  }
  return {};
}

const loadedFirebaseConfig = loadFirebaseAppletConfig();
const FIREBASE_PROJECT_ID =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  loadedFirebaseConfig.projectId ||
  'gen-lang-client-0101644706';
const FIRESTORE_DB_ID =
  process.env.FIRESTORE_DATABASE_ID?.trim() ||
  loadedFirebaseConfig.firestoreDatabaseId ||
  'ai-studio-farhanpersonalwe-cd070979-f69b-44ec-b56a-9e54136865a3';
const FIRESTORE_DOC_ROOT = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DB_ID}/documents`;
const FIRESTORE_DB_PREFIX = `projects/${FIREBASE_PROJECT_ID}/databases/${FIRESTORE_DB_ID}/documents`;

const SESSION_COOKIE_NAME = 'admin_session';
const runtimeSessionSecret = crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();

// Rate limit buckets (per IP)
const contactRateBuckets = new Map<string, {count: number; resetAt: number}>();
const authRateBuckets = new Map<string, {count: number; resetAt: number}>();
const translateRateBuckets = new Map<string, {count: number; resetAt: number}>();

interface StoredAuthRecord {
  salt: string;
  hash: string;
  tokenVersion?: number;
  envDigest?: string;
  createdAt: string;
  updatedAt?: string;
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

interface ActivityLogEntry {
  id: string;
  type: 'auth' | 'content' | 'media' | 'users' | 'settings' | 'visitor';
  action: string;
  detail: string;
  createdAt: string;
}

interface StoredAnalyticsData {
  totalViews: number;
  dailyViews: Record<string, number>;
  eventCounts: Record<string, number>;
  topTargets: Record<string, number>;
  activityLog: ActivityLogEntry[];
}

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

interface StoredSiteLock {
  enabled: boolean;
  title: string;
  message: string;
  passcodeHash?: string;
  passcodeSalt?: string;
}

interface StoredCustomLink {
  id: string;
  title: string;
  subtitle: string;
  handle: string;
  url: string;
  description: string;
  actionLabel: string;
  icon: string;
  enabled: boolean;
}

interface StoredSiteFeatures {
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

interface StoredCalligraphyWork {
  id: string;
  title: string;
  arabicPhrase: string;
  translation: string;
  style: string;
  medium: string;
  year: string;
  dimensions: string;
  imageUrl: string;
  description: string;
}

interface StoredSiteOverrides {
  videoSlots?: Array<{
    id: string;
    slotLabel: string;
    category: string;
    title: string;
    youtubeUrl: string;
    customThumbnail?: string;
    description: string;
  }>;
  calligraphyWorks?: StoredCalligraphyWork[];
  heroIntro?: string;
  heroSubtitle?: string;
  locationText?: string;
  publicEmail?: string;
  missionStatement?: string;
  aboutParagraphs?: string[];
  publicName?: string;
  profilePortrait?: string;
  aboutArtImage?: string;
  missionQuranImage?: string;
  youtubeUrl?: string;
  youtubeHandle?: string;
  instagramUrl?: string;
  instagramHandle?: string;
  customLinks?: StoredCustomLink[];
  themeId?: string;
  siteLock?: StoredSiteLock;
  features?: StoredSiteFeatures;
  adminShortcut?: {
    ctrl: boolean;
    shift: boolean;
    alt: boolean;
    key: string;
  };
}

interface AdminVaultRecord {
  setupComplete: boolean;
  passcodeSalt: string;
  passcodeHash: string;
  tokenVersion: number;
  ownerEmail: string;
  createdAt?: string;
  updatedAt?: string;
}

const PORTRAIT_MIME_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

const VALID_CATEGORIES = new Set([
  "Qur'anic Excerpts",
  'Hadith Excerpts',
  'Islamic Reminders',
  'YouTube Shorts',
]);

const VALID_THEMES = new Set([
  'gold-obsidian',
  'silver-black',
  'emerald-obsidian',
  'bronze-obsidian',
]);

const VALID_CALLIGRAPHY_STYLES = new Set([
  'Thuluth',
  'Diwani',
  'Kufic',
  'Naskh',
  'Sunbuli',
]);

const VALID_LINK_ICONS = new Set([
  'globe',
  'youtube',
  'instagram',
  'send',
  'message',
  'book',
  'share',
  'link',
]);

// --- Firestore REST helpers (authorized via caller's verified Firebase ID token) ---
type FirestoreValue =
  | {nullValue: null}
  | {booleanValue: boolean}
  | {integerValue: string}
  | {doubleValue: number}
  | {timestampValue: string}
  | {stringValue: string}
  | {arrayValue: {values?: FirestoreValue[]}}
  | {mapValue: {fields?: Record<string, FirestoreValue>}};

function toFirestoreValue(val: unknown): FirestoreValue {
  if (val === null || val === undefined) return {nullValue: null};
  if (typeof val === 'boolean') return {booleanValue: val};
  if (typeof val === 'number') {
    return Number.isInteger(val) ? {integerValue: String(val)} : {doubleValue: val};
  }
  if (typeof val === 'string') return {stringValue: val};
  if (Array.isArray(val)) {
    return {arrayValue: {values: val.map((item) => toFirestoreValue(item))}};
  }
  if (typeof val === 'object') {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return {mapValue: {fields}};
  }
  return {stringValue: String(val)};
}

function fromFirestoreValue(val: FirestoreValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('stringValue' in val) return val.stringValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map((item) => fromFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc(json: unknown): Record<string, unknown> | null {
  if (!json || typeof json !== 'object') return null;
  const fields = (json as {fields?: Record<string, FirestoreValue>}).fields;
  if (!fields || typeof fields !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

async function firestoreGet(
  docPath: string,
  idToken?: string,
): Promise<{exists: boolean; data: Record<string, unknown> | null}> {
  const headers: Record<string, string> = {};
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }
  const res = await fetch(`${FIRESTORE_DOC_ROOT}/${docPath}`, {
    method: 'GET',
    headers,
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) {
    return {exists: false, data: null};
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore read error (${res.status}): ${text.slice(0, 180)}`);
  }
  const json = await res.json();
  return {exists: true, data: decodeFirestoreDoc(json)};
}

interface FirestoreCommitWrite {
  docPath: string;
  fields: Record<string, unknown>;
  updateMask?: string[];
  serverTimestampFields?: string[];
  existsPrecondition?: boolean;
}

async function firestoreCommit(
  writes: FirestoreCommitWrite[],
  idToken?: string,
): Promise<void> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (idToken) {
    headers.Authorization = `Bearer ${idToken}`;
  }

  const formattedWrites = writes.map((w) => {
    const fields: Record<string, FirestoreValue> = {};
    for (const [k, v] of Object.entries(w.fields)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    const writeObj: Record<string, unknown> = {
      update: {
        name: `${FIRESTORE_DB_PREFIX}/${w.docPath}`,
        fields,
      },
    };
    if (w.updateMask && w.updateMask.length > 0) {
      writeObj.updateMask = {fieldPaths: w.updateMask};
    }
    if (typeof w.existsPrecondition === 'boolean') {
      writeObj.currentDocument = {exists: w.existsPrecondition};
    }
    if (w.serverTimestampFields && w.serverTimestampFields.length > 0) {
      writeObj.updateTransforms = w.serverTimestampFields.map((fieldPath) => ({
        fieldPath,
        setToServerValue: 'REQUEST_TIME',
      }));
    }
    return writeObj;
  });

  const res = await fetch(`${FIRESTORE_DOC_ROOT}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({writes: formattedWrites}),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore write error (${res.status}): ${text.slice(0, 220)}`);
  }
}

async function firestoreDelete(docPath: string, idToken: string): Promise<void> {
  const res = await fetch(`${FIRESTORE_DOC_ROOT}/${docPath}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => '');
    throw new Error(`Firestore delete error (${res.status}): ${text.slice(0, 180)}`);
  }
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let cachedFirebaseCerts: {certs: Record<string, string>; expiresAt: number} | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedFirebaseCerts && now < cachedFirebaseCerts.expiresAt) {
    return cachedFirebaseCerts.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL, {
    method: 'GET',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    if (cachedFirebaseCerts) return cachedFirebaseCerts.certs;
    throw new Error(`Failed to fetch Firebase public keys (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Number(maxAgeMatch[1])) : 3600;
  cachedFirebaseCerts = {
    certs,
    expiresAt: now + maxAgeSec * 1000,
  };
  return certs;
}

async function verifyAdminIdToken(
  rawToken: unknown,
): Promise<{uid: string; email: string; authTime: number} | null> {
  if (typeof rawToken !== 'string' || !rawToken.trim()) return null;
  const token = rawToken.trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      auth_time?: number;
      email?: string;
      email_verified?: boolean;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    if (!payload.email_verified || typeof payload.email !== 'string') {
      return null;
    }
    if (payload.email.toLowerCase() !== ADMIN_OWNER_EMAIL) {
      return null;
    }

    const certs = await getFirebasePublicCerts();
    const pem = certs[header.kid];
    if (!pem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const signatureValid = verifier.verify(pem, Buffer.from(parts[2], 'base64url'));
    if (!signatureValid) return null;

    return {
      uid: payload.sub,
      email: payload.email.toLowerCase(),
      authTime: typeof payload.auth_time === 'number' ? payload.auth_time : 0,
    };
  } catch {
    return null;
  }
}

function resolveWritableDataDir(preferredDir: string): string {
  const fallbackDir = path.join(os.tmpdir(), 'farhan-portal-data');
  try {
    if (!fs.existsSync(preferredDir)) {
      fs.mkdirSync(preferredDir, {recursive: true});
    }
    fs.accessSync(preferredDir, fs.constants.W_OK);
    return preferredDir;
  } catch {
    try {
      if (!fs.existsSync(fallbackDir)) {
        fs.mkdirSync(fallbackDir, {recursive: true});
      }
    } catch {
      // Non-fatal fallback
    }
    return fallbackDir;
  }
}

function resolveStoragePaths(explicitDataDir?: string) {
  const preferredDir = explicitDataDir
    ? path.resolve(explicitDataDir)
    : IS_VERCEL
      ? path.join(os.tmpdir(), 'farhan-portal-data')
      : path.resolve(process.cwd(), '.data');
  const dataDir = resolveWritableDataDir(preferredDir);

  const resolveFile = (fileName: string): string => {
    const resolved = path.resolve(dataDir, fileName);
    if (!resolved.startsWith(dataDir + path.sep)) {
      throw new Error('Invalid data file path');
    }
    return resolved;
  };

  return {
    dataDir,
    uploadsDir: path.resolve(dataDir, 'uploads'),
    authFile: resolveFile('admin-auth.json'),
    siteFile: resolveFile('site-data.json'),
    inquiriesFile: resolveFile('inquiries.json'),
    usersFile: resolveFile('users.json'),
    analyticsFile: resolveFile('analytics.json'),
  };
}

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, {recursive: true});
  }
}

function safeEnsureDir(dirPath: string): boolean {
  try {
    ensureDir(dirPath);
    return true;
  } catch {
    return false;
  }
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFile(dataDir: string, filePath: string, data: unknown): void {
  ensureDir(dataDir);
  const tempPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempPath, filePath);
}

function safeWriteJsonFile(dataDir: string, filePath: string, data: unknown): boolean {
  try {
    writeJsonFile(dataDir, filePath, data);
    return true;
  } catch {
    return false;
  }
}

function isRateLimited(
  buckets: Map<string, {count: number; resetAt: number}>,
  ip: string,
  maxRequests: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const existing = buckets.get(ip);
  if (!existing || now > existing.resetAt) {
    buckets.set(ip, {count: 1, resetAt: now + windowMs});
    return false;
  }
  if (existing.count >= maxRequests) {
    return true;
  }
  existing.count += 1;
  return false;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(rawVal);
    } catch {
      cookies[name] = rawVal;
    }
  }
  return cookies;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  return IS_VERCEL;
}

function buildSessionCookieHeader(req: Request, value: string, maxAgeSeconds: number): string {
  const encoded = encodeURIComponent(value);
  const base = `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly`;
  if (isHttpsRequest(req)) {
    return `${base}; Secure; SameSite=None; Partitioned`;
  }
  return `${base}; SameSite=Lax`;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  res.setHeader(
    'Set-Cookie',
    buildSessionCookieHeader(req, token, Math.floor(SESSION_TTL_MS / 1000)),
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  res.setHeader('Set-Cookie', buildSessionCookieHeader(req, '', 0));
}

function extractSessionToken(req: Request): {token: string; source: 'bearer' | 'cookie'} | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const raw = authHeader.slice('Bearer '.length).trim();
    if (raw) return {token: raw, source: 'bearer'};
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return {token: cookieToken.trim(), source: 'cookie'};
  }
  return null;
}

function isCsrfSafeForCookieMutation(req: Request): boolean {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return true;
  }
  const xrw = req.headers['x-requested-with'];
  if (typeof xrw === 'string' && xrw.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const origin = req.headers.origin;
  const hostHeader =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : '') || (typeof req.headers.host === 'string' ? req.headers.host.trim() : '');
  if (typeof origin === 'string' && hostHeader) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (originHost === hostHeader.toLowerCase()) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function getSessionSigningKey(authFile: string, privateVaultHash?: string): string {
  const explicit = process.env.ADMIN_SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    return crypto.createHmac('sha256', 'farhan-session-key-v1').update(envPass).digest('hex');
  }
  if (privateVaultHash) {
    return crypto
      .createHmac('sha256', 'farhan-session-key-v1')
      .update(privateVaultHash)
      .digest('hex');
  }
  const storedAuth = readJsonFile<StoredAuthRecord | null>(authFile, null);
  if (storedAuth?.hash) {
    return crypto
      .createHmac('sha256', 'farhan-session-key-v1')
      .update(storedAuth.hash)
      .digest('hex');
  }
  return runtimeSessionSecret;
}

interface VerifiedSessionClaims {
  jti: string;
  tv: number;
  uid?: string;
}

function createSessionToken(
  authFile: string,
  tokenVersion = 1,
  uid?: string,
  privateVaultHash?: string,
): string {
  const payload = {
    exp: Date.now() + SESSION_TTL_MS,
    jti: crypto.randomBytes(16).toString('hex'),
    tv: tokenVersion,
    ...(uid ? {uid} : {}),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', getSessionSigningKey(authFile, privateVaultHash))
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sigB64}`;
}

function verifyRawSessionToken(
  token: string | undefined | null,
  authFile: string,
  privateVaultHash?: string,
): VerifiedSessionClaims | null {
  if (!token) return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSigningKey(authFile, privateVaultHash))
    .update(payloadB64)
    .digest('base64url');

  const actualBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      exp?: number;
      jti?: string;
      tv?: number;
      uid?: string;
    };
    if (typeof parsed.exp !== 'number' || typeof parsed.jti !== 'string') return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return {
      jti: parsed.jti,
      tv: typeof parsed.tv === 'number' ? parsed.tv : 1,
      uid: typeof parsed.uid === 'string' ? parsed.uid : undefined,
    };
  } catch {
    return null;
  }
}

function hashPasscode(passcode: string, salt?: string): {salt: string; hash: string} {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, usedSalt, 64).toString('hex');
  return {salt: usedSalt, hash: derived};
}

function hashEnvDigest(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input).digest();
  const envDigest = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(inputDigest, envDigest);
}

function getEffectiveLocalAuth(authFile: string, envPasscode: string): StoredAuthRecord | null {
  const stored = readJsonFile<StoredAuthRecord | null>(authFile, null);
  if (!stored || !stored.salt || !stored.hash) return null;
  if (envPasscode) {
    const currentDigest = hashEnvDigest(envPasscode);
    if (!stored.envDigest || stored.envDigest !== currentDigest) {
      return null;
    }
  }
  return stored;
}

function getDefaultPermissionsForRole(role: AdminUserRole): ManagedPermissions {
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

function getManagedUsers(usersFile: string, dataDir: string): ManagedUserRecord[] {
  const existing = readJsonFile<ManagedUserRecord[] | null>(usersFile, null);
  if (Array.isArray(existing) && existing.length > 0) {
    return existing;
  }
  const now = new Date().toISOString();
  const initial: ManagedUserRecord[] = [
    {
      id: 'usr_primary_admin',
      name: 'Hafiz Muhamed Farhan',
      email: ADMIN_OWNER_EMAIL,
      role: 'admin',
      status: 'active',
      permissions: getDefaultPermissionsForRole('admin'),
      isPrimary: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
  safeWriteJsonFile(dataDir, usersFile, initial);
  return initial;
}

function readAnalytics(analyticsFile: string): StoredAnalyticsData {
  const fallback: StoredAnalyticsData = {
    totalViews: 0,
    dailyViews: {},
    eventCounts: {},
    topTargets: {},
    activityLog: [],
  };
  const loaded = readJsonFile<Partial<StoredAnalyticsData> | null>(analyticsFile, null);
  if (!loaded || typeof loaded !== 'object') return fallback;
  return {
    totalViews: typeof loaded.totalViews === 'number' ? loaded.totalViews : 0,
    dailyViews: loaded.dailyViews && typeof loaded.dailyViews === 'object' ? loaded.dailyViews : {},
    eventCounts: loaded.eventCounts && typeof loaded.eventCounts === 'object' ? loaded.eventCounts : {},
    topTargets: loaded.topTargets && typeof loaded.topTargets === 'object' ? loaded.topTargets : {},
    activityLog: Array.isArray(loaded.activityLog) ? loaded.activityLog : [],
  };
}

function appendActivityLog(
  dataDir: string,
  analyticsFile: string,
  entry: Omit<ActivityLogEntry, 'id' | 'createdAt'>,
): void {
  try {
    const data = readAnalytics(analyticsFile);
    data.activityLog.unshift({
      id: `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      ...entry,
      createdAt: new Date().toISOString(),
    });
    data.activityLog = data.activityLog.slice(0, 80);
    writeJsonFile(dataDir, analyticsFile, data);
  } catch {
    // Non-fatal on ephemeral filesystems
  }
}

function verifyStoredPasscode(input: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  const {hash} = hashPasscode(input, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

function sanitizeMediaUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    (trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/api/uploads/') ||
      trimmed.startsWith('/src/assets/')) &&
    !trimmed.includes('..')
  ) {
    return trimmed.slice(0, 320);
  }
  return sanitizeHttpUrl(trimmed);
}

function detectImageExtension(buf: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'png';
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function toPublicSiteData(stored: StoredSiteOverrides) {
  const {siteLock, ...rest} = stored;
  return {
    ...rest,
    siteLock: siteLock
      ? {
          enabled: Boolean(siteLock.enabled),
          title: siteLock.title,
          message: siteLock.message,
          hasPasscode: Boolean(siteLock.passcodeHash && siteLock.passcodeSalt),
        }
      : undefined,
  };
}

function extractAdminVault(doc: Record<string, unknown> | null): AdminVaultRecord | null {
  if (!doc) return null;
  if (
    doc.setupComplete === true &&
    typeof doc.passcodeSalt === 'string' &&
    typeof doc.passcodeHash === 'string'
  ) {
    return {
      setupComplete: true,
      passcodeSalt: doc.passcodeSalt,
      passcodeHash: doc.passcodeHash,
      tokenVersion: typeof doc.tokenVersion === 'number' ? doc.tokenVersion : 1,
      ownerEmail: typeof doc.ownerEmail === 'string' ? doc.ownerEmail : ADMIN_OWNER_EMAIL,
      createdAt: typeof doc.createdAt === 'string' ? doc.createdAt : undefined,
      updatedAt: typeof doc.updatedAt === 'string' ? doc.updatedAt : undefined,
    };
  }
  return null;
}

const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void): RequestHandler =>
  (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

export function createApiApp(options: {dataDir?: string} = {}): Express {
  const paths = resolveStoragePaths(options.dataDir);
  const app = express();
  app.set('trust proxy', true);

  const requireAdmin: RequestHandler = asyncHandler(async (req, res, next) => {
    const extracted = extractSessionToken(req);
    if (!extracted) {
      res.status(401).json({error: 'Admin authentication required.'});
      return;
    }

    if (extracted.source === 'cookie' && !isCsrfSafeForCookieMutation(req)) {
      res.status(403).json({error: 'Invalid request origin for cookie-authenticated session.'});
      return;
    }

    const headerIdToken =
      typeof req.headers['x-firebase-token'] === 'string' ? req.headers['x-firebase-token'].trim() : '';
    const bodyObj =
      req.body && typeof req.body === 'object' && !Array.isArray(req.body)
        ? (req.body as Record<string, unknown>)
        : undefined;
    const bodyIdToken = typeof bodyObj?.idToken === 'string' ? bodyObj.idToken.trim() : '';
    const effectiveIdToken = headerIdToken || bodyIdToken;

    let vaultHash: string | undefined;
    let vaultVersion: number | undefined;

    if (effectiveIdToken) {
      const adminUser = await verifyAdminIdToken(effectiveIdToken);
      if (!adminUser) {
        res.status(401).json({error: 'Owner Google verification expired. Please re-verify and try again.'});
        return;
      }
      try {
        const vaultRes = await firestoreGet('admin_vault/credentials', effectiveIdToken);
        const vault = extractAdminVault(vaultRes.data);
        if (vault) {
          vaultHash = vault.passcodeHash;
          vaultVersion = vault.tokenVersion;
        }
      } catch {
        // Proceed with env/fallback signing key if vault read fails transiently
      }
    }

    const localAuth = readJsonFile<StoredAuthRecord | null>(paths.authFile, null);
    const effectiveVersion =
      typeof vaultVersion === 'number'
        ? Math.max(vaultVersion, localAuth?.tokenVersion || 1)
        : localAuth?.tokenVersion || 1;

    const claims = verifyRawSessionToken(extracted.token, paths.authFile, vaultHash);
    if (!claims) {
      res.status(401).json({error: 'Admin authentication required.'});
      return;
    }
    if (claims.tv < effectiveVersion) {
      clearSessionCookie(req, res);
      res.status(401).json({error: 'Session invalidated after password update. Please sign in again.'});
      return;
    }

    (req as Request & {adminClaims?: VerifiedSessionClaims}).adminClaims = claims;
    next();
  });

  // Handle pre-parsed serverless bodies (e.g. Vercel Node adapters) before express.json()
  app.use((req, _res, next) => {
    const reqWithFlag = req as Request & {_body?: boolean};
    if (req.body !== undefined && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      reqWithFlag._body = true;
    } else if (typeof req.body === 'string' && req.body.trim().startsWith('{')) {
      try {
        req.body = JSON.parse(req.body);
        reqWithFlag._body = true;
      } catch {
        // Leave for express.json to handle/reject
      }
    }
    next();
  });

  // Upload portrait photo (Admin only, mounted before global 64kb JSON parser)
  app.post(
    '/api/admin/upload-portrait',
    express.json({limit: '6mb'}),
    requireAdmin,
    (req, res) => {
      const body = req.body as Record<string, unknown> | undefined;
      const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : '';
      const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({error: 'Please upload a valid PNG, JPEG, or WebP image.'});
        return;
      }

      const buf = Buffer.from(match[2], 'base64');
      if (buf.length === 0 || buf.length > 4 * 1024 * 1024) {
        res.status(400).json({error: 'Image file must be under 4 MB.'});
        return;
      }

      const detectedExt = detectImageExtension(buf);
      if (!detectedExt) {
        res.status(400).json({error: 'Unrecognized image file header. Use PNG, JPEG, or WebP.'});
        return;
      }

      ensureDir(paths.uploadsDir);

      const fileName = `portrait-${Date.now()}-${crypto.randomBytes(8).toString('hex')}.${detectedExt}`;
      const targetPath = path.resolve(paths.uploadsDir, fileName);
      if (!targetPath.startsWith(paths.uploadsDir + path.sep)) {
        res.status(400).json({error: 'Invalid upload destination.'});
        return;
      }

      const tempPath = `${targetPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tempPath, buf);
      fs.renameSync(tempPath, targetPath);

      appendActivityLog(paths.dataDir, paths.analyticsFile, {
        type: 'media',
        action: 'Uploaded image file',
        detail: `${fileName} (${Math.max(1, Math.round(buf.length / 1024))} KB)`,
      });

      res.json({url: `/api/uploads/${fileName}`, filename: fileName, sizeBytes: buf.length});
    },
  );

  app.use(express.json({limit: '64kb'}));

  app.get(
    '/api/health',
    asyncHandler(async (_req, res) => {
      let firestoreReachable = false;
      try {
        await firestoreGet('public_meta/admin_status');
        firestoreReachable = true;
      } catch {
        firestoreReachable = false;
      }
      res.json({
        ok: true,
        envConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
        firestoreConfigured: Boolean(FIREBASE_PROJECT_ID && FIRESTORE_DB_ID),
        firestoreReachable,
        vercelRuntime: IS_VERCEL,
      });
    }),
  );

  // Public site overrides: read persistent Firestore site_config/main first, fallback to local file
  app.get('/api/site-data', asyncHandler(async (_req, res) => {
    try {
      const remote = await firestoreGet('site_config/main');
      if (remote.exists && remote.data) {
        const localStored = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
        const merged = {
          ...toPublicSiteData(localStored),
          ...(remote.data as Record<string, unknown>),
        };
        delete (merged as Record<string, unknown>).updatedAt;
        res.json(merged);
        return;
      }
    } catch {
      // Fallback to local stored file if Firestore read fails
    }

    const stored = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
    res.json(toPublicSiteData(stored));
  }));

  // Verify visitor unlock passcode when Website Lock is enabled with a passcode
  app.post('/api/site-unlock', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(authRateBuckets, clientIp, 15, 10 * 60 * 1000)) {
      res.status(429).json({ok: false, error: 'Too many attempts. Please wait a few minutes.'});
      return;
    }

    const stored = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
    const lock = stored.siteLock;
    const envLockPass = process.env.SITE_LOCK_PASSCODE?.trim() || '';
    const body = req.body as Record<string, unknown> | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    if (!passcode) {
      res.status(400).json({ok: false, error: 'Please enter the access passcode.'});
      return;
    }

    if (envLockPass && verifyEnvPasscode(passcode, envLockPass)) {
      res.json({ok: true});
      return;
    }

    if (!lock?.enabled || !lock.passcodeHash || !lock.passcodeSalt) {
      res.status(400).json({ok: false, error: 'Visitor passcode unlock is not enabled.'});
      return;
    }

    const valid = verifyStoredPasscode(passcode, lock.passcodeSalt, lock.passcodeHash);
    if (!valid) {
      res.status(401).json({ok: false, error: 'Incorrect access passcode.'});
      return;
    }

    res.json({ok: true});
  });

  // Serve uploaded portrait images with strict filename & directory confinement
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const match = filename.match(/^portrait-\d+-[a-f0-9]{16}\.(png|jpg|webp)$/);
    if (!match) {
      res.status(404).end();
      return;
    }
    const ext = match[1];
    const resolved = path.resolve(paths.uploadsDir, filename);
    if (!resolved.startsWith(paths.uploadsDir + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', PORTRAIT_MIME_TYPES[ext] || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // On-demand world language translation (rate-limited & disk-cached)
  app.post('/api/translate', asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(translateRateBuckets, clientIp, 20, 10 * 60 * 1000)) {
      res
        .status(429)
        .json({ok: false, error: 'Too many translation requests. Please wait a moment.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const rawLang = typeof body?.targetLang === 'string' ? body.targetLang.trim() : '';
    if (!/^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(rawLang) || rawLang === 'en') {
      res.status(400).json({ok: false, error: 'Invalid target language code.'});
      return;
    }

    const cacheDir = path.resolve(paths.dataDir, 'i18n-cache');
    const cacheFile = path.resolve(cacheDir, `${rawLang}.json`);
    if (!cacheFile.startsWith(cacheDir + path.sep)) {
      res.status(400).json({ok: false, error: 'Invalid cache path.'});
      return;
    }

    const rawStrings = body?.strings;
    if (!rawStrings || typeof rawStrings !== 'object' || Array.isArray(rawStrings)) {
      res.status(400).json({ok: false, error: 'Translation strings map required.'});
      return;
    }

    const entries = Object.entries(rawStrings as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .slice(0, 220)
      .map(([k, v]) => [k, v.slice(0, 700)] as [string, string]);

    const cached = readJsonFile<Record<string, string> | null>(cacheFile, null);
    if (cached && entries.length > 0 && entries.every(([k]) => typeof cached[k] === 'string')) {
      res.json({ok: true, cached: true, translated: cached});
      return;
    }

    const protectTokens = (text: string): string =>
      text
        .replace(/farhanart282@gmail\.com/gi, '[EMAIL0]')
        .replace(/@depthsofislam/gi, '[YT0]')
        .replace(/@farha_n_7143/gi, '[IG0]');

    const restoreTokens = (text: string): string =>
      text
        .replace(/\[EMAIL0\]/gi, 'farhanart282@gmail.com')
        .replace(/\[YT0\]/gi, '@depthsofislam')
        .replace(/\[IG0\]/gi, '@farha_n_7143');

    const translated: Record<string, string> = {};
    let successes = 0;
    const concurrency = 6;

    const translateSingle = async (key: string, text: string) => {
      if (
        /^\d{2}\.?$/.test(text.trim()) ||
        text.trim() === 'YouTube' ||
        text.trim() === 'Instagram'
      ) {
        translated[key] = text;
        successes += 1;
        return;
      }

      try {
        const masked = protectTokens(text);
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(masked)}&langpair=en|${encodeURIComponent(rawLang)}`;
        const response = await fetch(url, {signal: AbortSignal.timeout(7000)});
        if (!response.ok) return;
        const payload = (await response.json()) as {
          responseStatus?: number;
          responseData?: {translatedText?: string};
        };
        const output = payload?.responseData?.translatedText;
        if (payload?.responseStatus === 200 && typeof output === 'string' && output.trim()) {
          translated[key] = restoreTokens(output.trim());
          successes += 1;
        }
      } catch {
        // Skip failed entry; threshold checked below
      }
    };

    for (let i = 0; i < entries.length; i += concurrency) {
      const batch = entries.slice(i, i + concurrency);
      await Promise.all(batch.map(([k, v]) => translateSingle(k, v)));
    }

    if (successes < Math.floor(entries.length * 0.6)) {
      res.status(502).json({
        ok: false,
        error:
          'Live translation service is temporarily unreachable. Please try one of the 14 built-in languages.',
      });
      return;
    }

    safeEnsureDir(cacheDir);
    safeWriteJsonFile(cacheDir, cacheFile, translated);
    res.json({ok: true, cached: false, translated});
  }));

  // Persistent Admin Setup & Auth Status (source of truth: Firestore public_meta/admin_status + ADMIN_PASSCODE env)
  app.get('/api/admin/status', asyncHandler(async (req, res) => {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const emailConfigured = Boolean(
      process.env.RESEND_API_KEY?.trim() || process.env.FORMSPREE_ENDPOINT?.trim(),
    );

    let dbSetupComplete = false;
    let dbChecked = false;
    try {
      const remoteStatus = await firestoreGet('public_meta/admin_status');
      dbChecked = true;
      dbSetupComplete = remoteStatus.exists && remoteStatus.data?.setupComplete === true;
    } catch {
      dbChecked = false;
    }

    if (!dbChecked && !envPasscode) {
      res.status(503).json({
        error: 'Unable to verify persistent database setup state right now. Please retry.',
      });
      return;
    }

    const headerIdToken =
      typeof req.headers['x-firebase-token'] === 'string' ? req.headers['x-firebase-token'].trim() : '';
    let vaultHash: string | undefined;
    let vaultVersion: number | undefined;
    let idValid = true;
    if (headerIdToken) {
      const adminUser = await verifyAdminIdToken(headerIdToken);
      if (!adminUser) {
        idValid = false;
      } else {
        try {
          const vaultRes = await firestoreGet('admin_vault/credentials', headerIdToken);
          const vault = extractAdminVault(vaultRes.data);
          if (vault) {
            vaultHash = vault.passcodeHash;
            vaultVersion = vault.tokenVersion;
          }
        } catch {
          // Keep current status
        }
      }
    }

    const localAuth = readJsonFile<StoredAuthRecord | null>(paths.authFile, null);
    const activeVersion =
      typeof vaultVersion === 'number'
        ? Math.max(vaultVersion, localAuth?.tokenVersion || 1)
        : localAuth?.tokenVersion || 1;

    const extracted = extractSessionToken(req);
    const hasVerificationMaterial = Boolean(envPasscode || localAuth?.hash || headerIdToken);
    const claims =
      idValid && extracted && hasVerificationMaterial
        ? verifyRawSessionToken(extracted.token, paths.authFile, vaultHash)
        : null;
    const authenticated =
      Boolean(claims) && claims !== null && claims.tv >= activeVersion;

    if (extracted && !authenticated && hasVerificationMaterial) {
      clearSessionCookie(req, res);
    }

    const serverAuthReady = Boolean(envPasscode || localAuth?.hash);
    const passwordConfigured = Boolean(serverAuthReady || dbSetupComplete);

    res.json({
      envConfigured: Boolean(envPasscode),
      serverAuthReady,
      dbSetupComplete,
      passwordConfigured,
      needsSetup: !passwordConfigured,
      authenticated,
      emailConfigured,
      vercelEphemeral: false,
    });
  }));

  // One-time initial Admin setup (persists passcode hash + setupComplete=true in Firestore permanently)
  app.post('/api/admin/bootstrap', asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(authRateBuckets, clientIp, 10, 10 * 60 * 1000)) {
      res.status(429).json({error: 'Too many attempts. Please wait a few minutes.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    const confirmPasscode = typeof body?.confirmPasscode === 'string' ? body.confirmPasscode : '';

    const adminUser = await verifyAdminIdToken(idToken);
    if (!adminUser) {
      res.status(401).json({
        error: `Please verify the authorized Google owner account (${ADMIN_OWNER_EMAIL}) first.`,
      });
      return;
    }

    try {
      const existingStatus = await firestoreGet('public_meta/admin_status', idToken);
      const existingVault = await firestoreGet('admin_vault/credentials', idToken);
      if (existingStatus.exists || existingVault.exists) {
        res.status(403).json({
          error: 'Admin Portal has already been claimed. Please use Admin Sign In.',
        });
        return;
      }
    } catch {
      res.status(503).json({error: 'Database check failed while verifying setup status. Please retry.'});
      return;
    }

    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({error: 'Admin passcode must be at least 8 characters.'});
      return;
    }
    if (confirmPasscode && passcode !== confirmPasscode) {
      res.status(400).json({error: 'Passcode confirmation does not match.'});
      return;
    }

    const {salt, hash} = hashPasscode(passcode);
    try {
      await firestoreCommit(
        [
          {
            docPath: 'admin_vault/credentials',
            existsPrecondition: false,
            fields: {
              setupComplete: true,
              passcodeSalt: salt,
              passcodeHash: hash,
              tokenVersion: 1,
              ownerEmail: adminUser.email,
            },
            serverTimestampFields: ['createdAt', 'updatedAt'],
          },
          {
            docPath: 'public_meta/admin_status',
            existsPrecondition: false,
            fields: {
              setupComplete: true,
            },
            serverTimestampFields: ['updatedAt'],
          },
        ],
        idToken,
      );
    } catch (err) {
      console.error('Bootstrap Firestore commit failed:', err);
      res.status(409).json({
        error:
          'Unable to complete initial setup (portal may already be claimed). Refresh and try signing in.',
      });
      return;
    }

    const token = createSessionToken(paths.authFile, 1, adminUser.uid, hash);
    setSessionCookie(req, res, token);
    res.json({token, tokenVersion: 1, authenticated: true});
  }));

  // Admin Login (verifies Admin Password securely on the backend and issues HttpOnly session cookie)
  app.post('/api/admin/login', asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(authRateBuckets, clientIp, 10, 10 * 60 * 1000)) {
      res.status(429).json({error: 'Too many sign-in attempts. Please wait a few minutes.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const passcode = typeof body?.passcode === 'string' ? body.passcode : '';
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';

    if (!passcode) {
      res.status(400).json({error: 'Admin password is required.'});
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const adminUser = idToken ? await verifyAdminIdToken(idToken) : null;
    const localAuth = getEffectiveLocalAuth(paths.authFile, envPasscode);

    if (adminUser) {
      try {
        const vaultRes = await firestoreGet('admin_vault/credentials', idToken);
        const vault = extractAdminVault(vaultRes.data);
        if (vault) {
          if (!verifyStoredPasscode(passcode, vault.passcodeSalt, vault.passcodeHash)) {
            appendActivityLog(paths.dataDir, paths.analyticsFile, {
              type: 'auth',
              action: 'Failed admin login attempt',
              detail: 'Incorrect admin password submitted',
            });
            res.status(401).json({error: 'Incorrect admin password.'});
            return;
          }
          const tv = Math.max(vault.tokenVersion, localAuth?.tokenVersion || 1);
          const nowIso = new Date().toISOString();
          safeWriteJsonFile(paths.dataDir, paths.authFile, {
            salt: vault.passcodeSalt,
            hash: vault.passcodeHash,
            tokenVersion: tv,
            ...(envPasscode ? {envDigest: hashEnvDigest(envPasscode)} : {}),
            createdAt: vault.createdAt || nowIso,
            updatedAt: nowIso,
          } satisfies StoredAuthRecord);
          const sessionToken = createSessionToken(
            paths.authFile,
            tv,
            adminUser.uid,
            vault.passcodeHash,
          );
          setSessionCookie(req, res, sessionToken);
          appendActivityLog(paths.dataDir, paths.analyticsFile, {
            type: 'auth',
            action: 'Admin logged in',
            detail: 'Authenticated via password & cloud vault',
          });
          res.json({
            token: sessionToken,
            tokenVersion: tv,
            authenticated: true,
          });
          return;
        }
      } catch {
        res.status(503).json({error: 'Unable to reach credential database. Please retry.'});
        return;
      }
    }

    if (localAuth) {
      if (!verifyStoredPasscode(passcode, localAuth.salt, localAuth.hash)) {
        appendActivityLog(paths.dataDir, paths.analyticsFile, {
          type: 'auth',
          action: 'Failed admin login attempt',
          detail: 'Incorrect admin password submitted',
        });
        res.status(401).json({error: 'Incorrect admin password.'});
        return;
      }
      const tv = localAuth.tokenVersion || 1;
      const sessionToken = createSessionToken(paths.authFile, tv, adminUser?.uid);
      setSessionCookie(req, res, sessionToken);
      appendActivityLog(paths.dataDir, paths.analyticsFile, {
        type: 'auth',
        action: 'Admin logged in',
        detail: 'Authenticated via persistent password hash',
      });
      res.json({
        token: sessionToken,
        tokenVersion: tv,
        authenticated: true,
      });
      return;
    }

    if (envPasscode) {
      if (!verifyEnvPasscode(passcode, envPasscode)) {
        appendActivityLog(paths.dataDir, paths.analyticsFile, {
          type: 'auth',
          action: 'Failed admin login attempt',
          detail: 'Incorrect admin password submitted',
        });
        res.status(401).json({error: 'Incorrect admin password.'});
        return;
      }
      const prevStored = readJsonFile<StoredAuthRecord | null>(paths.authFile, null);
      const tv = prevStored?.tokenVersion || 1;
      const sessionToken = createSessionToken(paths.authFile, tv, adminUser?.uid);
      setSessionCookie(req, res, sessionToken);
      appendActivityLog(paths.dataDir, paths.analyticsFile, {
        type: 'auth',
        action: 'Admin logged in',
        detail: 'Authenticated via server admin secret',
      });
      res.json({
        token: sessionToken,
        tokenVersion: tv,
        authenticated: true,
      });
      return;
    }

    let cloudSetupComplete = false;
    try {
      const remoteStatus = await firestoreGet('public_meta/admin_status');
      cloudSetupComplete = remoteStatus.exists && remoteStatus.data?.setupComplete === true;
    } catch {
      cloudSetupComplete = false;
    }

    res.status(503).json({
      ownerVerifyRequired: cloudSetupComplete,
      error: cloudSetupComplete
        ? 'Google owner verification is needed on this server to access your cloud password vault, or set ADMIN_PASSCODE in server environment variables.'
        : 'Admin password is not configured on the server yet. Set ADMIN_PASSCODE in server environment variables.',
    });
  }));

  // Change Admin Password (authenticated, rate-limited, verifies current password on server, min 8 chars, rotates tokenVersion & invalidates old sessions)
  app.post('/api/admin/change-passcode', requireAdmin, asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(authRateBuckets, clientIp, 10, 10 * 60 * 1000)) {
      res.status(429).json({error: 'Too many password change attempts. Please wait a few minutes.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const currentPasscode = typeof body?.currentPasscode === 'string' ? body.currentPasscode : '';
    const newPasscode = typeof body?.newPasscode === 'string' ? body.newPasscode : '';
    const confirmNewPasscode =
      typeof body?.confirmNewPasscode === 'string' ? body.confirmNewPasscode : '';
    const headerToken =
      typeof req.headers['x-firebase-token'] === 'string' ? req.headers['x-firebase-token'].trim() : '';
    const idToken =
      typeof body?.idToken === 'string' && body.idToken.trim() ? body.idToken.trim() : headerToken;

    const adminUser = idToken ? await verifyAdminIdToken(idToken) : null;

    if (!currentPasscode) {
      res.status(400).json({error: 'Current password is required.'});
      return;
    }
    if (newPasscode.length < 8 || newPasscode.length > 128) {
      res.status(400).json({error: 'New password must be at least 8 characters.'});
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      res.status(400).json({error: 'New password and confirmation do not match.'});
      return;
    }
    if (newPasscode === currentPasscode) {
      res.status(400).json({error: 'New password must be different from your current password.'});
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const localAuth = getEffectiveLocalAuth(paths.authFile, envPasscode);

    let vault: AdminVaultRecord | null = null;
    if (adminUser && idToken) {
      try {
        const vaultRes = await firestoreGet('admin_vault/credentials', idToken);
        vault = extractAdminVault(vaultRes.data);
      } catch {
        res.status(503).json({error: 'Could not reach persistent credential database. Please try again.'});
        return;
      }
    }

    if (vault) {
      if (!verifyStoredPasscode(currentPasscode, vault.passcodeSalt, vault.passcodeHash)) {
        res.status(401).json({error: 'Current password is incorrect.'});
        return;
      }
    } else if (localAuth) {
      if (!verifyStoredPasscode(currentPasscode, localAuth.salt, localAuth.hash)) {
        res.status(401).json({error: 'Current password is incorrect.'});
        return;
      }
    } else if (envPasscode) {
      if (!verifyEnvPasscode(currentPasscode, envPasscode)) {
        res.status(401).json({error: 'Current password is incorrect.'});
        return;
      }
    } else {
      res.status(409).json({error: 'No stored admin credentials found.'});
      return;
    }

    const prevStored = readJsonFile<StoredAuthRecord | null>(paths.authFile, null);
    const nextVersion = Math.max(vault?.tokenVersion || 1, prevStored?.tokenVersion || 1) + 1;
    const {salt, hash} = hashPasscode(newPasscode);

    let persistedToCloud = false;
    if (adminUser && idToken) {
      try {
        if (vault) {
          await firestoreCommit(
            [
              {
                docPath: 'admin_vault/credentials',
                existsPrecondition: true,
                fields: {
                  setupComplete: true,
                  passcodeSalt: salt,
                  passcodeHash: hash,
                  tokenVersion: nextVersion,
                  ownerEmail: vault.ownerEmail,
                  createdAt: vault.createdAt || new Date().toISOString(),
                },
                updateMask: ['passcodeSalt', 'passcodeHash', 'tokenVersion', 'updatedAt'],
                serverTimestampFields: ['updatedAt'],
              },
            ],
            idToken,
          );
        } else {
          await firestoreCommit(
            [
              {
                docPath: 'admin_vault/credentials',
                existsPrecondition: false,
                fields: {
                  setupComplete: true,
                  passcodeSalt: salt,
                  passcodeHash: hash,
                  tokenVersion: nextVersion,
                  ownerEmail: adminUser.email,
                },
                serverTimestampFields: ['createdAt', 'updatedAt'],
              },
              {
                docPath: 'public_meta/admin_status',
                fields: {
                  setupComplete: true,
                },
                serverTimestampFields: ['updatedAt'],
              },
            ],
            idToken,
          );
        }
        persistedToCloud = true;
      } catch (err) {
        console.error('Failed updating passcode in Firestore:', err);
        res.status(500).json({error: 'Could not save new password to database. Please try again.'});
        return;
      }
    }

    const nowIso = new Date().toISOString();
    safeWriteJsonFile(paths.dataDir, paths.authFile, {
      salt,
      hash,
      tokenVersion: nextVersion,
      ...(envPasscode ? {envDigest: hashEnvDigest(envPasscode)} : {}),
      createdAt: prevStored?.createdAt || nowIso,
      updatedAt: nowIso,
    } satisfies StoredAuthRecord);

    // Invalidate previous sessions via revoked jti + tokenVersion increment, and rotate the current session cleanly
    const claims = (req as Request & {adminClaims?: VerifiedSessionClaims}).adminClaims;
    if (claims?.jti) {
      revokedTokenIds.add(claims.jti);
    }

    const rotatedToken = createSessionToken(
      paths.authFile,
      nextVersion,
      adminUser?.uid,
      persistedToCloud ? hash : undefined,
    );
    setSessionCookie(req, res, rotatedToken);

    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'settings',
      action: 'Updated Admin Password',
      detail: persistedToCloud
        ? 'Saved hashed password to server store and Cloud Firestore'
        : 'Saved hashed password to server store & rotated active session',
    });

    res.json({
      ok: true,
      token: rotatedToken,
      tokenVersion: nextVersion,
      rotated: true,
      persistedToCloud,
      requireRelogin: false,
      message: persistedToCloud
        ? 'Password updated securely in server storage and Cloud Firestore. Your current session remains active.'
        : IS_VERCEL
          ? 'Password updated for active runtime. Update ADMIN_PASSCODE in Vercel Environment Variables to make it permanent across cold serverless deployments.'
          : 'Password updated securely with scrypt hashing. Previous sessions were invalidated and your current session remains active.',
    });
  }));

  // Secure Account Recovery (requires fresh Google re-authentication within the last 3 minutes)
  app.post('/api/admin/recover-passcode', asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(authRateBuckets, clientIp, 5, 15 * 60 * 1000)) {
      res.status(429).json({error: 'Too many recovery attempts. Please wait 15 minutes.'});
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const idToken = typeof body?.idToken === 'string' ? body.idToken.trim() : '';
    const newPasscode = typeof body?.newPasscode === 'string' ? body.newPasscode : '';
    const confirmNewPasscode =
      typeof body?.confirmNewPasscode === 'string' ? body.confirmNewPasscode : '';

    const adminUser = await verifyAdminIdToken(idToken);
    if (!adminUser) {
      res.status(401).json({
        error: `Recovery requires verified Google authentication as ${ADMIN_OWNER_EMAIL}.`,
      });
      return;
    }

    const secondsSinceGoogleAuth = Math.floor(Date.now() / 1000) - adminUser.authTime;
    if (secondsSinceGoogleAuth > 180) {
      res.status(401).json({
        error: 'Please complete a fresh Google re-authentication before resetting your password.',
      });
      return;
    }

    if (newPasscode.length < 8 || newPasscode.length > 128) {
      res.status(400).json({error: 'New password must be at least 8 characters.'});
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      res.status(400).json({error: 'New password and confirmation do not match.'});
      return;
    }

    try {
      const vaultRes = await firestoreGet('admin_vault/credentials', idToken);
      const vault = extractAdminVault(vaultRes.data);
      const nextVersion = (vault?.tokenVersion || 0) + 1;
      const {salt, hash} = hashPasscode(newPasscode);

      if (vault) {
        await firestoreCommit(
          [
            {
              docPath: 'admin_vault/credentials',
              existsPrecondition: true,
              fields: {
                setupComplete: true,
                passcodeSalt: salt,
                passcodeHash: hash,
                tokenVersion: nextVersion,
                ownerEmail: vault.ownerEmail,
                createdAt: vault.createdAt || new Date().toISOString(),
              },
              updateMask: ['passcodeSalt', 'passcodeHash', 'tokenVersion', 'updatedAt'],
              serverTimestampFields: ['updatedAt'],
            },
          ],
          idToken,
        );
      } else {
        await firestoreCommit(
          [
            {
              docPath: 'admin_vault/credentials',
              existsPrecondition: false,
              fields: {
                setupComplete: true,
                passcodeSalt: salt,
                passcodeHash: hash,
                tokenVersion: 1,
                ownerEmail: adminUser.email,
              },
              serverTimestampFields: ['createdAt', 'updatedAt'],
            },
            {
              docPath: 'public_meta/admin_status',
              fields: {setupComplete: true},
              serverTimestampFields: ['updatedAt'],
            },
          ],
          idToken,
        );
      }

      res.json({
        ok: true,
        message: 'Admin password reset successfully. You can now sign in with your new password.',
      });
    } catch (err) {
      console.error('Recovery error:', err);
      res.status(500).json({error: 'Could not reset password in persistent database.'});
    }
  }));

  app.post('/api/admin/logout', (req, res) => {
    const extracted = extractSessionToken(req);
    if (extracted?.token) {
      try {
        const dotIdx = extracted.token.indexOf('.');
        if (dotIdx > 0) {
          const parsed = JSON.parse(
            Buffer.from(extracted.token.slice(0, dotIdx), 'base64url').toString('utf8'),
          ) as {jti?: string};
          if (typeof parsed.jti === 'string' && parsed.jti) {
            revokedTokenIds.add(parsed.jti);
          }
        }
      } catch {
        // Ignore malformed token on logout
      }
    }
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  // Save site videos, theme, links, contact Gmail, & copy (Admin only — persisted in Firestore + local cache)
  app.put('/api/admin/site-data', requireAdmin, asyncHandler(async (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const headerIdToken =
      typeof req.headers['x-firebase-token'] === 'string' ? req.headers['x-firebase-token'].trim() : '';

    let current: StoredSiteOverrides = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
    if (headerIdToken) {
      try {
        const remote = await firestoreGet('site_config/main', headerIdToken);
        if (remote.exists && remote.data) {
          current = {...current, ...(remote.data as StoredSiteOverrides)};
        }
      } catch {
        // Use current local fallback if remote read fails
      }
    }

    const updated: StoredSiteOverrides = {...current};

    if (Array.isArray(body?.videoSlots)) {
      const sanitizedSlots = body.videoSlots.slice(0, 24).map((raw, idx) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const category =
          typeof item.category === 'string' && VALID_CATEGORIES.has(item.category)
            ? item.category
            : "Qur'anic Excerpts";
        return {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `slot-${idx + 1}`,
          slotLabel:
            typeof item.slotLabel === 'string' && item.slotLabel.trim()
              ? item.slotLabel.trim().slice(0, 80)
              : `Slot ${String(idx + 1).padStart(2, '0')} · ${category}`,
          category,
          title: typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '',
          youtubeUrl: sanitizeHttpUrl(item.youtubeUrl),
          customThumbnail: sanitizeHttpUrl(item.customThumbnail),
          description:
            typeof item.description === 'string' ? item.description.trim().slice(0, 320) : '',
        };
      });
      updated.videoSlots = sanitizedSlots;
    }

    if (Array.isArray(body?.calligraphyWorks)) {
      updated.calligraphyWorks = body.calligraphyWorks.slice(0, 24).map((raw, idx) => {
        const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const style =
          typeof item.style === 'string' && VALID_CALLIGRAPHY_STYLES.has(item.style.trim())
            ? item.style.trim()
            : 'Thuluth';
        return {
          id:
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim().slice(0, 64)
              : `cal-${idx + 1}`,
          title:
            typeof item.title === 'string' && item.title.trim()
              ? item.title.trim().slice(0, 120)
              : 'Calligraphy Study',
          arabicPhrase:
            typeof item.arabicPhrase === 'string' ? item.arabicPhrase.trim().slice(0, 240) : '',
          translation:
            typeof item.translation === 'string' ? item.translation.trim().slice(0, 320) : '',
          style,
          medium:
            typeof item.medium === 'string' && item.medium.trim()
              ? item.medium.trim().slice(0, 140)
              : 'Reed Qalam & Ink',
          year:
            typeof item.year === 'string' && item.year.trim()
              ? item.year.trim().slice(0, 16)
              : '2025',
          dimensions:
            typeof item.dimensions === 'string' && item.dimensions.trim()
              ? item.dimensions.trim().slice(0, 48)
              : '45 × 60 cm',
          imageUrl:
            sanitizeMediaUrl(item.imageUrl) ||
            '/src/assets/images/calligraphy_thuluth_gold_1796102308846.jpg',
          description:
            typeof item.description === 'string' ? item.description.trim().slice(0, 420) : '',
        };
      });
    }

    if (typeof body?.heroIntro === 'string') {
      updated.heroIntro = body.heroIntro.trim().slice(0, 600);
    }
    if (typeof body?.heroSubtitle === 'string') {
      updated.heroSubtitle = body.heroSubtitle.trim().slice(0, 140);
    }
    if (typeof body?.locationText === 'string') {
      updated.locationText = body.locationText.trim().slice(0, 140);
    }
    if (typeof body?.publicEmail === 'string') {
      const cleanedEmail = body.publicEmail.trim().slice(0, 254);
      if (cleanedEmail && !isValidEmail(cleanedEmail)) {
        res.status(400).json({error: 'Please enter a valid public contact email address.'});
        return;
      }
      updated.publicEmail = cleanedEmail;
    }
    if (typeof body?.missionStatement === 'string') {
      updated.missionStatement = body.missionStatement.trim().slice(0, 600);
    }
    if (Array.isArray(body?.aboutParagraphs)) {
      updated.aboutParagraphs = body.aboutParagraphs
        .filter((p): p is string => typeof p === 'string' && Boolean(p.trim()))
        .slice(0, 5)
        .map((p) => p.trim().slice(0, 800));
    }
    if (typeof body?.publicName === 'string') {
      const cleanedName = body.publicName.trim().replace(/\s+/g, ' ').slice(0, 80);
      if (cleanedName.length >= 2) {
        updated.publicName = cleanedName;
      }
    }
    if (typeof body?.profilePortrait === 'string') {
      const safePortrait = sanitizeMediaUrl(body.profilePortrait);
      if (!safePortrait) {
        res.status(400).json({error: 'Please provide a valid profile photo URL or upload an image.'});
        return;
      }
      updated.profilePortrait = safePortrait;
    }
    if (typeof body?.aboutArtImage === 'string') {
      const safeAboutArt = sanitizeMediaUrl(body.aboutArtImage);
      if (!safeAboutArt) {
        res.status(400).json({
          error: 'Please provide a valid About Artwork photo URL or upload an image.',
        });
        return;
      }
      updated.aboutArtImage = safeAboutArt;
    }
    if (typeof body?.missionQuranImage === 'string') {
      const safeMissionImg = sanitizeMediaUrl(body.missionQuranImage);
      if (!safeMissionImg) {
        res.status(400).json({error: 'Please provide a valid Mission photo URL or upload an image.'});
        return;
      }
      updated.missionQuranImage = safeMissionImg;
    }
    if (typeof body?.youtubeUrl === 'string') {
      const safeYt = sanitizeHttpUrl(body.youtubeUrl);
      if (body.youtubeUrl.trim() && !safeYt) {
        res.status(400).json({error: 'Please enter a valid YouTube URL (https://...).'});
        return;
      }
      if (safeYt) updated.youtubeUrl = safeYt;
    }
    if (typeof body?.youtubeHandle === 'string') {
      updated.youtubeHandle = body.youtubeHandle.trim().slice(0, 80);
    }
    if (typeof body?.instagramUrl === 'string') {
      const safeIg = sanitizeHttpUrl(body.instagramUrl);
      if (body.instagramUrl.trim() && !safeIg) {
        res.status(400).json({error: 'Please enter a valid Instagram URL (https://...).'});
        return;
      }
      if (safeIg) updated.instagramUrl = safeIg;
    }
    if (typeof body?.instagramHandle === 'string') {
      updated.instagramHandle = body.instagramHandle.trim().slice(0, 80);
    }
    if (Array.isArray(body?.customLinks)) {
      const sanitizedLinks: StoredCustomLink[] = [];
      for (let i = 0; i < Math.min(body.customLinks.length, 16); i++) {
        const raw = body.customLinks[i];
        const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
        const safeUrl = sanitizeHttpUrl(obj.url);
        if (!safeUrl) {
          res.status(400).json({
            error: `Custom link #${i + 1} needs a valid https:// or http:// URL.`,
          });
          return;
        }
        const rawIcon = typeof obj.icon === 'string' ? obj.icon.trim() : 'globe';
        sanitizedLinks.push({
          id:
            typeof obj.id === 'string' && obj.id.trim()
              ? obj.id.trim().slice(0, 64)
              : `link-${Date.now()}-${i}`,
          title:
            typeof obj.title === 'string' && obj.title.trim()
              ? obj.title.trim().slice(0, 80)
              : 'Custom Link',
          subtitle:
            typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 60) : 'Official Link',
          handle: typeof obj.handle === 'string' ? obj.handle.trim().slice(0, 80) : '',
          url: safeUrl,
          description:
            typeof obj.description === 'string' ? obj.description.trim().slice(0, 260) : '',
          actionLabel:
            typeof obj.actionLabel === 'string' && obj.actionLabel.trim()
              ? obj.actionLabel.trim().slice(0, 48)
              : 'Visit Link',
          icon: VALID_LINK_ICONS.has(rawIcon) ? rawIcon : 'globe',
          enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
        });
      }
      updated.customLinks = sanitizedLinks;
    }
    if (typeof body?.themeId === 'string') {
      if (!VALID_THEMES.has(body.themeId)) {
        res.status(400).json({error: 'Unknown website color theme selected.'});
        return;
      }
      updated.themeId = body.themeId;
    }
    if (body?.features && typeof body.features === 'object' && !Array.isArray(body.features)) {
      const f = body.features as Record<string, unknown>;
      updated.features = {
        startupIntro: typeof f.startupIntro === 'boolean' ? f.startupIntro : true,
        languageGate: typeof f.languageGate === 'boolean' ? f.languageGate : true,
        mouseEffects: typeof f.mouseEffects === 'boolean' ? f.mouseEffects : true,
        showAbout: typeof f.showAbout === 'boolean' ? f.showAbout : true,
        showMission: typeof f.showMission === 'boolean' ? f.showMission : true,
        showGallery: typeof f.showGallery === 'boolean' ? f.showGallery : true,
        showVideos: typeof f.showVideos === 'boolean' ? f.showVideos : true,
        showContact: typeof f.showContact === 'boolean' ? f.showContact : true,
        showSocial: typeof f.showSocial === 'boolean' ? f.showSocial : true,
      };
    }
    if (body?.siteLock && typeof body.siteLock === 'object' && !Array.isArray(body.siteLock)) {
      const lockObj = body.siteLock as Record<string, unknown>;
      const prevLock = current.siteLock;
      const nextLock: StoredSiteLock = {
        enabled: Boolean(lockObj.enabled),
        title:
          typeof lockObj.title === 'string' && lockObj.title.trim()
            ? lockObj.title.trim().slice(0, 140)
            : 'Website Temporarily Locked',
        message:
          typeof lockObj.message === 'string' && lockObj.message.trim()
            ? lockObj.message.trim().slice(0, 600)
            : "Assalamu Alaikum. This website is currently paused for updates and will reopen soon, Insha'Allah.",
      };
      const newVisitorPass =
        typeof body.siteLockPasscode === 'string' ? body.siteLockPasscode : '';
      if (newVisitorPass.length > 0) {
        if (newVisitorPass.length < 4 || newVisitorPass.length > 128) {
          res.status(400).json({error: 'Visitor unlock passcode must be 4–128 characters.'});
          return;
        }
        const {salt, hash} = hashPasscode(newVisitorPass);
        nextLock.passcodeSalt = salt;
        nextLock.passcodeHash = hash;
      } else if (!body.clearSiteLockPasscode && prevLock?.passcodeHash && prevLock?.passcodeSalt) {
        nextLock.passcodeSalt = prevLock.passcodeSalt;
        nextLock.passcodeHash = prevLock.passcodeHash;
      }
      updated.siteLock = nextLock;
    }
    if (
      body?.adminShortcut &&
      typeof body.adminShortcut === 'object' &&
      !Array.isArray(body.adminShortcut)
    ) {
      const sc = body.adminShortcut as Record<string, unknown>;
      const ctrl = Boolean(sc.ctrl);
      const shift = Boolean(sc.shift);
      const alt = Boolean(sc.alt);
      const rawKey = typeof sc.key === 'string' ? sc.key.trim().toUpperCase() : '';
      if (!/^[A-Z0-9]$/.test(rawKey) || (!ctrl && !alt)) {
        res.status(400).json({
          error:
            'Quick access shortcut must include Ctrl or Alt plus a single letter or number key (A–Z, 0–9).',
        });
        return;
      }
      updated.adminShortcut = {ctrl, shift, alt, key: rawKey};
    }

    safeWriteJsonFile(paths.dataDir, paths.siteFile, updated);

    const publicPayload = toPublicSiteData(updated);
    if (headerIdToken) {
      const firestoreFields: Record<string, unknown> = {
        ...publicPayload,
        themeId:
          typeof publicPayload.themeId === 'string' && VALID_THEMES.has(publicPayload.themeId)
            ? publicPayload.themeId
            : 'gold-obsidian',
        publicName:
          typeof publicPayload.publicName === 'string' && publicPayload.publicName.length >= 2
            ? publicPayload.publicName
            : 'Hafiz Muhamed Farhan',
        publicEmail:
          typeof publicPayload.publicEmail === 'string' && publicPayload.publicEmail.length >= 5
            ? publicPayload.publicEmail
            : 'farhanart282@gmail.com',
      };
      try {
        await firestoreCommit(
          [
            {
              docPath: 'site_config/main',
              fields: firestoreFields,
              serverTimestampFields: ['updatedAt'],
            },
          ],
          headerIdToken,
        );
      } catch (err) {
        console.error('Failed saving site_config/main to Firestore:', err);
        res.status(502).json({
          error: 'Could not save site changes to persistent database. Please try again.',
        });
        return;
      }
    }

    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'content',
      action: 'Published site changes',
      detail: `Theme: ${updated.themeId || 'gold-obsidian'} · Locked: ${Boolean(updated.siteLock?.enabled)}`,
    });

    res.json(publicPayload);
  }));

  // Reset website content overrides only (Admin only; NEVER resets admin account or setupComplete!)
  app.delete('/api/admin/site-data', requireAdmin, asyncHandler(async (req, res) => {
    try {
      if (fs.existsSync(paths.siteFile)) {
        fs.unlinkSync(paths.siteFile);
      }
    } catch {
      // Ignore if ephemeral/missing
    }
    const headerIdToken =
      typeof req.headers['x-firebase-token'] === 'string' ? req.headers['x-firebase-token'].trim() : '';
    if (headerIdToken) {
      try {
        await firestoreDelete('site_config/main', headerIdToken);
      } catch {
        // Ignore if already absent
      }
    }
    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'settings',
      action: 'Reset website overrides',
      detail: 'Restored default portfolio configuration',
    });
    res.json({ok: true});
  }));

  // Read submitted contact inquiries (Admin only)
  app.get('/api/admin/inquiries', requireAdmin, (_req, res) => {
    const inquiries = readJsonFile<InquiryRecord[]>(paths.inquiriesFile, []);
    res.json({inquiries});
  });

  // Mark inquiry read/unread (Admin only)
  app.patch('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const targetId = String(req.params.id || '');
    const body = req.body as Record<string, unknown> | undefined;
    const readFlag = Boolean(body?.read);
    const inquiries = readJsonFile<InquiryRecord[]>(paths.inquiriesFile, []);
    const next = inquiries.map((item) =>
      item.id === targetId ? {...item, read: readFlag} : item,
    );
    writeJsonFile(paths.dataDir, paths.inquiriesFile, next);
    res.json({inquiries: next});
  });

  app.delete('/api/admin/inquiries/:id', requireAdmin, (req, res) => {
    const targetId = String(req.params.id || '');
    const inquiries = readJsonFile<InquiryRecord[]>(paths.inquiriesFile, []);
    const next = inquiries.filter((item) => item.id !== targetId);
    writeJsonFile(paths.dataDir, paths.inquiriesFile, next);
    res.json({inquiries: next});
  });

  // --- Admin Users & Permissions Management ---
  app.get('/api/admin/users', requireAdmin, (_req, res) => {
    const users = getManagedUsers(paths.usersFile, paths.dataDir);
    res.json({users});
  });

  app.post('/api/admin/users', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 80) : '';
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase().slice(0, 254) : '';
    const rawRole = typeof body?.role === 'string' ? body.role.trim() : 'editor';
    const role: AdminUserRole =
      rawRole === 'admin' || rawRole === 'editor' || rawRole === 'moderator' || rawRole === 'viewer'
        ? rawRole
        : 'editor';
    const status: AdminUserStatus = body?.status === 'suspended' ? 'suspended' : 'active';

    if (name.length < 2) {
      res.status(400).json({error: 'User name must be at least 2 characters.'});
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }

    const users = getManagedUsers(paths.usersFile, paths.dataDir);
    if (users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({error: 'A user with this email already exists.'});
      return;
    }

    const rawPerms =
      body?.permissions && typeof body.permissions === 'object' && !Array.isArray(body.permissions)
        ? (body.permissions as Record<string, unknown>)
        : null;
    const defaultPerms = getDefaultPermissionsForRole(role);
    const permissions: ManagedPermissions = rawPerms
      ? {
          manageContent: typeof rawPerms.manageContent === 'boolean' ? rawPerms.manageContent : defaultPerms.manageContent,
          manageMedia: typeof rawPerms.manageMedia === 'boolean' ? rawPerms.manageMedia : defaultPerms.manageMedia,
          manageLinks: typeof rawPerms.manageLinks === 'boolean' ? rawPerms.manageLinks : defaultPerms.manageLinks,
          manageSettings: typeof rawPerms.manageSettings === 'boolean' ? rawPerms.manageSettings : defaultPerms.manageSettings,
          manageUsers: typeof rawPerms.manageUsers === 'boolean' ? rawPerms.manageUsers : defaultPerms.manageUsers,
          viewAnalytics: typeof rawPerms.viewAnalytics === 'boolean' ? rawPerms.viewAnalytics : defaultPerms.viewAnalytics,
          manageInquiries: typeof rawPerms.manageInquiries === 'boolean' ? rawPerms.manageInquiries : defaultPerms.manageInquiries,
        }
      : defaultPerms;

    const now = new Date().toISOString();
    const created: ManagedUserRecord = {
      id: `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      name,
      email,
      role,
      status,
      permissions,
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...users];
    writeJsonFile(paths.dataDir, paths.usersFile, next);
    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'users',
      action: 'Added user',
      detail: `${name} (${email}) · Role: ${role}`,
    });
    res.status(201).json({user: created, users: next});
  });

  app.patch('/api/admin/users/:id', requireAdmin, (req, res) => {
    const targetId = String(req.params.id || '').trim();
    const body = req.body as Record<string, unknown> | undefined;
    const users = getManagedUsers(paths.usersFile, paths.dataDir);
    const target = users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }

    const nextName =
      typeof body?.name === 'string' && body.name.trim().length >= 2
        ? body.name.trim().slice(0, 80)
        : target.name;
    const rawRole = typeof body?.role === 'string' ? body.role.trim() : target.role;
    const nextRole: AdminUserRole =
      rawRole === 'admin' || rawRole === 'editor' || rawRole === 'moderator' || rawRole === 'viewer'
        ? rawRole
        : target.role;
    const nextStatus: AdminUserStatus =
      body?.status === 'suspended' ? 'suspended' : body?.status === 'active' ? 'active' : target.status;

    if (target.isPrimary && (nextRole !== 'admin' || nextStatus !== 'active')) {
      res.status(400).json({error: 'Primary administrator cannot be downgraded or suspended.'});
      return;
    }

    const rawPerms =
      body?.permissions && typeof body.permissions === 'object' && !Array.isArray(body.permissions)
        ? (body.permissions as Record<string, unknown>)
        : null;
    const nextPerms: ManagedPermissions = target.isPrimary
      ? getDefaultPermissionsForRole('admin')
      : rawPerms
        ? {
            manageContent: typeof rawPerms.manageContent === 'boolean' ? rawPerms.manageContent : target.permissions.manageContent,
            manageMedia: typeof rawPerms.manageMedia === 'boolean' ? rawPerms.manageMedia : target.permissions.manageMedia,
            manageLinks: typeof rawPerms.manageLinks === 'boolean' ? rawPerms.manageLinks : target.permissions.manageLinks,
            manageSettings: typeof rawPerms.manageSettings === 'boolean' ? rawPerms.manageSettings : target.permissions.manageSettings,
            manageUsers: typeof rawPerms.manageUsers === 'boolean' ? rawPerms.manageUsers : target.permissions.manageUsers,
            viewAnalytics: typeof rawPerms.viewAnalytics === 'boolean' ? rawPerms.viewAnalytics : target.permissions.viewAnalytics,
            manageInquiries: typeof rawPerms.manageInquiries === 'boolean' ? rawPerms.manageInquiries : target.permissions.manageInquiries,
          }
        : body?.applyRoleDefaults === true
          ? getDefaultPermissionsForRole(nextRole)
          : target.permissions;

    const now = new Date().toISOString();
    const nextUsers = users.map((u) =>
      u.id === targetId
        ? {
            ...u,
            name: nextName,
            role: nextRole,
            status: nextStatus,
            permissions: nextPerms,
            updatedAt: now,
          }
        : u,
    );
    writeJsonFile(paths.dataDir, paths.usersFile, nextUsers);
    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'users',
      action: 'Updated user access',
      detail: `${nextName} · Role: ${nextRole} · Status: ${nextStatus}`,
    });
    res.json({users: nextUsers});
  });

  app.delete('/api/admin/users/:id', requireAdmin, (req, res) => {
    const targetId = String(req.params.id || '').trim();
    const users = getManagedUsers(paths.usersFile, paths.dataDir);
    const target = users.find((u) => u.id === targetId);
    if (!target) {
      res.status(404).json({error: 'User not found.'});
      return;
    }
    if (target.isPrimary) {
      res.status(400).json({error: 'Primary administrator account cannot be deleted.'});
      return;
    }
    const nextUsers = users.filter((u) => u.id !== targetId);
    writeJsonFile(paths.dataDir, paths.usersFile, nextUsers);
    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'users',
      action: 'Removed user',
      detail: `${target.name} (${target.email})`,
    });
    res.json({users: nextUsers});
  });

  // --- Uploaded Media Library Management ---
  app.get('/api/admin/media', requireAdmin, (_req, res) => {
    const dirReady = safeEnsureDir(paths.uploadsDir);
    if (!dirReady) {
      res.json({files: []});
      return;
    }
    const storedSite = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
    const files = fs
      .readdirSync(paths.uploadsDir)
      .filter((name) => /^portrait-\d+-[a-f0-9]{16}\.(png|jpg|webp)$/.test(name))
      .map((name) => {
        const resolved = path.resolve(paths.uploadsDir, name);
        const stat = fs.statSync(resolved);
        const url = `/api/uploads/${name}`;
        const usedIn: string[] = [];
        if (storedSite.profilePortrait === url) usedIn.push('Profile Portrait');
        if (storedSite.aboutArtImage === url) usedIn.push('About Artwork');
        if (storedSite.missionQuranImage === url) usedIn.push('Mission Backdrop');
        return {
          filename: name,
          url,
          sizeBytes: stat.size,
          createdAt: stat.mtime.toISOString(),
          usedIn,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({files});
  });

  app.delete('/api/admin/media/:filename', requireAdmin, (req, res) => {
    const filename = String(req.params.filename || '').trim();
    if (!/^portrait-\d+-[a-f0-9]{16}\.(png|jpg|webp)$/.test(filename)) {
      res.status(400).json({error: 'Invalid media filename.'});
      return;
    }
    const resolved = path.resolve(paths.uploadsDir, filename);
    if (!resolved.startsWith(paths.uploadsDir + path.sep)) {
      res.status(400).json({error: 'Invalid media path.'});
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({error: 'Media file not found.'});
      return;
    }
    fs.unlinkSync(resolved);
    appendActivityLog(paths.dataDir, paths.analyticsFile, {
      type: 'media',
      action: 'Deleted uploaded media',
      detail: filename,
    });
    res.json({ok: true});
  });

  // --- Website Analytics & Activity Tracking ---
  app.post('/api/analytics/event', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(contactRateBuckets, `an:${clientIp}`, 60, 5 * 60 * 1000)) {
      res.status(204).end();
      return;
    }
    const body = req.body as Record<string, unknown> | undefined;
    const rawType = typeof body?.type === 'string' ? body.type.trim() : '';
    const allowedTypes = new Set([
      'pageview',
      'video_click',
      'link_click',
      'language_change',
      'contact_submit',
    ]);
    if (!allowedTypes.has(rawType)) {
      res.status(400).json({error: 'Invalid analytics event type.'});
      return;
    }
    const rawLabel =
      typeof body?.label === 'string'
        ? body.label.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80)
        : '';
    try {
      const data = readAnalytics(paths.analyticsFile);
      const todayKey = new Date().toISOString().slice(0, 10);
      if (rawType === 'pageview') {
        data.totalViews += 1;
        data.dailyViews[todayKey] = (data.dailyViews[todayKey] || 0) + 1;
      }
      data.eventCounts[rawType] = (data.eventCounts[rawType] || 0) + 1;
      if (rawLabel) {
        data.topTargets[rawLabel] = (data.topTargets[rawLabel] || 0) + 1;
      }
      if (rawType !== 'pageview' && rawLabel) {
        data.activityLog.unshift({
          id: `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
          type: 'visitor',
          action: rawType.replace('_', ' '),
          detail: rawLabel,
          createdAt: new Date().toISOString(),
        });
        data.activityLog = data.activityLog.slice(0, 80);
      }
      writeJsonFile(paths.dataDir, paths.analyticsFile, data);
    } catch {
      // Ignore analytics write failures on read-only containers
    }
    res.json({ok: true});
  });

  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    const data = readAnalytics(paths.analyticsFile);
    const days: Array<{date: string; views: number}> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      days.push({date: d, views: data.dailyViews[d] || 0});
    }
    const topTargets = Object.entries(data.topTargets)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([label, count]) => ({label, count}));
    res.json({
      totalViews: data.totalViews,
      last7Days: days,
      eventCounts: data.eventCounts,
      topTargets,
      activityLog: data.activityLog,
    });
  });

  app.delete('/api/admin/analytics', requireAdmin, (_req, res) => {
    writeJsonFile(paths.dataDir, paths.analyticsFile, {
      totalViews: 0,
      dailyViews: {},
      eventCounts: {},
      topTargets: {},
      activityLog: [
        {
          id: `act_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
          type: 'settings',
          action: 'Cleared analytics counters',
          detail: 'Analytics & activity history reset by administrator',
          createdAt: new Date().toISOString(),
        },
      ],
    } satisfies StoredAnalyticsData);
    res.json({ok: true});
  });

  // --- Full Website Data Backup Export (Admin only) ---
  app.get('/api/admin/export', requireAdmin, (_req, res) => {
    const siteData = toPublicSiteData(readJsonFile<StoredSiteOverrides>(paths.siteFile, {}));
    const users = getManagedUsers(paths.usersFile, paths.dataDir);
    const analytics = readAnalytics(paths.analyticsFile);
    const inquiries = readJsonFile<InquiryRecord[]>(paths.inquiriesFile, []);
    res.json({
      exportedAt: new Date().toISOString(),
      siteData,
      users,
      analytics,
      inquiriesCount: inquiries.length,
    });
  });

  // Contact form submission (sends email if configured + saves inquiry to Firestore & local store)
  app.post('/api/contact', asyncHandler(async (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(contactRateBuckets, clientIp, 5, 10 * 60 * 1000)) {
      res.status(429).json({
        delivered: false,
        error: 'Too many requests. Please wait a few minutes before sending another message.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | undefined;
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const subject = typeof body?.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body?.message === 'string' ? body.message.trim() : '';

    if (fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({delivered: false, error: 'Please enter your full name (2–100 characters).'});
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({delivered: false, error: 'Please enter a valid email address.'});
      return;
    }
    if (subject.length < 2 || subject.length > 150) {
      res.status(400).json({delivered: false, error: 'Please enter a subject (2–150 characters).'});
      return;
    }
    if (message.length < 10 || message.length > 3000) {
      res.status(400).json({
        delivered: false,
        error: 'Please write a message between 10 and 3000 characters.',
      });
      return;
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const formspreeUrl = process.env.FORMSPREE_ENDPOINT?.trim();
    const configuredRecipients = (process.env.CONTACT_RECIPIENT_EMAIL || '')
      .split(',')
      .map((item) => item.trim())
      .filter((item) => isValidEmail(item));

    let customEmail = '';
    try {
      const remoteSite = await firestoreGet('site_config/main');
      const remoteEmail = remoteSite.data?.publicEmail;
      if (typeof remoteEmail === 'string' && isValidEmail(remoteEmail)) {
        customEmail = remoteEmail;
      }
    } catch {
      // Fallback below
    }
    if (!customEmail) {
      const storedSite = readJsonFile<StoredSiteOverrides>(paths.siteFile, {});
      if (typeof storedSite.publicEmail === 'string' && isValidEmail(storedSite.publicEmail)) {
        customEmail = storedSite.publicEmail;
      }
    }

    const recipientEmails =
      configuredRecipients.length > 0
        ? configuredRecipients
        : customEmail
          ? [customEmail]
          : DEFAULT_RECIPIENT_EMAILS;
    let emailDelivered = false;

    if (resendKey) {
      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: 'Portfolio Contact <onboarding@resend.dev>',
            to: recipientEmails,
            reply_to: email,
            subject: `[Website Inquiry] ${subject}`,
            text: `From: ${fullName} <${email}>\nSubject: ${subject}\n\n${message}`,
            html: `<p><strong>From:</strong> ${escapeHtml(fullName)} (${escapeHtml(email)})</p><p><strong>Subject:</strong> ${escapeHtml(subject)}</p><hr/><p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>`,
          }),
        });
        emailDelivered = response.ok;
      } catch {
        emailDelivered = false;
      }
    } else if (formspreeUrl) {
      try {
        const parsed = new URL(formspreeUrl);
        if (parsed.protocol === 'https:' && parsed.hostname === 'formspree.io') {
          const response = await fetch(parsed.toString(), {
            method: 'POST',
            headers: {'Content-Type': 'application/json', Accept: 'application/json'},
            body: JSON.stringify({name: fullName, email, subject, message}),
          });
          emailDelivered = response.ok;
        }
      } catch {
        emailDelivered = false;
      }
    }

    const inquiryId = `inq_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const inquiries = readJsonFile<InquiryRecord[]>(paths.inquiriesFile, []);
    inquiries.unshift({
      id: inquiryId,
      fullName,
      email,
      subject,
      message,
      createdAt: new Date().toISOString(),
      emailDelivered,
      read: false,
    });
    safeWriteJsonFile(paths.dataDir, paths.inquiriesFile, inquiries.slice(0, 100));

    // Persist inquiry in Firestore (rules validate fields, read==false, createdAt==request.time)
    try {
      await firestoreCommit([
        {
          docPath: `inquiries/${inquiryId}`,
          existsPrecondition: false,
          fields: {
            fullName,
            email,
            subject,
            message,
            emailDelivered,
            read: false,
          },
          serverTimestampFields: ['createdAt'],
        },
      ]);
    } catch (err) {
      console.error('Failed saving inquiry to Firestore:', err);
    }

    if (emailDelivered) {
      res.json({delivered: true, savedToAdmin: true, configured: true});
      return;
    }

    const configured = Boolean(resendKey || formspreeUrl);
    if (!configured) {
      res.status(200).json({
        delivered: false,
        savedToAdmin: true,
        configured: false,
        error:
          'Saved to the Admin Portal inbox, though direct outbound email delivery is not configured yet. You can also send directly via your email app below.',
      });
      return;
    }

    res.status(502).json({
      delivered: false,
      savedToAdmin: true,
      configured: true,
      error:
        'Saved to Admin Portal inbox, but outbound email service returned an error. You may also send via your email app below.',
    });
  }));

  // Ensure unknown /api/* routes and /api errors always return JSON instead of HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({error: 'API route not found.'});
  });

  app.use(
    '/api',
    (
      err: Error & {status?: number; statusCode?: number; type?: string},
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      if (res.headersSent) return;
      const status =
        err.type === 'entity.too.large'
          ? 413
          : err.type === 'entity.parse.failed'
            ? 400
            : err.status || err.statusCode || 500;
      const message =
        err.type === 'entity.too.large'
          ? 'Uploaded payload is too large.'
          : err.type === 'entity.parse.failed'
            ? 'Invalid JSON request body.'
            : 'Internal server error.';
      res.status(status).json({error: message});
    },
  );

  return app;
}

let cachedApp: Express | null = null;

function getVercelApp(): Express {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}

function normalizeVercelRequestUrl(req: Request): void {
  const rawUrl = req.url || '/';
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const routeParam =
      parsed.searchParams.get('__route') ??
      (typeof (req as Request & {query?: Record<string, unknown>}).query?.__route === 'string'
        ? ((req as Request & {query?: Record<string, unknown>}).query?.__route as string)
        : null);

    if (routeParam !== null) {
      parsed.searchParams.delete('__route');
      const cleanedPath = routeParam.replace(/^\/+/, '');
      const qs = parsed.searchParams.toString();
      const nextUrl = `/api/${cleanedPath}${qs ? `?${qs}` : ''}`;
      req.url = nextUrl;
      (req as Request & {originalUrl?: string}).originalUrl = nextUrl;
      return;
    }

    if (parsed.pathname === '/api/index') {
      const forwarded =
        (req.headers['x-forwarded-uri'] as string | undefined) ||
        (req.headers['x-invoke-path'] as string | undefined) ||
        (req.headers['x-matched-path'] as string | undefined);
      if (forwarded && forwarded.startsWith('/api/') && !forwarded.startsWith('/api/index')) {
        req.url = forwarded;
        (req as Request & {originalUrl?: string}).originalUrl = forwarded;
      }
    }
  } catch {
    // Keep original req.url if URL parsing fails
  }
}

export default async function handler(req: Request, res: Response) {
  try {
    normalizeVercelRequestUrl(req);
    const app = getVercelApp();
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        res.off('finish', done);
        res.off('close', done);
        resolve();
      };
      res.once('finish', done);
      res.once('close', done);
      app(req, res, (err?: unknown) => {
        if (err && !res.headersSent) {
          res.status(500).json({error: 'Internal server error.'});
        }
        done();
      });
    });
  } catch (err) {
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        error: 'Server API failed to initialize. Please try again.',
      });
    }
  }
}
