import {initializeApp, getApps, getApp} from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  reauthenticateWithPopup,
  signOut,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  collection,
  getDocs,
  orderBy,
  query,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {SiteOverrides} from '../data/siteContent';

export const ADMIN_OWNER_EMAIL = 'farhanworkonly282@gmail.com';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function isVerifiedOwnerUser(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.toLowerCase() === ADMIN_OWNER_EMAIL;
}

export async function signInAdminWithGoogle(): Promise<{user: User; idToken: string}> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  const user = result.user;
  if (!isVerifiedOwnerUser(user)) {
    await signOut(auth).catch(() => {});
    throw new Error(
      `Access restricted. Sign in with the authorized owner account (${ADMIN_OWNER_EMAIL}).`,
    );
  }
  const idToken = await user.getIdToken(true);
  return {user, idToken};
}

export async function reauthenticateAdminWithGoogle(): Promise<{user: User; idToken: string}> {
  const current = auth.currentUser;
  const result = current
    ? await reauthenticateWithPopup(current, googleAuthProvider)
    : await signInWithPopup(auth, googleAuthProvider);
  const user = result.user;
  if (!isVerifiedOwnerUser(user)) {
    await signOut(auth).catch(() => {});
    throw new Error(
      `Access restricted. Re-authenticate with the authorized owner account (${ADMIN_OWNER_EMAIL}).`,
    );
  }
  const idToken = await user.getIdToken(true);
  return {user, idToken};
}

export async function signOutAdminGoogle(): Promise<void> {
  await signOut(auth);
}

export function subscribeAdminAuthState(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function fetchPublicAdminSetupStatus(): Promise<{setupComplete: boolean}> {
  const path = 'public_meta/admin_status';
  try {
    const snap = await getDocFromServer(doc(db, 'public_meta', 'admin_status'));
    if (!snap.exists()) return {setupComplete: false};
    const data = snap.data() as {setupComplete?: unknown};
    return {setupComplete: data?.setupComplete === true};
  } catch (error) {
    // Retry with cache/standard getDoc before reporting
    try {
      const snap = await getDoc(doc(db, 'public_meta', 'admin_status'));
      if (!snap.exists()) return {setupComplete: false};
      const data = snap.data() as {setupComplete?: unknown};
      return {setupComplete: data?.setupComplete === true};
    } catch {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }
}

export async function fetchPublicSiteConfig(): Promise<Partial<SiteOverrides> | null> {
  const path = 'site_config/main';
  try {
    const snap = await getDoc(doc(db, 'site_config', 'main'));
    if (!snap.exists()) return null;
    return snap.data() as Partial<SiteOverrides>;
  } catch {
    // Non-fatal on public boot; API/defaults remain available
    return null;
  }
}

export interface FirestoreInquiry {
  id: string;
  fullName: string;
  email: string;
  subject: string;
  message: string;
  emailDelivered: boolean;
  read: boolean;
  createdAt: string;
}

export async function fetchInquiriesFromFirestore(): Promise<FirestoreInquiry[]> {
  const colPath = 'inquiries';
  try {
    const q = query(collection(db, colPath), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const rawCreated = data.createdAt as {toDate?: () => Date} | string | undefined;
      const iso =
        rawCreated && typeof rawCreated === 'object' && typeof rawCreated.toDate === 'function'
          ? rawCreated.toDate().toISOString()
          : typeof rawCreated === 'string'
            ? rawCreated
            : new Date().toISOString();
      return {
        id: d.id,
        fullName: typeof data.fullName === 'string' ? data.fullName : '',
        email: typeof data.email === 'string' ? data.email : '',
        subject: typeof data.subject === 'string' ? data.subject : '',
        message: typeof data.message === 'string' ? data.message : '',
        emailDelivered: Boolean(data.emailDelivered),
        read: Boolean(data.read),
        createdAt: iso,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function updateInquiryReadInFirestore(id: string, read: boolean): Promise<void> {
  const docPath = `inquiries/${id}`;
  try {
    await updateDoc(doc(db, 'inquiries', id), {read});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteInquiryFromFirestore(id: string): Promise<void> {
  const docPath = `inquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export {firebaseConfig};
