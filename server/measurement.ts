/**
 * Phase 3 measurement: product analytics funnel, AI cost metering and
 * server error tracking. Privacy-light and self-hosted:
 * - No third-party trackers, no raw IPs, no email addresses stored.
 *   Users are keyed by a salted SHA-256 hash (ANALYTICS_HASH_SALT env).
 * - Daily aggregates + capped recent logs in DurableMaps, so they survive
 *   restarts when Firestore persistence is active (docs/PERSISTENCE.md)
 *   and fall back to in-memory otherwise.
 * - Writes are debounced (max ~1 write / 2s / doc) to bound Firestore cost.
 * See docs/MEASUREMENT.md.
 */
import crypto from 'crypto';
import { AsyncLocalStorage } from 'async_hooks';
import type { Request, Response, NextFunction } from 'express';
import { DurableMap, DurableSet, isPersistenceDurable } from './durableStore';
import { estimateCostUsd } from './aiPricing';

export type AnalyticsEventName =
  | 'landing_view'
  | 'analyze_started'
  | 'analyze_completed'
  | 'analyze_failed'
  | 'signup_completed'
  | 'checkout_started'
  | 'subscription_activated'
  | 'api_key_created'
  | 'mcp_call'
  | 'export_used'
  | 'track_channel'
  | 'alert_created'
  | 'pack_generated';

const RECENT_EVENTS_CAP = 500;
const ERROR_LOG_CAP = 200;
const MAX_TRACKED_USERS_PER_DAY = 5000;
const PERSIST_DEBOUNCE_MS = 2000;

export function hashId(value: string): string {
  const salt = process.env.ANALYTICS_HASH_SALT || 'channeldna-analytics';
  return crypto.createHash('sha256').update(`${salt}:${value.toLowerCase().trim()}`).digest('hex').slice(0, 16);
}

function todayUtc(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function lastNDates(days: number): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 86_400_000);
    dates.push(todayUtc(d));
  }
  return dates;
}

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------

interface AnalyticsDay {
  date: string;
  events: Record<string, number>;
  /** hashed user id -> 1, for distinct-active-user estimate (capped). */
  users: Record<string, number>;
}

interface RecentEvent {
  at: string;
  name: string;
  user?: string;
  props?: Record<string, string | number | boolean>;
}

interface AiFeatureDay {
  calls: number;
  failures: number;
  inputTokens: number;
  outputTokens: number;
  estimatedCalls: number;
  costUsd: number;
}

interface AiCostDay {
  date: string;
  byFeature: Record<string, AiFeatureDay>;
  byProviderModel: Record<string, AiFeatureDay>;
  byUser: Record<string, { calls: number; costUsd: number }>;
  totals: AiFeatureDay;
}

export interface CapturedError {
  at: string;
  type: string;
  route?: string;
  feature?: string;
  message: string;
  stack?: string;
}

const analyticsDaily = new DurableMap<AnalyticsDay>('server_analytics_daily');
const analyticsRecent = new DurableMap<{ log: RecentEvent[] }>('server_analytics_recent');
const aiCostDaily = new DurableMap<AiCostDay>('server_ai_cost_daily');
const errorLog = new DurableMap<{ log: CapturedError[] }>('server_error_log');
const seenUsers = new DurableSet('server_analytics_seen_users');

// Debounced write-through: mutate locally, persist at most every 2s per doc.
const persistTimers = new Map<string, NodeJS.Timeout>();
function schedulePersist<T>(store: DurableMap<T>, key: string): void {
  const id = `${(store as any).collection}:${key}`;
  if (persistTimers.has(id)) return;
  const timer = setTimeout(() => {
    persistTimers.delete(id);
    const value = store.get(key);
    if (value !== undefined) store.set(key, value);
  }, PERSIST_DEBOUNCE_MS);
  timer.unref?.();
  persistTimers.set(id, timer);
}

/** Flush all debounced measurement writes now (shutdown/tests). */
export function flushMeasurementWrites(): void {
  for (const [id, timer] of persistTimers) {
    clearTimeout(timer);
    const sep = id.lastIndexOf(':');
    const collection = id.slice(0, sep);
    const key = id.slice(sep + 1);
    const store = [analyticsDaily, analyticsRecent, aiCostDaily, errorLog].find(
      (s) => (s as any).collection === collection
    ) as DurableMap<unknown> | undefined;
    const value = store?.get(key);
    if (store && value !== undefined) store.set(key, value);
  }
  persistTimers.clear();
}

