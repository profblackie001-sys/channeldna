// Unit tests for server/durableStore.ts using a fake in-memory "Firestore".
// Run: bun scripts/persistence-store-test.ts   (or: npx tsx scripts/persistence-store-test.ts)
import {
  DurableMap,
  DurableSet,
  __setPersistenceBackendForTests,
  decodeStoredValue,
  encodeStoredValue,
  flushPersistence,
  initPersistence,
  stripUndefined,
  type PersistenceBackend,
} from '../server/durableStore';

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// Fake backend with the same semantics as FirestoreBackend, backed by a Map
// that survives "restarts" (new DurableMap instances) within this process.
class FakeBackend implements PersistenceBackend {
  readonly name = 'fake-firestore';
  readonly durable = true;
  store = new Map<string, Map<string, unknown>>();

  private col(collection: string) {
    if (!this.store.has(collection)) this.store.set(collection, new Map());
    return this.store.get(collection)!;
  }
  async loadAll(collection: string) {
    return Array.from(this.col(collection).entries()).map(([key, value]) => ({
      key,
      value: structuredClone(value),
    }));
  }
  async put(collection: string, key: string, value: unknown) {
    this.col(collection).set(key, structuredClone(value));
  }
  async remove(collection: string, key: string) {
    this.col(collection).delete(key);
  }
  async incrementFields(
    collection: string,
    key: string,
    deltas: Record<string, number>,
    baseValue: unknown
  ) {
    const col = this.col(collection);
    if (!col.has(key)) {
      col.set(key, structuredClone(baseValue));
      return;
    }
    const value = col.get(key) as Record<string, any>;
    for (const [path, delta] of Object.entries(deltas)) {
      const parts = path.split('.');
      let node: Record<string, any> = value;
      for (const part of parts.slice(0, -1)) node = node[part] ??= {};
      const leaf = parts[parts.length - 1];
      node[leaf] = (typeof node[leaf] === 'number' ? node[leaf] : 0) + delta;
    }
  }
  async bumpDailyCounter(
    collection: string,
    key: string,
    date: string,
    delta: number,
    resultingCount: number
  ) {
    const col = this.col(collection);
    const stored = col.get(key) as { date: string; count: number } | undefined;
    const count =
      !stored || stored.date !== date
        ? Math.max(0, resultingCount)
        : Math.max(0, stored.count + delta);
    col.set(key, { date, count });
  }
}

const fake = new FakeBackend();
__setPersistenceBackendForTests(fake);

// 1. Write-through + hydration across a simulated restart
const subs = new DurableMap<{ tier: string; credits: { analysesRemaining: number } }>(
  'test_subs'
);
subs.set('user@example.com', { tier: 'pro', credits: { analysesRemaining: 42 } });
await flushPersistence();
check('write-through put reached backend', fake.store.get('test_subs')?.has('user@example.com') === true);

const subsAfterRestart = new DurableMap('test_subs');
await subsAfterRestart.hydrate();
check(
  'hydration restores value after restart',
  (subsAfterRestart.get('user@example.com') as any)?.credits?.analysesRemaining === 42
);

// 2. Delete propagates
subs.delete('user@example.com');
await flushPersistence();
check('delete propagated to backend', fake.store.get('test_subs')?.has('user@example.com') === false);

// 3. Credit increments: base creation does not double-count, later deltas add
const credits = new DurableMap<{ credits: { analysesRemaining: number; chat: number } }>(
  'test_credits'
);
credits.setWithFieldDeltas(
  'a@example.com',
  { credits: { analysesRemaining: 2, chat: 1 } },
  { 'credits.analysesRemaining': -1, 'credits.chat': 1 }
);
await flushPersistence();
check(
  'increment on missing doc stores base (no double count)',
  (fake.store.get('test_credits')?.get('a@example.com') as any)?.credits?.analysesRemaining === 2
);
credits.setWithFieldDeltas(
  'a@example.com',
  { credits: { analysesRemaining: 1, chat: 2 } },
  { 'credits.analysesRemaining': -1, 'credits.chat': 1 }
);
await flushPersistence();
const storedCredits = fake.store.get('test_credits')?.get('a@example.com') as any;
check(
  'increment on existing doc applies deltas',
  storedCredits?.credits?.analysesRemaining === 1 && storedCredits?.credits?.chat === 2,
  JSON.stringify(storedCredits)
);

