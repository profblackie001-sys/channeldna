import crypto from 'crypto';
import { cert, applicationDefault, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

/**
 * Durable write-through store (Phase 2 persistence).
 *
 * The server's state used to live only in in-memory Maps, so every restart
 * (Render redeploy / spin-down) wiped subscriptions, usage counters, API
 * keys, blueprints, chats and gift passes.
 *
 * `DurableMap` / `DurableSet` keep the exact same synchronous Map/Set API the
 * engines already use, but mirror every mutation to Firestore when a service
 * account is configured:
 *
 *   FIREBASE_SERVICE_ACCOUNT_JSON  - full service-account JSON (or base64 of it)
 *   GOOGLE_APPLICATION_CREDENTIALS - path to a service-account JSON file
 *
 * When neither is set (local dev, and production until the credential is
 * added on Render) the backend is a no-op and behaviour is identical to the
 * old in-memory-only server, apart from a loud startup warning.
 *
 * Documents are stored as `{ key, value, updatedAt }` under a SHA-256 of the
 * map key, so arbitrary keys (emails, IPs, handles, hashes) are always valid
 * Firestore document IDs and the original key stays readable in the console.
 * Values whose JSON exceeds the Firestore 1 MiB document limit are split into
 * chunk documents in the same collection and reassembled on load.
 *
 * Admin SDK access bypasses Firestore security rules; the `server_*`
 * collections stay default-denied to client SDKs. See docs/PERSISTENCE.md.
 */

export interface PersistenceBackend {
  readonly name: string;
  readonly durable: boolean;
  loadAll(collection: string): Promise<Array<{ key: string; value: unknown }>>;
  put(collection: string, key: string, value: unknown): Promise<void>;
  remove(collection: string, key: string): Promise<void>;
  /** Atomically add `deltas` (dot-path -> delta) to the stored value.
   *  If no document exists yet, `baseValue` (which already includes the
   *  deltas) is stored instead, so nothing is double-counted. */
  incrementFields(
    collection: string,
    key: string,
    deltas: Record<string, number>,
    baseValue: unknown
  ): Promise<void>;
  /** Atomically bump a `{ date, count }` daily counter by `delta`
   *  (resetting when the stored date differs). `resultingCount` is the
   *  caller's local count after the bump, used when creating the doc. */
  bumpDailyCounter(
    collection: string,
    key: string,
    date: string,
    delta: number,
    resultingCount: number
  ): Promise<void>;
}

class MemoryBackend implements PersistenceBackend {
  readonly name = 'memory (not durable)';
  readonly durable = false;
  async loadAll(): Promise<Array<{ key: string; value: unknown }>> {
    return [];
  }
  async put(): Promise<void> {}
  async remove(): Promise<void> {}
  async incrementFields(): Promise<void> {}
  async bumpDailyCounter(): Promise<void> {}
}

// ---------------------------------------------------------------------------
// Chunking for values larger than a Firestore document
// ---------------------------------------------------------------------------

const CHUNK_THRESHOLD_BYTES = 700_000;
const CHUNK_SIZE_CHARS = 500_000;

export function encodeStoredValue(key: string, value: unknown): {
  doc: Record<string, unknown>;
  chunks: Array<{ index: number; data: string }>;
} {
  const json = JSON.stringify(value ?? null);
  if (Buffer.byteLength(json, 'utf8') <= CHUNK_THRESHOLD_BYTES) {
    return { doc: { key, value: value ?? null, updatedAt: Date.now() }, chunks: [] };
  }
  const chunks: Array<{ index: number; data: string }> = [];
  for (let i = 0; i < json.length; i += CHUNK_SIZE_CHARS) {
    chunks.push({ index: chunks.length, data: json.slice(i, i + CHUNK_SIZE_CHARS) });
  }
  return {
    doc: { key, chunked: true, chunkCount: chunks.length, updatedAt: Date.now() },
    chunks,
  };
}

export function decodeStoredValue(
  doc: Record<string, unknown>,
  chunkData: string[]
): unknown {
  if (doc.chunked) {
    return JSON.parse(chunkData.join(''));
  }
  return doc.value ?? null;
}

/** Firestore rejects `undefined` anywhere in a document. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function docIdForKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

function applyDeltas(target: Record<string, any>, deltas: Record<string, number>): void {
  for (const [path, delta] of Object.entries(deltas)) {
    const parts = path.split('.');
    let node: Record<string, any> = target;
    for (const part of parts.slice(0, -1)) {
      if (!node[part] || typeof node[part] !== 'object') node[part] = {};
      node = node[part];
    }
    const leaf = parts[parts.length - 1];
    const current = typeof node[leaf] === 'number' ? node[leaf] : 0;
    node[leaf] = current + delta;
  }
}

export class FirestoreBackend implements PersistenceBackend {
  readonly name = 'firestore';
  readonly durable = true;
  constructor(private db: Firestore) {}

  private col(collection: string) {
    return this.db.collection(collection);
  }

  async loadAll(collection: string): Promise<Array<{ key: string; value: unknown }>> {
    const snap = await this.col(collection).get();
    const chunkDocs = new Map<string, Map<number, string>>();
    const mainDocs: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const doc of snap.docs) {
      const data = doc.data() as Record<string, unknown>;
      if (typeof data.chunkOf === 'string') {
        const byIndex = chunkDocs.get(data.chunkOf) || new Map<number, string>();
        byIndex.set(Number(data.index), String(data.data ?? ''));
        chunkDocs.set(data.chunkOf, byIndex);
      } else if (typeof data.key === 'string') {
        mainDocs.push({ id: doc.id, data });
      }
    }
    const out: Array<{ key: string; value: unknown }> = [];
    for (const { id, data } of mainDocs) {
      try {
        const byIndex = chunkDocs.get(id);
        const ordered = byIndex
          ? Array.from(byIndex.entries())
              .sort((a, b) => a[0] - b[0])
              .map(([, chunk]) => chunk)
          : [];
        out.push({ key: String(data.key), value: decodeStoredValue(data, ordered) });
      } catch (err) {
        console.warn(`[Persistence] Skipping unreadable doc ${collection}/${id}:`, err);
      }
    }
    return out;
  }

  async put(collection: string, key: string, value: unknown): Promise<void> {
    const id = docIdForKey(key);
    const { doc, chunks } = encodeStoredValue(key, stripUndefined(value));
    const batch = this.db.batch();
    batch.set(this.col(collection).doc(id), doc);
    for (const chunk of chunks) {
      batch.set(this.col(collection).doc(`${id}_chunk_${chunk.index}`), {
        chunkOf: id,
        index: chunk.index,
        data: chunk.data,
      });
    }
    await batch.commit();
    if (chunks.length === 0) {
      // A previous oversized version may have left chunk docs behind.
      await this.deleteChunks(collection, id);
    }
  }

  private async deleteChunks(collection: string, id: string): Promise<void> {
    const snap = await this.col(collection).where('chunkOf', '==', id).get();
    if (snap.empty) return;
    const batch = this.db.batch();
    snap.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();
  }

  async remove(collection: string, key: string): Promise<void> {
    const id = docIdForKey(key);
    await this.col(collection).doc(id).delete();
    await this.deleteChunks(collection, id);
  }

  async incrementFields(
    collection: string,
    key: string,
    deltas: Record<string, number>,
    baseValue: unknown
  ): Promise<void> {
    const ref = this.col(collection).doc(docIdForKey(key));
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) {
        const { doc } = encodeStoredValue(key, stripUndefined(baseValue));
        tx.set(ref, doc);
        return;
      }
      const data = snap.data() as Record<string, unknown>;
      if (data.chunked) {
        // Counter-bearing docs (subscriptions) are small; if one ever grows
        // past the chunk threshold, fall back to storing the caller's copy.
        const { doc } = encodeStoredValue(key, stripUndefined(baseValue));
        tx.set(ref, doc);
        return;
      }
      const value = (data.value ?? {}) as Record<string, any>;
      applyDeltas(value, deltas);
      tx.set(ref, { key, value: stripUndefined(value), updatedAt: Date.now() });
    });
  }

  async bumpDailyCounter(
    collection: string,
    key: string,
    date: string,
    delta: number,
    resultingCount: number
  ): Promise<void> {
    const ref = this.col(collection).doc(docIdForKey(key));
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const stored = snap.exists
        ? ((snap.data() as Record<string, unknown>).value as
            | { date?: string; count?: number }
            | undefined)
        : undefined;
      let count: number;
      if (!stored || stored.date !== date) {
        // New day (or first write): trust the caller's local count, which
        // already includes this bump and any same-day bumps this instance
        // made before the doc existed.
        count = Math.max(0, resultingCount);
      } else {
        count = Math.max(0, (stored.count || 0) + delta);
      }
      tx.set(ref, { key, value: { date, count }, updatedAt: Date.now() });
    });
  }
}

// ---------------------------------------------------------------------------
// Backend selection
// ---------------------------------------------------------------------------

let backend: PersistenceBackend | null = null;
let backendWarningShown = false;

function parseServiceAccount(raw: string): Record<string, any> | null {
  const trimmed = raw.trim();
  const candidates = [trimmed];
  if (!trimmed.startsWith('{')) {
    try {
      candidates.push(Buffer.from(trimmed, 'base64').toString('utf8'));
    } catch {
      // fall through
    }
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && parsed.project_id && parsed.private_key) {
        if (typeof parsed.private_key === 'string') {
          parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
        }
        return parsed;
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function createBackend(): PersistenceBackend {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  try {
    let app: App | null = null;
    const existing = getApps().find((a) => a.name === 'channeldna-persistence');
    if (existing) {
      app = existing;
    } else if (serviceAccountJson) {
      const serviceAccount = parseServiceAccount(serviceAccountJson);
      if (!serviceAccount) {
        console.warn(
          '[Persistence] FIREBASE_SERVICE_ACCOUNT_JSON is set but could not be parsed as a ' +
            'service-account JSON (or base64 of it). Falling back to in-memory state.'
        );
        return new MemoryBackend();
      }
      app = initializeApp(
        { credential: cert(serviceAccount), projectId: serviceAccount.project_id },
        'channeldna-persistence'
      );
    } else if (credentialsPath) {
      app = initializeApp({ credential: applicationDefault() }, 'channeldna-persistence');
    }
    if (app) {
      // ChannelDNA's Firestore is a named database (see firebase-applet-config.json
      // firestoreDatabaseId), not the "(default)" database. Using the default
      // here fails with NOT_FOUND in production.
      const databaseId =
        process.env.FIRESTORE_DATABASE_ID?.trim() ||
        'ai-studio-channeldna-340b1713-1266-401e-a43c-7eede30a3fbb';
      const db = getFirestore(app, databaseId);
      db.settings({ ignoreUndefinedProperties: true });
      console.log(`[Persistence] Firestore persistence enabled (database: ${databaseId}).`);
      return new FirestoreBackend(db);
    }
  } catch (err) {
    console.warn('[Persistence] Failed to initialise Firestore persistence:', err);
    return new MemoryBackend();
  }
  if (!backendWarningShown) {
    backendWarningShown = true;
    console.warn(
      '[Persistence] WARNING: FIREBASE_SERVICE_ACCOUNT_JSON is not configured, so subscriptions, ' +
        'usage counters, API keys, blueprints, chats and gift passes are kept in memory only ' +
        'and will be LOST on restart. See docs/PERSISTENCE.md to enable Firestore persistence.'
    );
  }
  return new MemoryBackend();
}

export function getPersistenceBackend(): PersistenceBackend {
  if (!backend) backend = createBackend();
  return backend;
}

export function isPersistenceDurable(): boolean {
  return getPersistenceBackend().durable;
}

/** Test hook: inject a fake backend. Not used in production code paths. */
export function __setPersistenceBackendForTests(fake: PersistenceBackend | null): void {
  backend = fake;
}

// ---------------------------------------------------------------------------
// Write queue (per collection+key ordering, fire-and-forget from sync code)
// ---------------------------------------------------------------------------

const writeChains = new Map<string, Promise<void>>();

function enqueue(collection: string, key: string, op: () => Promise<void>): void {
  const chainKey = `${collection}\u0000${key}`;
  const previous = writeChains.get(chainKey) || Promise.resolve();
  const next = previous
    .then(op)
    .catch((err) => {
      console.warn(`[Persistence] Write failed for ${collection} key=${key}:`, err?.message || err);
    })
    .finally(() => {
      if (writeChains.get(chainKey) === next) writeChains.delete(chainKey);
    });
  writeChains.set(chainKey, next);
}

/** Wait for all queued writes. Used on shutdown and in tests. */
export async function flushPersistence(timeoutMs = 5000): Promise<void> {
  const pending = Array.from(writeChains.values());
  if (pending.length === 0) return;
  await Promise.race([
    Promise.allSettled(pending),
    new Promise((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

let shutdownHooksInstalled = false;
function installShutdownHooks(): void {
  if (shutdownHooksInstalled || !getPersistenceBackend().durable) return;
  shutdownHooksInstalled = true;
  for (const signal of ['SIGTERM', 'SIGINT'] as const) {
    process.once(signal, () => {
      flushPersistence()
        .catch(() => undefined)
        .finally(() => process.exit(0));
    });
  }
}

// ---------------------------------------------------------------------------
// DurableMap / DurableSet
// ---------------------------------------------------------------------------

interface DurableMapOptions<V> {
  /** Keys that live only in memory (e.g. seeded defaults with hardcoded data). */
  excludeKeys?: Set<string>;
  /** Transform a stored value on hydration (e.g. merge with defaults). */
  deserialize?: (key: string, value: unknown) => V;
}

const hydrators: Array<() => Promise<void>> = [];

export class DurableMap<V> extends Map<string, V> {
  constructor(
    private collection: string,
    private options: DurableMapOptions<V> = {}
  ) {
    super();
    hydrators.push(() => this.hydrate());
  }

  private isExcluded(key: string): boolean {
    return Boolean(this.options.excludeKeys?.has(key));
  }

  async hydrate(): Promise<void> {
    const store = getPersistenceBackend();
    if (!store.durable) return;
    try {
      const rows = await store.loadAll(this.collection);
      for (const { key, value } of rows) {
        if (this.isExcluded(key)) continue;
        const decoded = this.options.deserialize
          ? this.options.deserialize(key, value)
          : (value as V);
        // Stored state wins over anything seeded locally before hydration.
        super.set(key, decoded);
      }
      if (rows.length > 0) {
        console.log(`[Persistence] Hydrated ${rows.length} doc(s) from ${this.collection}.`);
      }
    } catch (err) {
      console.warn(`[Persistence] Hydration failed for ${this.collection}:`, err);
    }
  }

  /** Set without write-through: for seeded defaults and lazily-created
   *  default state that should not overwrite (or pre-date) stored docs.
   *  The first real mutation persists the full value. */
  setLocalOnly(key: string, value: V): this {
    super.set(key, value);
    return this;
  }

  set(key: string, value: V): this {
    super.set(key, value);
    if (!this.isExcluded(key)) {
      enqueue(this.collection, key, () => getPersistenceBackend().put(this.collection, key, value));
    }
    return this;
  }

  delete(key: string): boolean {
    const existed = super.delete(key);
    if (!this.isExcluded(key)) {
      enqueue(this.collection, key, () => getPersistenceBackend().remove(this.collection, key));
    }
    return existed;
  }

  clear(): void {
    const keys = Array.from(this.keys());
    super.clear();
    for (const key of keys) {
      if (!this.isExcluded(key)) {
        enqueue(this.collection, key, () => getPersistenceBackend().remove(this.collection, key));
      }
    }
  }

  /** Set locally and persist as atomic field increments (for counters
   *  embedded in a larger document, e.g. subscription credits). */
  setWithFieldDeltas(key: string, value: V, deltas: Record<string, number>): this {
    super.set(key, value);
    if (!this.isExcluded(key) && Object.keys(deltas).length > 0) {
      enqueue(this.collection, key, () =>
        getPersistenceBackend().incrementFields(this.collection, key, deltas, value)
      );
    }
    return this;
  }

  /** Bump a `{ date, count }` daily counter locally and persist the bump as
   *  an atomic transaction so concurrent instances do not lose increments. */
  bumpDailyCounter(key: string, date: string, delta: number): { date: string; count: number } {
    const existing = this.get(key) as { date: string; count: number } | undefined;
    const count =
      existing && existing.date === date ? Math.max(0, existing.count + delta) : Math.max(0, delta);
    const entry = { date, count };
    super.set(key, entry as V);
    if (!this.isExcluded(key)) {
      enqueue(this.collection, key, () =>
        getPersistenceBackend().bumpDailyCounter(this.collection, key, date, delta, count)
      );
    }
    return entry;
  }
}

interface DurableSetOptions {
  /** Drop (and delete) entries older than this on hydration. */
  maxAgeMs?: number;
}

export class DurableSet extends Set<string> {
  constructor(
    private collection: string,
    private options: DurableSetOptions = {}
  ) {
    super();
    hydrators.push(() => this.hydrate());
  }

  async hydrate(): Promise<void> {
    const store = getPersistenceBackend();
    if (!store.durable) return;
    try {
      const rows = await store.loadAll(this.collection);
      const now = Date.now();
      for (const { key, value } of rows) {
        const at = (value as { at?: number } | null)?.at;
        if (this.options.maxAgeMs && typeof at === 'number' && now - at > this.options.maxAgeMs) {
          enqueue(this.collection, key, () => store.remove(this.collection, key));
          continue;
        }
        super.add(key);
      }
      if (rows.length > 0) {
        console.log(`[Persistence] Hydrated ${rows.length} doc(s) from ${this.collection}.`);
      }
    } catch (err) {
      console.warn(`[Persistence] Hydration failed for ${this.collection}:`, err);
    }
  }

  add(key: string): this {
    const isNew = !this.has(key);
    super.add(key);
    if (isNew) {
      enqueue(this.collection, key, () =>
        getPersistenceBackend().put(this.collection, key, { at: Date.now() })
      );
    }
    return this;
  }

  delete(key: string): boolean {
    const existed = super.delete(key);
    enqueue(this.collection, key, () => getPersistenceBackend().remove(this.collection, key));
    return existed;
  }

  clear(): void {
    const keys = Array.from(this);
    super.clear();
    for (const key of keys) {
      enqueue(this.collection, key, () => getPersistenceBackend().remove(this.collection, key));
    }
  }
}

/** Register a custom hydration step (e.g. the API usage log array). */
export function registerHydrator(fn: () => Promise<void>): void {
  hydrators.push(fn);
}

/** Persist an arbitrary JSON value under a fixed key (write-through). */
export function persistValue(collection: string, key: string, value: unknown): void {
  enqueue(collection, key, () => getPersistenceBackend().put(collection, key, value));
}

export async function loadPersistedValue(
  collection: string,
  key: string
): Promise<unknown | null> {
  const store = getPersistenceBackend();
  if (!store.durable) return null;
  const rows = await store.loadAll(collection);
  const row = rows.find((r) => r.key === key);
  return row ? row.value : null;
}

let persistenceInitialised = false;

/**
 * Hydrate every registered DurableMap/DurableSet from Firestore.
 * Call once at startup, before the HTTP server starts listening, so no
 * request can observe pre-hydration (empty) state. Safe to call when
 * Firestore is unconfigured: it just logs the fallback warning.
 */
export async function initPersistence(): Promise<void> {
  if (persistenceInitialised) return;
  persistenceInitialised = true;
  const store = getPersistenceBackend();
  installShutdownHooks();
  if (!store.durable) return;
  await Promise.all(hydrators.map((fn) => fn().catch(() => undefined)));
}