// ---------------------------------------------------------------------------
// Request context (feature + hashed user) for AI metering
// ---------------------------------------------------------------------------

interface MeterContext {
  feature: string;
  userHash?: string;
  route?: string;
}

const meterContext = new AsyncLocalStorage<MeterContext>();

export function getMeterContext(): MeterContext | undefined {
  return meterContext.getStore();
}

/** Called by auth middleware once the user is known. */
export function setMeterUser(emailOrId: string): void {
  const ctx = meterContext.getStore();
  if (ctx && emailOrId) ctx.userHash = hashId(emailOrId);
}

function featureForPath(path: string): string {
  if (path.includes('/channel/analyze') || path.includes('/channels/analyze')) return 'channel_analysis';
  if (path.includes('/packs')) return 'next_video_pack';
  if (path.includes('/visual-evidence')) return 'visual_evidence';
  if (path.includes('/blueprint')) return 'blueprint';
  if (path.includes('/chat')) return 'chat';
  if (path.includes('/outliers')) return 'outlier_radar';
  if (path.includes('/thumbnail')) return 'thumbnail_analysis';
  if (path.includes('/video/analyze')) return 'video_analysis';
  if (path.includes('/mcp')) return 'mcp';
  if (path.includes('/niche') || path.includes('/patterns') || path.includes('/research-production')) return 'channel_research';
  return 'other';
}

// ---------------------------------------------------------------------------
// Analytics events
// ---------------------------------------------------------------------------

function sanitizeProps(props?: Record<string, unknown>): Record<string, string | number | boolean> | undefined {
  if (!props) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props).slice(0, 8)) {
    if (typeof value === 'number' || typeof value === 'boolean') out[key] = value;
    else if (typeof value === 'string') out[key] = value.slice(0, 80);
  }
  return Object.keys(out).length ? out : undefined;
}

export function recordEvent(
  name: AnalyticsEventName,
  options: { userId?: string; userHash?: string; props?: Record<string, unknown> } = {}
): void {
  try {
    const date = todayUtc();
    const userHash = options.userHash || (options.userId ? hashId(options.userId) : getMeterContext()?.userHash);
    let day = analyticsDaily.get(date);
    if (!day) {
      day = { date, events: {}, users: {} };
      analyticsDaily.setLocalOnly(date, day);
    }
    day.events[name] = (day.events[name] || 0) + 1;
    if (userHash && (day.users[userHash] || Object.keys(day.users).length < MAX_TRACKED_USERS_PER_DAY)) {
      day.users[userHash] = 1;
    }
    schedulePersist(analyticsDaily, date);

    let recent = analyticsRecent.get('log');
    if (!recent) {
      recent = { log: [] };
      analyticsRecent.setLocalOnly('log', recent);
    }
    recent.log.push({ at: new Date().toISOString(), name, user: userHash, props: sanitizeProps(options.props) });
    if (recent.log.length > RECENT_EVENTS_CAP) recent.log.splice(0, recent.log.length - RECENT_EVENTS_CAP);
    schedulePersist(analyticsRecent, 'log');
  } catch (err) {
    console.warn('[Measurement] recordEvent failed:', (err as Error)?.message || err);
  }
}

/**
 * First time the server sees an authenticated user, count a signup.
 * Signup itself happens client-side in Firebase, so this is a
 * "first authenticated request" approximation (documented in MEASUREMENT.md).
 */
export function noteAuthenticatedUser(email: string): void {
  if (!email) return;
  const userHash = hashId(email);
  if (!seenUsers.has(userHash)) {
    seenUsers.add(userHash);
    recordEvent('signup_completed', { userHash });
  }
}

// ---------------------------------------------------------------------------
// AI cost metering
// ---------------------------------------------------------------------------

export interface AiCallRecord {
  feature?: string;
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimated: boolean;
  success: boolean;
  durationMs?: number;
  userHash?: string;
}

function emptyFeatureDay(): AiFeatureDay {
  return { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0, estimatedCalls: 0, costUsd: 0 };
}

