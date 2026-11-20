import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

/**
 * Same-origin Firebase Auth proxy (`/__/auth/handler`) enables popup-free mobile
 * `signInWithRedirect`, but requires `https://<your-domain>/__/auth/handler` to be added
 * under Authorized redirect URIs in Google Cloud Console first.
 * Opt in by setting `VITE_ENABLE_SAME_ORIGIN_AUTH=true` once that URI is saved.
 */
export function shouldUseSameOriginAuthProxy(): boolean {
  if (typeof window === 'undefined') return false;
  if ((import.meta as { env?: Record<string, string | undefined> }).env?.VITE_ENABLE_SAME_ORIGIN_AUTH !== 'true') {
    return false;
  }
  try {
    if (window.self !== window.top) return false;
  } catch {
    return false;
  }
  const { protocol, hostname } = window.location;
  if (protocol !== 'https:') return false;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return false;
  if (hostname.endsWith('.run.app')) return false;
  return true;
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPhone|iPad|iPod|Android|Mobile|CriOS|FxiOS/i.test(navigator.userAgent);
}

export function shouldUseRedirectAuth(): boolean {
  return shouldUseSameOriginAuthProxy() && isMobileBrowser();
}

const effectiveFirebaseConfig = shouldUseSameOriginAuthProxy()
  ? { ...firebaseConfig, authDomain: window.location.host }
  : firebaseConfig;

const app = initializeApp(effectiveFirebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatFriendlyFirestoreError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("Quota exceeded for quota metric 'Free daily read units")) {
    return `Daily free Firestore read quota reached. Upgrade or manage database quota at https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;
  }
  if (raw.toLowerCase().includes('quota exceeded')) {
    return 'Firestore daily quota exceeded. Free tier limits reset daily.';
  }
  if (raw.toLowerCase().includes('the client is offline')) {
    return 'Cloud sync unavailable while offline. Changes stay saved locally.';
  }
  return raw;
}

/**
 * Startup connectivity validation against Firestore backend.
 */
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: client is offline.');
    }
  }
}

testConnection();

/**
 * Normalizes any raw channel ID or handle into a strict Firestore-safe ID matching ^[a-zA-Z0-9_-]+$ (1..128 chars).
 */
export function toValidDocId(rawId: string, fallbackPrefix = 'ch'): string {
  const sanitized = String(rawId || '')
    .trim()
    .replace(/^@/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!sanitized) {
    return `${fallbackPrefix}_${Date.now()}`.slice(0, 128);
  }
  return sanitized.slice(0, 128);
}

export function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const str = typeof val === 'string' ? val.trim() : String(val ?? '').trim();
  const effective = str || fallback;
  return effective.slice(0, maxLen);
}

/**
 * Recursively strips undefined values (which Firestore rejects) while preserving plain objects, arrays, numbers, booleans, strings, and nulls.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== null && proto !== Object.prototype) {
      return value;
    }
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, any>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}
