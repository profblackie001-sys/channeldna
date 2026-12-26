/**
 * History/UI-state persistence checks (no browser): quota-safe shrinking,
 * trim levels, merge semantics, UI-state restore rules.
 * Run: bun scripts/history-storage-test.ts
 */
import {
  HISTORY_STORAGE_KEY,
  loadHistory,
  loadUiState,
  mergeAnalyses,
  persistHistory,
  persistUiState,
  trimAnalysisForStorage,
  type KeyValueStorage,
} from '../src/historyStorage';
import type { ChannelAnalysisResult } from '../src/types';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean) {
  if (cond) { pass++; console.log(`PASS ${name}`); }
  else { fail++; console.log(`FAIL ${name}`); }
}

function fakeStorage(quotaBytes = Infinity): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      const total = [...data.entries()].reduce(
        (sum, [key, val]) => sum + (key === k ? 0 : val.length),
        v.length
      );
      if (total > quotaBytes) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      data.set(k, v);
    },
    removeItem: (k) => { data.delete(k); },
  };
}

function makeAnalysis(handle: string, analyzedAt: string, videoCount = 200, schemaVersion?: number): ChannelAnalysisResult {
  const videos = Array.from({ length: videoCount }, (_, i) => ({
    id: `vid${i}`,
    channelId: `UC${handle}`,
    url: `https://youtube.com/watch?v=vid${i}`,
    title: `Video ${i} ${'x'.repeat(80)}`,
    publishedAt: '2026-01-01',
    duration: '10:00',
    thumbnailUrl: `https://i.ytimg.com/vi/vid${i}/hqdefault.jpg`,
    observableStructureSummary: 'y'.repeat(300),
  }));
  return {
    schemaVersion,
    channel: {
      id: `UC${handle}`,
      url: `https://youtube.com/@${handle}`,
      name: handle,
      handle: `@${handle}`,
      description: 'd'.repeat(500),
      analyzedAt,
      videoCount,
    },
    videos,
    evidenceEngine: Array.from({ length: 20 }, () => ({
      finding: 'f'.repeat(200), type: 'OBSERVED' as const, confidence: 0.9,
      evidence: ['e'.repeat(200)], sampleSize: 25,
    })),
    productionResearch: {
      status: 'verified-from-tutorials',
      researchedAt: analyzedAt,
      searchQueriesUsed: ['q'],
      isCodeDrivenAnimation: false,
      creationMethodSummary: 'summary',
      detectedToolsAndStack: [],
      workflowSteps: [],
      reusableSkillOrPromptTemplate: 't'.repeat(30000),
      publicResourceLinks: [],
      tutorials: Array.from({ length: 10 }, (_, i) => ({
        videoId: `t${i}`, title: 'tutorial', url: 'https://youtube.com/watch?v=t',
        channelName: 'c', thumbnailUrl: '', viewsFormatted: '1K', publishedAt: '2026-01-01',
      })),
      honestScopeNote: 'note',
    },
  } as unknown as ChannelAnalysisResult;
}

// Trim levels shrink monotonically and keep identity fields.
const big = makeAnalysis('alpha', '2026-12-25T00:00:00Z');
const sizes = ([0, 1, 2, 3] as const).map(
  (level) => JSON.stringify(trimAnalysisForStorage(big, level)).length
);
check('trim levels shrink payload', sizes[0] > sizes[1] && sizes[1] > sizes[2] && sizes[2] > sizes[3]);
check('level 0 caps videos at 50', trimAnalysisForStorage(big, 0).videos.length === 50);
check('level 3 drops productionResearch', trimAnalysisForStorage(big, 3).productionResearch === undefined);
check('trim keeps channel identity', trimAnalysisForStorage(big, 3).channel.handle === '@alpha');
check('trim does not mutate original', big.videos.length === 200);

// Generous quota: everything saved, newest first, round-trips.
{
  const storage = fakeStorage();
  const items = [makeAnalysis('newest', '2026-12-25T00:00:00Z', 25), makeAnalysis('older', '2026-12-24T00:00:00Z', 25)];
  const result = persistHistory(storage, items);
  check('persist under quota saves all', result?.savedCount === 2);
  const loaded = loadHistory(storage);
  check('history round-trips newest first', loaded[0]?.channel.handle === '@newest' && loaded.length === 2);
}