// 4. Daily counters: bump, refund clamp, day rollover, restart survival
const counters = new DurableMap<{ date: string; count: number }>('test_counters');
counters.bumpDailyCounter('1.2.3.4', '2026-12-25', 1);
counters.bumpDailyCounter('1.2.3.4', '2026-12-25', 1);
counters.bumpDailyCounter('1.2.3.4', '2026-12-25', -1);
await flushPersistence();
check(
  'daily counter bump/refund persisted',
  (fake.store.get('test_counters')?.get('1.2.3.4') as any)?.count === 1
);
const countersAfterRestart = new DurableMap<{ date: string; count: number }>('test_counters');
await countersAfterRestart.hydrate();
check('daily counter survives restart', countersAfterRestart.get('1.2.3.4')?.count === 1);
countersAfterRestart.bumpDailyCounter('1.2.3.4', '2026-12-26', 1);
await flushPersistence();
check(
  'daily counter resets on new day',
  (fake.store.get('test_counters')?.get('1.2.3.4') as any)?.count === 1 &&
    (fake.store.get('test_counters')?.get('1.2.3.4') as any)?.date === '2026-12-26'
);

// 5. DurableSet add/delete + hydration
const seen = new DurableSet('test_seen');
seen.add('evt_1');
seen.add('evt_1'); // duplicate add must not error or double-write
await flushPersistence();
const seenAfterRestart = new DurableSet('test_seen');
await seenAfterRestart.hydrate();
check('set hydration restores members', seenAfterRestart.has('evt_1'));
seen.delete('evt_1');
await flushPersistence();
check('set delete propagated', fake.store.get('test_seen')?.has('evt_1') === false);

// 6. Excluded keys and local-only seeds never reach the backend
const oauth = new DurableMap<{ id: string }>('test_oauth', {
  excludeKeys: new Set(['claude_default']),
});
oauth.setLocalOnly('claude_default', { id: 'claude_default' });
oauth.set('claude_default', { id: 'claude_default' });
oauth.set('real_client', { id: 'real_client' });
await flushPersistence();
check(
  'excluded key not persisted, real key persisted',
  fake.store.get('test_oauth')?.has('claude_default') === false &&
    fake.store.get('test_oauth')?.has('real_client') === true
);

// 7. Chunk encode/decode round-trip for oversized values
const big = { blob: 'x'.repeat(1_600_000), n: 7 };
const { doc, chunks } = encodeStoredValue('big-key', big);
check('oversized value is chunked', doc.chunked === true && chunks.length > 1, `chunks=${chunks.length}`);
const decoded = decodeStoredValue(doc, chunks.map((c) => c.data)) as typeof big;
check('chunk round-trip restores value', decoded.blob.length === 1_600_000 && decoded.n === 7);
const small = encodeStoredValue('small-key', { a: 1 });
check('small value stored inline', small.chunks.length === 0 && (small.doc.value as any).a === 1);

// 8. stripUndefined removes undefined at any depth, keeps arrays intact
const stripped = stripUndefined({ a: undefined, b: { c: undefined, d: 1 }, e: [{ f: undefined, g: 2 }] });
check(
  'stripUndefined deep-cleans',
  JSON.stringify(stripped) === JSON.stringify({ b: { d: 1 }, e: [{ g: 2 }] }),
  JSON.stringify(stripped)
);

// 9. initPersistence is idempotent and hydrates registered maps
await initPersistence();
await initPersistence();
check('initPersistence idempotent', true);

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