export function recordAiCall(record: AiCallRecord): void {
  try {
    const ctx = getMeterContext();
    const feature = record.feature || ctx?.feature || 'ai_other';
    const userHash = record.userHash || ctx?.userHash;
    const date = todayUtc();
    let day = aiCostDaily.get(date);
    if (!day) {
      day = { date, byFeature: {}, byProviderModel: {}, byUser: {}, totals: emptyFeatureDay() };
      aiCostDaily.setLocalOnly(date, day);
    }
    // Failed attempts usually are not billed; count them, cost them at $0.
    const costUsd = record.success
      ? estimateCostUsd(record.provider, record.model, record.inputTokens, record.outputTokens)
      : 0;
    const buckets = [
      day.totals,
      (day.byFeature[feature] ||= emptyFeatureDay()),
      (day.byProviderModel[`${record.provider}/${record.model}`] ||= emptyFeatureDay()),
    ];
    for (const bucket of buckets) {
      bucket.calls += 1;
      if (!record.success) bucket.failures += 1;
      if (record.estimated) bucket.estimatedCalls += 1;
      bucket.inputTokens += record.inputTokens;
      bucket.outputTokens += record.outputTokens;
      bucket.costUsd = Math.round((bucket.costUsd + costUsd) * 1_000_000) / 1_000_000;
    }
    if (userHash) {
      const user = (day.byUser[userHash] ||= { calls: 0, costUsd: 0 });
      user.calls += 1;
      user.costUsd = Math.round((user.costUsd + costUsd) * 1_000_000) / 1_000_000;
    }
    schedulePersist(aiCostDaily, date);
  } catch (err) {
    console.warn('[Measurement] recordAiCall failed:', (err as Error)?.message || err);
  }
}

// ---------------------------------------------------------------------------
// Error tracking
// ---------------------------------------------------------------------------

function sanitizeText(text: string, maxLength: number): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [redacted]')
    .replace(/\b(sk|pk|whop|api)[-_][A-Za-z0-9_-]{8,}\b/gi, '[redacted-key]')
    .slice(0, maxLength);
}

export function captureError(
  err: unknown,
  context: { route?: string; feature?: string; type?: string } = {}
): void {
  try {
    const error = err instanceof Error ? err : new Error(String(err));
    const ctx = getMeterContext();
    let store = errorLog.get('log');
    if (!store) {
      store = { log: [] };
      errorLog.setLocalOnly('log', store);
    }
    store.log.push({
      at: new Date().toISOString(),
      type: context.type || error.name || 'Error',
      route: context.route || ctx?.route,
      feature: context.feature || ctx?.feature,
      message: sanitizeText(error.message || 'Unknown error', 500),
      stack: error.stack ? sanitizeText(error.stack, 1500) : undefined,
    });
    if (store.log.length > ERROR_LOG_CAP) store.log.splice(0, store.log.length - ERROR_LOG_CAP);
    schedulePersist(errorLog, 'log');
  } catch {
    // Error tracking must never throw.
  }
}

let processHandlersInstalled = false;
export function installProcessErrorHandlers(): void {
  if (processHandlersInstalled) return;
  processHandlersInstalled = true;
  process.on('unhandledRejection', (reason) => {
    console.error('[Measurement] Unhandled rejection:', reason);
    captureError(reason, { type: 'unhandledRejection' });
  });
  // uncaughtException: capture, then preserve Node's default crash behaviour
  // (a process in unknown state should restart, not limp on).
  process.on('uncaughtException', (err) => {
    captureError(err, { type: 'uncaughtException' });
    flushMeasurementWrites();
    console.error('[Measurement] Uncaught exception:', err);
    process.exit(1);
  });
}

// ---------------------------------------------------------------------------
// Express middleware: context + funnel inference + 500 capture
// ---------------------------------------------------------------------------

