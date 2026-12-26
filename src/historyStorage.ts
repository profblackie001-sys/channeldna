import type { ChannelAnalysisResult, NavView } from './types';
import { isCurrentAnalysis } from './analysisVersion';

export const HISTORY_STORAGE_KEY = 'channel_dna_history';
export const UI_STATE_STORAGE_KEY = 'channeldna_ui_state';
export const MAX_HISTORY_ITEMS = 20;

/** Minimal storage surface so the logic is unit-testable without a browser. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function analysisKey(item: ChannelAnalysisResult): string {
  return (item.channel.id || item.channel.handle || '').toLowerCase();
}

/**
 * Shrink an analysis for localStorage. Full results are large: up to 200
 * video items, a channelDNA block duplicating most sections,
 * productionResearch (tutorial list + a reusable prompt template that can be
 * tens of KB) and the evidence list. Twenty of those blow the ~5MB
 * localStorage quota, and a single failed setItem used to lose the whole
 * history silently. Levels trade detail for size; level 0 keeps everything
 * the workspace/pack picker normally reads.
 */
export function trimAnalysisForStorage(
  analysis: ChannelAnalysisResult,
  level: 0 | 1 | 2 | 3
): ChannelAnalysisResult {
  const videoCap = [50, 25, 10, 5][level];
  const evidenceCap = [Infinity, 10, 5, 0][level];
  const tutorialCap = [5, 3, 0, 0][level];
  const templateCap = [8000, 4000, 0, 0][level];

  const trimmed: ChannelAnalysisResult = {
    ...analysis,
    videos: (analysis.videos || []).slice(0, videoCap),
    evidenceEngine: (analysis.evidenceEngine || []).slice(0, evidenceCap),
  };

  if (analysis.productionResearch) {
    if (level >= 3) {
      delete trimmed.productionResearch;
    } else {
      trimmed.productionResearch = {
        ...analysis.productionResearch,
        tutorials: (analysis.productionResearch.tutorials || []).slice(0, tutorialCap),
        reusableSkillOrPromptTemplate:
          templateCap > 0
            ? analysis.productionResearch.reusableSkillOrPromptTemplate?.slice(0, templateCap)
            : undefined,
      };
    }
  }
  return trimmed;
}

export interface PersistHistoryResult {
  /** How many analyses actually landed in storage (newest first). */
  savedCount: number;
  /** True when older entries or detail had to be dropped to fit. */
  reduced: boolean;
}

/**
 * Persist history quota-safely: try progressively smaller payloads
 * (fewer entries, more trimming) until one fits. The most recent analysis
 * is in every attempt, so it survives unless storage rejects even a
 * maximally trimmed single entry. Returns null only in that case.
 */
export function persistHistory(
  storage: KeyValueStorage,
  analyses: ChannelAnalysisResult[]
): PersistHistoryResult | null {
  const attempts: Array<{ count: number; level: 0 | 1 | 2 | 3 }> = [
    { count: MAX_HISTORY_ITEMS, level: 0 },
    { count: 10, level: 0 },
    { count: 10, level: 1 },
    { count: 5, level: 1 },
    { count: 3, level: 2 },
    { count: 1, level: 2 },
    { count: 1, level: 3 },
  ];
  for (const attempt of attempts) {
    const slice = analyses.slice(0, attempt.count);
    if (slice.length === 0) {
      try {
        storage.removeItem(HISTORY_STORAGE_KEY);
        return { savedCount: 0, reduced: false };
      } catch {
        return null;
      }
    }
    try {
      const payload = slice.map((item, index) =>
        // Newest entry keeps the most detail; older ones trim one level more.
        trimAnalysisForStorage(item, Math.min(3, attempt.level + (index > 0 ? 1 : 0)) as 0 | 1 | 2 | 3)
      );
      storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(payload));
      return {
        savedCount: slice.length,
        reduced: slice.length < analyses.length || attempt.level > 0,
      };
    } catch {
      // QuotaExceededError or storage unavailable: try the next, smaller payload.
      continue;
    }
  }
  return null;
}

export function loadHistory(storage: KeyValueStorage): ChannelAnalysisResult[] {
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChannelAnalysisResult => Boolean(item?.channel?.handle || item?.channel?.id)
    );
  } catch {
    return [];
  }
}

/**
 * Merge cloud + local analyses by channel. A current-schema copy always
 * beats a stale (pre-fix) copy, even if the stale copy has a newer
 * analyzedAt — otherwise restored history/cloud sync resurrects the exact
 * observations a schema bump was meant to kill. Within the same currency,
 * the most recently analyzed copy wins. An empty cloud snapshot (signed
 * out, listener not yet fired, workspace not ready) must never wipe local
 * history. Stale copies are kept (flagged in the UI for re-analysis), not
 * silently deleted.
 */
export function mergeAnalyses(
  cloudAnalyses: ChannelAnalysisResult[],
  localAnalyses: ChannelAnalysisResult[]
): ChannelAnalysisResult[] {
  const map = new Map<string, ChannelAnalysisResult>();
  for (const item of [...localAnalyses, ...cloudAnalyses]) {
    if (!item?.channel) continue;
    const key = analysisKey(item);
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
      continue;
    }
    const existingCurrent = isCurrentAnalysis(existing);
    const itemCurrent = isCurrentAnalysis(item);
    if (itemCurrent !== existingCurrent) {
      if (itemCurrent) map.set(key, item);
      continue;
    }
    const existingTs = Date.parse(existing.channel.analyzedAt || '') || 0;
    const itemTs = Date.parse(item.channel.analyzedAt || '') || 0;
    if (itemTs > existingTs) map.set(key, item);
  }
  return Array.from(map.values())
    .sort(
      (a, b) =>
        (Date.parse(b.channel.analyzedAt || '') || 0) -
        (Date.parse(a.channel.analyzedAt || '') || 0)
    )
    .slice(0, 30);
}

export interface PersistedUiState {
  view: NavView;
  /** analysisKey() of the last viewed analysis, if any. */
  analysisKey: string | null;
}

const RESTORABLE_VIEWS: NavView[] = [
  'landing',
  'outliers',
  'analysis',
  'channels',
  'tracking',
  'history',
  'mcp',
];

/** Views that need a signed-in account; restored only to re-gate if signed out. */
export const AUTH_GATED_VIEWS: NavView[] = ['outliers', 'tracking', 'mcp'];

export function persistUiState(storage: KeyValueStorage, state: PersistedUiState): void {
  // Never restore into the auth gate or pricing modal.
  if (!RESTORABLE_VIEWS.includes(state.view)) return;
  try {
    storage.setItem(UI_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // UI state is tiny; if this fails storage is unavailable and history
    // persistence will surface its own warning.
  }
}

export function loadUiState(storage: KeyValueStorage): PersistedUiState | null {
  try {
    const raw = storage.getItem(UI_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !RESTORABLE_VIEWS.includes(parsed.view)) return null;
    return {
      view: parsed.view as NavView,
      analysisKey: typeof parsed.analysisKey === 'string' ? parsed.analysisKey : null,
    };
  } catch {
    return null;
  }
}