// Tight quota: 20 huge analyses cannot fit; newest must survive.
{
  const storage = fakeStorage(400_000);
  const items = Array.from({ length: 20 }, (_, i) =>
    makeAnalysis(`chan${i}`, `2026-12-${String(25 - i).padStart(2, '0')}T00:00:00Z`)
  );
  const result = persistHistory(storage, items);
  check('tight quota still saves something', result !== null && result.savedCount >= 1);
  check('tight quota reports reduction', result?.reduced === true);
  const loaded = loadHistory(storage);
  check('newest analysis survives quota shrink', loaded[0]?.channel.handle === '@chan0');
  check('stored payload within quota', (storage.data.get(HISTORY_STORAGE_KEY)?.length ?? 0) <= 400_000);
}

// Impossible quota: returns null so caller can warn instead of failing silently.
{
  const storage = fakeStorage(10);
  check('impossible quota returns null', persistHistory(storage, [big]) === null);
}

// Corrupt storage loads as empty, not a crash.
{
  const storage = fakeStorage();
  storage.setItem(HISTORY_STORAGE_KEY, '{not json');
  check('corrupt history loads empty', loadHistory(storage).length === 0);
}

// Merge: empty cloud never wipes local; newest copy per channel wins.
{
  const local = [makeAnalysis('alpha', '2026-12-25T00:00:00Z', 5)];
  check('empty cloud keeps local', mergeAnalyses([], local).length === 1);
  const staleCloud = [makeAnalysis('alpha', '2026-12-20T00:00:00Z', 5)];
  check(
    'newer local beats stale cloud',
    mergeAnalyses(staleCloud, local)[0].channel.analyzedAt === '2026-12-25T00:00:00Z'
  );
  const freshCloud = [makeAnalysis('alpha', '2026-12-26T00:00:00Z', 5)];
  check(
    'newer cloud beats stale local',
    mergeAnalyses(freshCloud, local)[0].channel.analyzedAt === '2026-12-26T00:00:00Z'
  );
  // Schema currency beats recency: a newer stale (pre-v4) cloud copy must
  // not resurrect pre-fix observations over an older current local copy.
  const currentLocal = [makeAnalysis('alpha', '2026-12-25T00:00:00Z', 5, 4)];
  const newerStaleCloud = [makeAnalysis('alpha', '2026-12-26T00:00:00Z', 5, 3)];
  check(
    'current local beats newer stale cloud',
    mergeAnalyses(newerStaleCloud, currentLocal)[0].schemaVersion === 4
  );
  const newerCurrentCloud = [makeAnalysis('alpha', '2026-12-26T00:00:00Z', 5, 4)];
  const staleLocal = [makeAnalysis('alpha', '2026-12-25T00:00:00Z', 5, 3)];
  check(
    'current cloud beats stale local',
    mergeAnalyses(newerCurrentCloud, staleLocal)[0].channel.analyzedAt === '2026-12-26T00:00:00Z'
  );
  const other = [makeAnalysis('beta', '2026-12-24T00:00:00Z', 5)];
  const merged = mergeAnalyses(other, local);
  check('merge unions channels newest first', merged.length === 2 && merged[0].channel.handle === '@alpha');
}

// UI state: restorable views round-trip; auth/pricing never persisted.
{
  const storage = fakeStorage();
  persistUiState(storage, { view: 'analysis', analysisKey: 'ucalpha' });
  const loaded = loadUiState(storage);
  check('ui state round-trips', loaded?.view === 'analysis' && loaded?.analysisKey === 'ucalpha');
  persistUiState(storage, { view: 'auth', analysisKey: null });
  check('auth view not persisted over previous', loadUiState(storage)?.view === 'analysis');
  persistUiState(storage, { view: 'pricing', analysisKey: null });
  check('pricing view not persisted over previous', loadUiState(storage)?.view === 'analysis');
  storage.setItem('channeldna_ui_state', JSON.stringify({ view: 'auth', analysisKey: null }));
  check('stored auth view rejected on load', loadUiState(storage) === null);
}

console.log(`\n${pass} pass, ${fail} fail`);
if (fail > 0) process.exit(1);