export function measurementMiddleware(req: Request, res: Response, next: NextFunction): void {
  const path = req.path || req.url || '';
  const ctx: MeterContext = { feature: featureForPath(path), route: `${req.method} ${path}` };
  meterContext.run(ctx, () => {
    const isLanding = req.method === 'GET' && path === '/';
    if (isLanding) recordEvent('landing_view');
    const isAnalyze = req.method === 'POST' && /\/(channel|channels)\/analyze$/.test(path);
    if (isAnalyze) recordEvent('analyze_started');

    res.on('finish', () => {
      const userHash = ctx.userHash;
      if (isAnalyze) {
        if (res.statusCode >= 200 && res.statusCode < 300) recordEvent('analyze_completed', { userHash });
        else if (res.statusCode >= 500) recordEvent('analyze_failed', { userHash, props: { status: res.statusCode } });
      }
      if (req.method === 'POST' && path.endsWith('/billing/checkout') && res.statusCode < 300) {
        recordEvent('checkout_started', { userHash });
      }
      if (req.method === 'POST' && /\/keys$/.test(path) && res.statusCode < 300) {
        recordEvent('api_key_created', { userHash });
      }
      if (req.method === 'POST' && /\/mcp(\/sse)?$/.test(path) && res.statusCode < 300) {
        recordEvent('mcp_call', { userHash });
      }
      if (req.method === 'GET' && /\/blueprint\/[^/]+\/export$/.test(path) && res.statusCode < 300) {
        recordEvent('export_used', { userHash });
      }
      if (res.statusCode >= 500) {
        captureError(new Error(`HTTP ${res.statusCode} on ${ctx.route}`), {
          type: 'http_500',
          route: ctx.route,
          feature: ctx.feature,
        });
      }
    });
    next();
  });
}

// ---------------------------------------------------------------------------
// Admin aggregation
// ---------------------------------------------------------------------------

export function getMetricsSummary(tierCounts: Record<string, number> = {}) {
  const summarizeWindow = (days: number) => {
    const dates = lastNDates(days);
    const funnel: Record<string, number> = {};
    const activeUsers = new Set<string>();
    const aiByFeature: Record<string, AiFeatureDay> = {};
    const aiTotals = emptyFeatureDay();
    const daily: Array<{ date: string; events: Record<string, number>; aiCostUsd: number; aiCalls: number }> = [];

    for (const date of dates) {
      const day = analyticsDaily.get(date);
      if (day) {
        for (const [name, count] of Object.entries(day.events)) {
          funnel[name] = (funnel[name] || 0) + count;
        }
        for (const user of Object.keys(day.users)) activeUsers.add(user);
      }
      const aiDay = aiCostDaily.get(date);
      if (aiDay) {
        for (const [feature, stats] of Object.entries(aiDay.byFeature)) {
          const bucket = (aiByFeature[feature] ||= emptyFeatureDay());
          bucket.calls += stats.calls;
          bucket.failures += stats.failures;
          bucket.inputTokens += stats.inputTokens;
          bucket.outputTokens += stats.outputTokens;
          bucket.estimatedCalls += stats.estimatedCalls;
          bucket.costUsd = Math.round((bucket.costUsd + stats.costUsd) * 1_000_000) / 1_000_000;
        }
        aiTotals.calls += aiDay.totals.calls;
        aiTotals.failures += aiDay.totals.failures;
        aiTotals.inputTokens += aiDay.totals.inputTokens;
        aiTotals.outputTokens += aiDay.totals.outputTokens;
        aiTotals.estimatedCalls += aiDay.totals.estimatedCalls;
        aiTotals.costUsd = Math.round((aiTotals.costUsd + aiDay.totals.costUsd) * 1_000_000) / 1_000_000;
      }
      daily.push({
        date,
        events: day?.events || {},
        aiCostUsd: aiDay?.totals.costUsd || 0,
        aiCalls: aiDay?.totals.calls || 0,
      });
    }
    return { days, funnel, activeUsersEstimate: activeUsers.size, aiByFeature, aiTotals, daily };
  };

  const errors = errorLog.get('log')?.log || [];
  const errorCounts = new Map<string, number>();
  for (const error of errors) {
    const key = `${error.type}: ${error.message.slice(0, 80)}`;
    errorCounts.set(key, (errorCounts.get(key) || 0) + 1);
  }
  const topErrors = Array.from(errorCounts.entries())
    .map(([error, count]) => ({ error, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    generatedAt: new Date().toISOString(),
    persistenceDurable: isPersistenceDurable(),
    last7Days: summarizeWindow(7),
    last30Days: summarizeWindow(30),
    topErrors,
    recentErrors: errors.slice(-20).reverse(),
    recentEvents: (analyticsRecent.get('log')?.log || []).slice(-50).reverse(),
    subscriptionTierCounts: tierCounts,
    knownUsers: seenUsers.size,
  };
}
