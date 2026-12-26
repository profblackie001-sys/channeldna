import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  SubscriptionPlan,
  UserSubscriptionState,
  SubscriptionTier,
  BillingInterval,
  BillingInvoice,
  UserCredits,
  CreditPackOption,
} from '../src/types';
import {
  SUPER_ADMIN_EMAIL,
  GiftTier,
  GiftDuration,
  SignedGiftPass,
  isSuperAdminEmail,
  emailToGiftPassDocId,
  isGiftPassExpired,
} from '../src/utils/giftPass';
import { DurableMap, DurableSet } from './durableStore';
import { recordEvent } from './measurement';

export { SUPER_ADMIN_EMAIL, isSuperAdminEmail, emailToGiftPassDocId };
export type { GiftTier, GiftDuration, SignedGiftPass };

// ============================================================================
// WHOP CONFIGURATION (Server-side WHOP_API_KEY + Plan IDs)
// ============================================================================

export const DEFAULT_WHOP_CREATOR_PLAN_ID = 'plan_5DoNjac2aYnun';
export const DEFAULT_WHOP_PRO_PLAN_ID = 'plan_x4jXFG2ZCnxPr';

const WHOP_API_BASE = 'https://api.whop.com/api/v1';
const WHOP_CHECKOUT_BASE = 'https://whop.com/checkout';
const VALID_MEMBERSHIP_STATUSES = new Set(['active', 'trialing', 'completed']);

function getWhopApiKey(): string | null {
  const key = process.env.WHOP_API_KEY?.trim();
  if (!key || key.length < 8 || key.includes('MY_WHOP')) return null;
  return key;
}

export function isWhopApiConfigured(): boolean {
  return Boolean(getWhopApiKey());
}

export function getWhopCreatorPlanId(): string {
  const envVal = process.env.WHOP_CREATOR_PLAN_ID?.trim();
  return envVal && !envVal.includes('MY_WHOP') ? envVal : DEFAULT_WHOP_CREATOR_PLAN_ID;
}

export function getWhopProPlanId(): string {
  const envVal = process.env.WHOP_PRO_PLAN_ID?.trim();
  return envVal && !envVal.includes('MY_WHOP') ? envVal : DEFAULT_WHOP_PRO_PLAN_ID;
}

export function isWhopConfigured(): boolean {
  return Boolean(getWhopCreatorPlanId() && getWhopProPlanId());
}

export function getWhopCheckoutUrlForTier(
  tier: 'creator' | 'pro',
  email?: string | null
): string {
  const planId = tier === 'pro' ? getWhopProPlanId() : getWhopCreatorPlanId();
  const baseUrl = `${WHOP_CHECKOUT_BASE}/${encodeURIComponent(planId)}`;
  const cleanEmail = email?.trim();
  if (cleanEmail) {
    return `${baseUrl}?email=${encodeURIComponent(cleanEmail)}`;
  }
  return baseUrl;
}

export function resolveTierFromWhopPlanId(
  planId?: string | null
): 'creator' | 'pro' | null {
  if (!planId) return null;
  const trimmed = planId.trim();
  if (trimmed === getWhopProPlanId() || trimmed === DEFAULT_WHOP_PRO_PLAN_ID) {
    return 'pro';
  }
  if (trimmed === getWhopCreatorPlanId() || trimmed === DEFAULT_WHOP_CREATOR_PLAN_ID) {
    return 'creator';
  }
  return null;
}

// ============================================================================
// PLANS & TOP-UP CREDIT PACKS (Single Source of Truth)
// ============================================================================

export const CREDIT_PACKS: CreditPackOption[] = [
  {
    id: 'analyses_10',
    badge: 'Analysis Boost',
    title: '+10 Channel Analyses',
    description: 'Add 10 full channel analyses with no expiration date.',
    priceUsd: 3.99,
    analysesAdded: 10,
    chatAdded: 0,
  },
  {
    id: 'analyses_30',
    badge: 'Power Creator',
    title: '+30 Channel Analyses',
    description: 'Best value for multi-channel research and competitor deep-dives.',
    priceUsd: 8.99,
    analysesAdded: 30,
    chatAdded: 0,
  },
  {
    id: 'chat_500',
    badge: 'Chat Pack',
    title: '+500 Chat Messages',
    description: 'Extend your AI Analyst chat capacity for deep reverse engineering.',
    priceUsd: 2.99,
    analysesAdded: 0,
    chatAdded: 500,
  },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Essential channel reverse engineering for individual creators.',
    badge: 'Free Forever',
    price: {
      month: 0,
      year: 0,
      annualTotal: 0,
    },
    limits: {
      monthlyAnalyses: 3,
      maxVideoSample: 25,
      deepReasoning: false,
      blueprintExport: 'basic',
      chatQueriesPerDay: 10,
      chatQueriesPerMonth: 100,
      visualEvidenceFrames: 2,
      mcpApiAccess: false,
      apiMonthlyCalls: 0,
      priorityQueue: false,
      customWebhooks: false,
      trackedChannels: 1,
      nextVideoPacksPerDay: 0,
    },
    features: [
      { text: '3 channel analyses per month', included: true },
      { text: '10 AI analyst messages per day (100/month)', included: true },
      { text: 'Up to 25 sample videos per channel', included: true },
      { text: 'Standard Niche & Content Pillars breakdown', included: true },
      { text: 'Basic JSON Blueprint preview', included: true },
      { text: 'Unlimited 24h cached channel lookups', included: true },
      { text: 'Track 1 competitor channel with outlier alerts', included: true },
      { text: 'Outlier Radar: 3 scans/day, top 5 results', included: true },
      { text: 'Next-10-Videos pack (AI video ideas from a blueprint)', included: false, tooltip: 'Requires Creator ($7.99/mo)' },
      { text: '100-video sampling & Deep Reasoning', included: false, tooltip: 'Requires Creator ($7.99/mo)' },
      { text: 'Standard & Full Blueprint exports', included: false, tooltip: 'Requires Creator ($7.99/mo)' },
      { text: 'Model Context Protocol & API access', included: false, tooltip: 'Requires Creator ($7.99/mo)' },
    ],
  },
  {
    id: 'creator',
    name: 'Creator',
    tagline: 'Affordable channel research and deep insights for growing creators.',
    badge: 'Most Popular',
    popular: true,
    price: {
      month: 7.99,
      year: 7.99,
      annualTotal: 95.88,
    },
    limits: {
      monthlyAnalyses: 30,
      maxVideoSample: 100,
      deepReasoning: true,
      blueprintExport: 'standard',
      chatQueriesPerDay: 50,
      chatQueriesPerMonth: 500,
      visualEvidenceFrames: 5,
      mcpApiAccess: true,
      apiMonthlyCalls: 1000,
      priorityQueue: true,
      customWebhooks: false,
      trackedChannels: 5,
      nextVideoPacksPerDay: 5,
    },
    features: [
      { text: '30 channel analyses per month', included: true, highlight: true },
      { text: '100-video sampling per channel', included: true, highlight: true },
      { text: '500 AI analyst messages per month', included: true, highlight: true },
      { text: 'Advanced channel insights & Deep Reasoning', included: true, highlight: true },
      { text: 'Standard exports (Markdown, JSON & Blueprint)', included: true, highlight: true },
      { text: 'Model Context Protocol (MCP) & API (1k req/mo)', included: true },
      { text: '5-Frame Visual Evidence Vision breakdown', included: true },
      { text: 'Track 5 competitor channels with outlier alerts', included: true, highlight: true },
      { text: 'Outlier Radar: 40 scans/day, full results', included: true },
      { text: 'Next-10-Videos packs (5/day)', included: true, highlight: true },
      { text: '200-video sweeps & Full PDF exports', included: false, tooltip: 'Requires Pro ($14.99/mo)' },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Maximum data depth, 200-video sweeps, and high-volume automation.',
    badge: 'Full Power',
    price: {
      month: 14.99,
      year: 14.99,
      annualTotal: 179.88,
    },
    limits: {
      monthlyAnalyses: 100,
      maxVideoSample: 200,
      deepReasoning: true,
      blueprintExport: 'full',
      chatQueriesPerDay: 200,
      chatQueriesPerMonth: 2000,
      visualEvidenceFrames: 10,
      mcpApiAccess: true,
      apiMonthlyCalls: 10000,
      priorityQueue: true,
      customWebhooks: true,
      trackedChannels: 20,
      nextVideoPacksPerDay: 20,
    },
    features: [
      { text: '100 channel analyses per month', included: true, highlight: true },
      { text: '200-video sampling per channel', included: true, highlight: true },
      { text: '2,000 AI analyst messages per month', included: true, highlight: true },
      { text: 'Advanced insights & Deep Multi-Vector Reasoning', included: true, highlight: true },
      { text: 'Full exports (Markdown, PDF, Notion, JSON)', included: true, highlight: true },
      { text: 'Higher API/automation limits (10k req/mo)', included: true, highlight: true },
      { text: '10-Frame Visual Evidence Vision analysis', included: true },
      { text: 'Priority AI compute queue & Webhook alerts', included: true },
      { text: 'Track 20 competitor channels with outlier alerts', included: true, highlight: true },
      { text: 'Outlier Radar: 150 scans/day, full results', included: true },
      { text: 'Next-10-Videos packs (20/day)', included: true, highlight: true },
    ],
  },
];

// ============================================================================
// DURABLE STATE (write-through to Firestore when configured; see
// server/durableStore.ts and docs/PERSISTENCE.md) + EPHEMERAL CACHES
// ============================================================================

const userSubscriptions = new DurableMap<UserSubscriptionState>('server_subscriptions', {
  // Merge stored state over fresh defaults so schema additions and partial
  // docs (e.g. created by a credit increment) never lose required fields.
  deserialize: (key, value) => {
    const stored = (value || {}) as Partial<UserSubscriptionState>;
    const defaults = createDefaultState(stored.email || key);
    return {
      ...defaults,
      ...stored,
      credits: { ...defaults.credits, ...(stored.credits || {}) },
      invoices: Array.isArray(stored.invoices) ? stored.invoices : defaults.invoices,
    };
  },
});
// Throttle cache only: losing it on restart just allows one extra Whop sync.
const lastWhopSyncAt = new Map<string, number>();
const processedWebhookIds = new DurableSet('server_processed_webhooks', {
  maxAgeMs: 30 * 24 * 60 * 60 * 1000,
});
const creditedPaymentIds = new DurableSet('server_credited_payments');
const claimedMembershipOwners = new DurableMap<string>('server_claimed_memberships');
// In-flight request locks are inherently per-process; never persisted.
const activeAnalysisLocks = new Set<string>();
const ipFreeAnalysesDaily = new DurableMap<{ date: string; count: number }>(
  'server_ip_usage_counters'
);
const featureDailyUsage = new DurableMap<{ date: string; count: number }>(
  'server_feature_usage_counters'
);
const activeGiftPasses = new DurableMap<SignedGiftPass>('server_gift_passes');
const revokedGiftPassIds = new DurableSet('server_revoked_gift_passes');

const DEFAULT_USER_EMAIL = 'profblackie001@gmail.com';
export const OWNER_VIP_EMAILS = new Set(['profblackie001@gmail.com', 'boyhome126@gmail.com']);

let cachedGiftSecret: string | null = null;
function getGiftPassSecret(): string {
  if (cachedGiftSecret) return cachedGiftSecret;
  const explicit = process.env.GIFT_PASS_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    cachedGiftSecret = explicit;
    return cachedGiftSecret;
  }
  const whopKey = process.env.WHOP_API_KEY?.trim();
  if (whopKey && whopKey.length >= 16) {
    cachedGiftSecret = crypto
      .createHash('sha256')
      .update(`channeldna_gift_v1:${whopKey}`)
      .digest('hex');
    return cachedGiftSecret;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      const seed = `${cfg.projectId || 'channeldna'}:${cfg.apiKey || 'fallback'}:channeldna_gift_v1`;
      cachedGiftSecret = crypto.createHash('sha256').update(seed).digest('hex');
      return cachedGiftSecret;
    }
  } catch {
    // Fall through to deterministic server fallback
  }
  cachedGiftSecret = crypto
    .createHash('sha256')
    .update('channeldna_gift_default_v1')
    .digest('hex');
  return cachedGiftSecret;
}

function buildGiftSignaturePayload(pass: Omit<SignedGiftPass, 'signature' | 'note'>): string {
  return [
    'v1',
    pass.passKey,
    pass.passId,
    pass.recipientEmail.toLowerCase().trim(),
    pass.tier,
    pass.duration,
    pass.expiresAtIso || '',
  ].join('|');
}

export function signGiftPass(pass: Omit<SignedGiftPass, 'signature'>): SignedGiftPass {
  const normalizedEmail = pass.recipientEmail.toLowerCase().trim();
  const payload = buildGiftSignaturePayload({
    passKey: pass.passKey,
    passId: pass.passId,
    recipientEmail: normalizedEmail,
    tier: pass.tier,
    duration: pass.duration,
    expiresAtIso: pass.expiresAtIso || '',
  });
  const signature = crypto
    .createHmac('sha256', getGiftPassSecret())
    .update(payload)
    .digest('hex');
  return {
    passKey: pass.passKey,
    passId: pass.passId,
    recipientEmail: normalizedEmail,
    tier: pass.tier,
    duration: pass.duration,
    expiresAtIso: pass.expiresAtIso || '',
    signature,
    ...(pass.note ? { note: pass.note.slice(0, 200) } : {}),
  };
}

export function verifyGiftPassSignature(pass: SignedGiftPass): boolean {
  if (
    !pass ||
    typeof pass.passKey !== 'string' ||
    typeof pass.passId !== 'string' ||
    typeof pass.recipientEmail !== 'string' ||
    (pass.tier !== 'creator' && pass.tier !== 'pro') ||
    (pass.duration !== '7d' && pass.duration !== '30d' && pass.duration !== 'lifetime') ||
    typeof pass.expiresAtIso !== 'string' ||
    typeof pass.signature !== 'string' ||
    pass.signature.length < 32
  ) {
    return false;
  }
  const expected = signGiftPass({
    passKey: pass.passKey,
    passId: pass.passId,
    recipientEmail: pass.recipientEmail,
    tier: pass.tier,
    duration: pass.duration,
    expiresAtIso: pass.expiresAtIso,
  }).signature;

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(pass.signature, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

function applyGiftPassToSubscription(pass: SignedGiftPass): UserSubscriptionState {
  const normalizedEmail = pass.recipientEmail.toLowerCase().trim();
  const key = canonicalizeEmailForQuota(normalizedEmail);
  activeGiftPasses.set(key, pass);
  const lifetimePeriodEnd = '2099-12-31T23:59:59.000Z';
  const result = upgradeUserPlan({
    email: normalizedEmail,
    tier: pass.tier,
    interval: 'month',
    subscriptionId: pass.passId,
    currentPeriodEnd: pass.expiresAtIso || lifetimePeriodEnd,
    paymentProvider: 'gift',
    recordInvoice: false,
  });
  return result.subscription;
}

export function grantGiftAccess(params: {
  recipientEmail: string;
  tier: GiftTier;
  duration: GiftDuration;
  note?: string;
}): { pass: SignedGiftPass; subscription: UserSubscriptionState } {
  const normalizedEmail = params.recipientEmail.toLowerCase().trim();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error('Please enter a valid recipient email address.');
  }
  if (params.tier !== 'creator' && params.tier !== 'pro') {
    throw new Error("Gift tier must be 'creator' or 'pro'.");
  }
  if (params.duration !== '7d' && params.duration !== '30d' && params.duration !== 'lifetime') {
    throw new Error("Gift duration must be '7d', '30d', or 'lifetime'.");
  }

  const now = Date.now();
  let expiresAtIso = '';
  if (params.duration === '7d') {
    expiresAtIso = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
  } else if (params.duration === '30d') {
    expiresAtIso = new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString();
  }

  const passKey = emailToGiftPassDocId(normalizedEmail);
  const passId = `gift_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const cleanNote = typeof params.note === 'string' ? params.note.trim().slice(0, 200) : '';

  const pass = signGiftPass({
    passKey,
    passId,
    recipientEmail: normalizedEmail,
    tier: params.tier,
    duration: params.duration,
    expiresAtIso,
    ...(cleanNote ? { note: cleanNote } : {}),
  });

  const subscription = applyGiftPassToSubscription(pass);
  return { pass, subscription };
}

export function revokeGiftAccess(params: {
  recipientEmail: string;
  passId?: string;
}): { revoked: boolean; subscription: UserSubscriptionState } {
  const normalizedEmail = (params.recipientEmail || '').toLowerCase().trim();
  const key = canonicalizeEmailForQuota(normalizedEmail);
  const existingPass = activeGiftPasses.get(key);
  if (existingPass?.passId) {
    revokedGiftPassIds.add(existingPass.passId);
  }
  if (params.passId && typeof params.passId === 'string') {
    revokedGiftPassIds.add(params.passId.trim());
  }
  activeGiftPasses.delete(key);

  const current = userSubscriptions.get(key);
  if (current && current.paymentProvider === 'gift' && !isVipEmail(normalizedEmail)) {
    const downgraded = downgradeUserToFree(normalizedEmail);
    return { revoked: true, subscription: downgraded };
  }
  return { revoked: true, subscription: getUserSubscription(normalizedEmail) };
}

export function listServerGiftPasses(): SignedGiftPass[] {
  return Array.from(activeGiftPasses.values());
}

export function activateSignedGiftPass(
  authenticatedEmail: string,
  pass: SignedGiftPass
): {
  valid: boolean;
  expired?: boolean;
  error?: string;
  subscription: UserSubscriptionState;
} {
  const normalizedAuthEmail = (authenticatedEmail || '').toLowerCase().trim();
  const current = getUserSubscription(normalizedAuthEmail);

  if (isVipEmail(normalizedAuthEmail)) {
    return { valid: true, subscription: current };
  }

  if (!pass || typeof pass !== 'object') {
    return { valid: false, error: 'Missing gift pass payload.', subscription: current };
  }

  const normalizedPassEmail = (pass.recipientEmail || '').toLowerCase().trim();
  if (normalizedPassEmail !== normalizedAuthEmail) {
    return {
      valid: false,
      error: 'This gift pass is assigned to a different email address.',
      subscription: current,
    };
  }

  if (pass.passKey !== emailToGiftPassDocId(normalizedAuthEmail)) {
    return { valid: false, error: 'Invalid gift pass identifier.', subscription: current };
  }

  if (revokedGiftPassIds.has(pass.passId)) {
    return { valid: false, error: 'This gift pass has been revoked.', subscription: current };
  }

  if (!verifyGiftPassSignature(pass)) {
    return { valid: false, error: 'Gift pass signature could not be verified.', subscription: current };
  }

  if (isGiftPassExpired(pass)) {
    const key = canonicalizeEmailForQuota(normalizedAuthEmail);
    activeGiftPasses.delete(key);
    if (current.paymentProvider === 'gift') {
      return {
        valid: false,
        expired: true,
        error: 'This gift access pass has expired.',
        subscription: downgradeUserToFree(normalizedAuthEmail),
      };
    }
    return {
      valid: false,
      expired: true,
      error: 'This gift access pass has expired.',
      subscription: current,
    };
  }

  // Never downgrade an active Whop Pro subscriber if they also have a Creator gift pass
  if (current.paymentProvider === 'whop' && current.tier === 'pro' && pass.tier === 'creator') {
    return { valid: true, subscription: current };
  }

  const hydrated = applyGiftPassToSubscription(pass);
  return { valid: true, subscription: hydrated };
}

const MAX_FREE_ANALYSES_PER_IP_PER_DAY = 6;

const FEATURE_DAILY_LIMITS: Record<
  'outliers' | 'outliers_custom' | 'visual_evidence' | 'production_research' | 'regenerate_vector' | 'blueprint' | 'next_video_pack',
  Record<SubscriptionTier, number>
> = {
  outliers: { free: 3, creator: 40, pro: 150 },
  // Custom-niche scans are the expensive/arbitrary ones: free gets 1/day,
  // paid tiers are bounded by the overall outliers limit above.
  outliers_custom: { free: 1, creator: 40, pro: 150 },
  visual_evidence: { free: 3, creator: 30, pro: 100 },
  production_research: { free: 3, creator: 30, pro: 100 },
  regenerate_vector: { free: 3, creator: 30, pro: 100 },
  blueprint: { free: 3, creator: 30, pro: 100 },
  // Free is preview-only for packs; the route tier-gates before consuming,
  // so free: 0 here is a backstop, never the primary gate.
  next_video_pack: { free: 0, creator: 5, pro: 20 },
};

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Canonicalizes email addresses for quota tracking so Gmail "+alias" and dot tricks
 * (e.g. "user.name+1@gmail.com") map to the same quota bucket ("username@gmail.com").
 */
export function canonicalizeEmailForQuota(email: string): string {
  const normalized = (email || DEFAULT_USER_EMAIL).toLowerCase().trim();
  const atIndex = normalized.indexOf('@');
  if (atIndex === -1) return normalized;
  let local = normalized.slice(0, atIndex);
  let domain = normalized.slice(atIndex + 1);
  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }
  const plusIndex = local.indexOf('+');
  if (plusIndex !== -1) {
    local = local.slice(0, plusIndex);
  }
  if (domain === 'gmail.com') {
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

export function isVipEmail(email: string): boolean {
  const normalized = email.toLowerCase().trim();
  const canonical = canonicalizeEmailForQuota(normalized);
  return OWNER_VIP_EMAILS.has(normalized) || OWNER_VIP_EMAILS.has(canonical);
}

export function acquireAnalysisLock(email: string): boolean {
  const key = canonicalizeEmailForQuota(email);
  if (activeAnalysisLocks.has(key)) return false;
  activeAnalysisLocks.add(key);
  return true;
}

export function releaseAnalysisLock(email: string): void {
  activeAnalysisLocks.delete(canonicalizeEmailForQuota(email));
}

export function checkAndConsumeIpFreeAnalysisLimit(
  ip: string | undefined,
  email: string
): { allowed: boolean; reason?: string } {
  const sub = getUserSubscription(email);
  if (sub.tier !== 'free' || isVipEmail(email)) {
    return { allowed: true };
  }
  const cleanIp = (ip || '').split(',')[0].trim();
  if (!cleanIp) return { allowed: true };

  const today = getUtcDateKey();
  const entry = ipFreeAnalysesDaily.get(cleanIp);
  if (!entry || entry.date !== today) {
    ipFreeAnalysesDaily.bumpDailyCounter(cleanIp, today, 1);
    return { allowed: true };
  }
  if (entry.count >= MAX_FREE_ANALYSES_PER_IP_PER_DAY) {
    return {
      allowed: false,
      reason:
        'Daily free analysis limit reached for this network. Upgrade to Creator ($7.99/mo) or Pro ($14.99/mo) to continue immediately.',
    };
  }
  ipFreeAnalysesDaily.bumpDailyCounter(cleanIp, today, 1);
  return { allowed: true };
}

export function refundIpFreeAnalysisLimit(ip: string | undefined, email: string): void {
  const sub = getUserSubscription(email);
  if (sub.tier !== 'free' || isVipEmail(email)) return;
  const cleanIp = (ip || '').split(',')[0].trim();
  if (!cleanIp) return;
  const entry = ipFreeAnalysesDaily.get(cleanIp);
  if (entry && entry.date === getUtcDateKey() && entry.count > 0) {
    ipFreeAnalysesDaily.bumpDailyCounter(cleanIp, entry.date, -1);
  }
}

export function checkAndConsumeFeatureQuota(
  feature: 'outliers' | 'outliers_custom' | 'visual_evidence' | 'production_research' | 'regenerate_vector' | 'blueprint' | 'next_video_pack',
  email: string
): { allowed: boolean; reason?: string; remaining: number; tier: SubscriptionTier } {
  const sub = getUserSubscription(email);
  if (isVipEmail(email)) {
    return { allowed: true, remaining: 500, tier: sub.tier };
  }

  const limit = FEATURE_DAILY_LIMITS[feature][sub.tier] ?? FEATURE_DAILY_LIMITS[feature].free;
  if (limit <= 0) {
    return {
      allowed: false,
      reason: `This feature requires the Creator plan ($7.99/mo) or Pro plan ($14.99/mo).`,
      remaining: 0,
      tier: sub.tier,
    };
  }
  const today = getUtcDateKey();
  const bucketKey = `${canonicalizeEmailForQuota(email)}:${feature}`;
  const entry = featureDailyUsage.get(bucketKey);

  if (!entry || entry.date !== today) {
    featureDailyUsage.bumpDailyCounter(bucketKey, today, 1);
    return { allowed: true, remaining: Math.max(0, limit - 1), tier: sub.tier };
  }

  if (entry.count >= limit) {
    const labelMap: Record<typeof feature, string> = {
      outliers: 'Outlier Radar scans',
      outliers_custom: 'custom-niche Outlier Radar scans',
      visual_evidence: 'Visual Evidence screenshot analyses',
      production_research: 'Production workflow researches',
      regenerate_vector: 'AI vector regenerations',
      blueprint: 'Blueprint generations',
      next_video_pack: 'Next-10-Videos pack generations',
    };
    return {
      allowed: false,
      reason: `Daily limit of ${limit} ${labelMap[feature]} reached on your ${sub.tier.toUpperCase()} plan. Upgrade to Creator ($7.99/mo) or Pro ($14.99/mo) for higher limits.`,
      remaining: 0,
      tier: sub.tier,
    };
  }

  const updated = featureDailyUsage.bumpDailyCounter(bucketKey, today, 1);
  return { allowed: true, remaining: Math.max(0, limit - updated.count), tier: sub.tier };
}

/** Refund one daily feature-quota unit (e.g. pack generation failed). */
export function refundFeatureQuota(
  feature: 'outliers' | 'outliers_custom' | 'visual_evidence' | 'production_research' | 'regenerate_vector' | 'blueprint' | 'next_video_pack',
  email: string
): void {
  if (isVipEmail(email)) return;
  const bucketKey = `${canonicalizeEmailForQuota(email)}:${feature}`;
  const entry = featureDailyUsage.get(bucketKey);
  if (entry && entry.date === getUtcDateKey() && entry.count > 0) {
    featureDailyUsage.bumpDailyCounter(bucketKey, entry.date, -1);
  }
}

/** Outlier Radar tier limits: daily scans, daily custom-niche scans, results shown. */
export const OUTLIER_RADAR_LIMITS: Record<
  SubscriptionTier,
  { scansPerDay: number; customScansPerDay: number; resultsPreview: number }
> = {
  free: { scansPerDay: 3, customScansPerDay: 1, resultsPreview: 5 },
  creator: { scansPerDay: 40, customScansPerDay: 40, resultsPreview: 15 },
  pro: { scansPerDay: 150, customScansPerDay: 150, resultsPreview: 15 },
};

/** Peek at a daily feature quota without consuming it. */
export function getFeatureQuotaStatus(
  feature: 'outliers' | 'outliers_custom' | 'visual_evidence' | 'production_research' | 'regenerate_vector' | 'blueprint' | 'next_video_pack',
  email: string
): { tier: SubscriptionTier; limit: number; used: number; remaining: number; isVip: boolean } {
  const sub = getUserSubscription(email);
  const limit = FEATURE_DAILY_LIMITS[feature][sub.tier] ?? FEATURE_DAILY_LIMITS[feature].free;
  if (isVipEmail(email)) {
    return { tier: sub.tier, limit, used: 0, remaining: limit, isVip: true };
  }
  const entry = featureDailyUsage.get(`${canonicalizeEmailForQuota(email)}:${feature}`);
  const used = entry && entry.date === getUtcDateKey() ? entry.count : 0;
  return { tier: sub.tier, limit, used, remaining: Math.max(0, limit - used), isVip: false };
}

/** Combined Outlier Radar quota snapshot for the UI / scan response. */
export function getOutlierRadarQuota(email: string) {
  const scans = getFeatureQuotaStatus('outliers', email);
  const custom = getFeatureQuotaStatus('outliers_custom', email);
  const limits = OUTLIER_RADAR_LIMITS[scans.tier];
  return {
    tier: scans.tier,
    isVip: scans.isVip,
    scansPerDay: limits.scansPerDay,
    scansRemaining: scans.remaining,
    customScansPerDay: limits.customScansPerDay,
    customScansRemaining: custom.remaining,
    resultsPreview: limits.resultsPreview,
  };
}

/** Plan limits for a tier (single source of truth: SUBSCRIPTION_PLANS). */
export function getPlanLimits(tier: SubscriptionTier) {
  return (SUBSCRIPTION_PLANS.find((p) => p.id === tier) || SUBSCRIPTION_PLANS[0]).limits;
}

export function refundCredit(
  operation: 'analysis' | 'chat',
  email: string = DEFAULT_USER_EMAIL,
  count: number = 1
): void {
  const sub = getUserSubscription(email);
  if (operation === 'analysis') {
    const refunded = Math.min(sub.credits.analysesTotal, sub.credits.analysesRemaining + count);
    updateUserSubscription(email, {
      credits: { ...sub.credits, analysesRemaining: refunded },
    });
  } else if (operation === 'chat') {
    updateUserSubscription(email, {
      credits: {
        ...sub.credits,
        chatTurnsToday: Math.max(0, sub.credits.chatTurnsToday - count),
        chatTurnsThisMonth: Math.max(0, (sub.credits.chatTurnsThisMonth || 0) - count),
      },
    });
  }
}

function buildCreditsForTier(tier: SubscriptionTier): UserCredits {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === tier) || SUBSCRIPTION_PLANS[0];
  return {
    analysesRemaining: plan.limits.monthlyAnalyses,
    analysesTotal: plan.limits.monthlyAnalyses,
    chatTurnsToday: 0,
    chatTurnsLimit: plan.limits.chatQueriesPerDay,
    chatTurnsThisMonth: 0,
    chatTurnsLimitMonth: plan.limits.chatQueriesPerMonth,
    apiCallsThisMonth: 0,
    apiCallsLimit: plan.limits.apiMonthlyCalls,
    visualEvidenceSlots: plan.limits.visualEvidenceFrames,
  };
}

function createDefaultState(email: string = DEFAULT_USER_EMAIL): UserSubscriptionState {
  const normalized = email.toLowerCase().trim();
  const isVip = isVipEmail(normalized);
  const isOneWeekVip = normalized === 'boyhome126@gmail.com';
  const expirationDate = new Date();

  if (isOneWeekVip) {
    expirationDate.setDate(expirationDate.getDate() + 7);
  } else if (isVip) {
    expirationDate.setFullYear(expirationDate.getFullYear() + 1);
  } else {
    expirationDate.setMonth(expirationDate.getMonth() + 1);
  }

  if (isVip) {
    return {
      tier: 'pro',
      status: 'active',
      billingInterval: 'month',
      currentPeriodEnd: expirationDate.toISOString(),
      cancelAtPeriodEnd: false,
      email: normalized,
      paymentProvider: 'vip',
      credits: {
        analysesRemaining: 500,
        analysesTotal: 500,
        chatTurnsToday: 0,
        chatTurnsLimit: 1000,
        chatTurnsThisMonth: 0,
        chatTurnsLimitMonth: 5000,
        apiCallsThisMonth: 0,
        apiCallsLimit: 50000,
        visualEvidenceSlots: 10,
      },
      invoices: isOneWeekVip
        ? [
            {
              id: `inv_vip_${Date.now()}`,
              number: 'INV-VIP-001',
              date: new Date().toISOString().split('T')[0],
              amount: 0,
              currency: 'USD',
              status: 'paid',
              planName: 'VIP Pro (1-Week Complimentary Pass)',
              billingInterval: 'month',
              pdfUrl: '#',
            },
          ]
        : [],
    };
  }

  return {
    tier: 'free',
    status: 'active',
    billingInterval: 'month',
    currentPeriodEnd: expirationDate.toISOString(),
    cancelAtPeriodEnd: false,
    email: normalized,
    paymentProvider: 'free',
    credits: buildCreditsForTier('free'),
    invoices: [],
  };
}

userSubscriptions.setLocalOnly(canonicalizeEmailForQuota('boyhome126@gmail.com'), createDefaultState('boyhome126@gmail.com'));

export function getUserSubscription(email: string = DEFAULT_USER_EMAIL): UserSubscriptionState {
  const normalized = (email || DEFAULT_USER_EMAIL).toLowerCase().trim();
  const key = canonicalizeEmailForQuota(normalized);
  if (!userSubscriptions.has(key)) {
    // Local only until a real mutation: a read must not write a fresh
    // default over stored state (e.g. before hydration completes).
    userSubscriptions.setLocalOnly(key, createDefaultState(normalized));
  }
  const sub = userSubscriptions.get(key)!;
  if (sub.paymentProvider === 'gift' && !isVipEmail(normalized)) {
    const giftPass = activeGiftPasses.get(key);
    const expiredByPass = giftPass ? isGiftPassExpired(giftPass) : false;
    const expiredByPeriod =
      sub.currentPeriodEnd && Number.isFinite(Date.parse(sub.currentPeriodEnd))
        ? Date.parse(sub.currentPeriodEnd) <= Date.now()
        : false;
    if (expiredByPass || expiredByPeriod) {
      activeGiftPasses.delete(key);
      return downgradeUserToFree(normalized);
    }
  }
  return sub;
}

export function updateUserSubscription(
  email: string = DEFAULT_USER_EMAIL,
  updates: Partial<UserSubscriptionState>
): UserSubscriptionState {
  const normalized = (email || DEFAULT_USER_EMAIL).toLowerCase().trim();
  const key = canonicalizeEmailForQuota(normalized);
  const current = getUserSubscription(normalized);
  const updated: UserSubscriptionState = {
    ...current,
    ...updates,
    email: normalized,
    credits: {
      ...current.credits,
      ...(updates.credits || {}),
    },
  };
  if (current.tier === 'free' && updated.tier !== 'free') {
    recordEvent('subscription_activated', {
      userId: normalized,
      props: { tier: updated.tier, provider: updated.paymentProvider || 'unknown' },
    });
  }
  // Credit-only updates (consume/refund/top-up counters) persist as atomic
  // field increments so concurrent instances cannot overwrite each other's
  // usage. Anything else (tier, provider, invoices, ...) writes the whole doc.
  const updateKeys = Object.keys(updates);
  if (updateKeys.length > 0 && updateKeys.every((k) => k === 'credits')) {
    const deltas: Record<string, number> = {};
    let numericOnly = true;
    for (const [field, value] of Object.entries(updated.credits)) {
      const before = (current.credits as unknown as Record<string, unknown>)[field];
      if (before === value) continue;
      if (typeof before === 'number' && typeof value === 'number') {
        deltas[`credits.${field}`] = value - before;
      } else {
        numericOnly = false;
        break;
      }
    }
    if (numericOnly) {
      userSubscriptions.setWithFieldDeltas(key, updated, deltas);
      return updated;
    }
  }
  userSubscriptions.set(key, updated);
  return updated;
}

export interface UpgradeOptions {
  email?: string;
  tier: SubscriptionTier;
  interval: BillingInterval;
  customerId?: string;
  subscriptionId?: string;
  manageUrl?: string;
  currentPeriodEnd?: string;
  status?: 'active' | 'trialing' | 'past_due' | 'canceled';
  paymentProvider?: 'whop' | 'vip' | 'gift' | 'free';
  recordInvoice?: boolean;
  invoiceAmount?: number;
  invoiceId?: string;
  paymentMethod?: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  };
}

export function upgradeUserPlan(options: UpgradeOptions): {
  success: boolean;
  subscription: UserSubscriptionState;
  invoice: BillingInvoice;
} {
  const email = (options.email || DEFAULT_USER_EMAIL).toLowerCase().trim();
  const current = getUserSubscription(email);
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === options.tier) || SUBSCRIPTION_PLANS[0];

  const now = new Date();
  const periodEnd = options.currentPeriodEnd
    ? new Date(options.currentPeriodEnd)
    : new Date(now);
  if (!options.currentPeriodEnd) {
    if (options.interval === 'year') {
      periodEnd.setFullYear(periodEnd.getFullYear() + 1);
    } else {
      periodEnd.setMonth(periodEnd.getMonth() + 1);
    }
  }

  const chargeAmount =
    options.invoiceAmount !== undefined
      ? options.invoiceAmount
      : options.interval === 'year'
      ? plan.price.annualTotal
      : plan.price.month;

  const invoiceId = options.invoiceId || `inv_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const invoiceNumber = `INV-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const invoice: BillingInvoice = {
    id: invoiceId,
    number: invoiceNumber,
    date: now.toISOString(),
    amount: chargeAmount,
    currency: 'USD',
    status: 'paid',
    planName: plan.name,
    billingInterval: options.interval,
  };

  const isAlreadyOnSameTier =
    current.tier === options.tier &&
    current.subscriptionId &&
    options.subscriptionId &&
    current.subscriptionId === options.subscriptionId;

  const newCredits: UserCredits = isAlreadyOnSameTier
    ? {
        ...current.credits,
        analysesTotal: Math.max(current.credits.analysesTotal, plan.limits.monthlyAnalyses),
        chatTurnsLimit: plan.limits.chatQueriesPerDay,
        chatTurnsLimitMonth: Math.max(current.credits.chatTurnsLimitMonth, plan.limits.chatQueriesPerMonth),
        apiCallsLimit: Math.max(current.credits.apiCallsLimit, plan.limits.apiMonthlyCalls),
        visualEvidenceSlots: plan.limits.visualEvidenceFrames,
      }
    : buildCreditsForTier(options.tier);

  const shouldPrependInvoice =
    options.recordInvoice !== false &&
    chargeAmount > 0 &&
    !current.invoices.some((inv) => inv.id === invoiceId);

  const updated = updateUserSubscription(email, {
    tier: options.tier,
    status: options.status || 'active',
    billingInterval: options.interval,
    currentPeriodEnd: periodEnd.toISOString(),
    cancelAtPeriodEnd: false,
    paymentProvider:
      options.paymentProvider || (options.tier === 'free' ? 'free' : isVipEmail(email) ? 'vip' : 'whop'),
    customerId: options.customerId || current.customerId,
    subscriptionId: options.subscriptionId || current.subscriptionId,
    manageUrl: options.manageUrl || current.manageUrl,
    credits: newCredits,
    invoices: shouldPrependInvoice ? [invoice, ...current.invoices] : current.invoices,
    paymentMethod: options.paymentMethod || current.paymentMethod,
  });

  return {
    success: true,
    subscription: updated,
    invoice,
  };
}

export function downgradeUserToFree(email: string): UserSubscriptionState {
  const normalized = email.toLowerCase().trim();
  if (isVipEmail(normalized)) {
    return getUserSubscription(normalized);
  }
  const current = getUserSubscription(normalized);
  return updateUserSubscription(normalized, {
    tier: 'free',
    status: 'active',
    billingInterval: 'month',
    cancelAtPeriodEnd: false,
    paymentProvider: 'free',
    subscriptionId: undefined,
    manageUrl: undefined,
    credits: {
      ...buildCreditsForTier('free'),
      analysesRemaining: Math.min(current.credits.analysesRemaining, 3),
    },
  });
}

export function cancelUserSubscription(email: string = DEFAULT_USER_EMAIL): UserSubscriptionState {
  return updateUserSubscription(email, {
    cancelAtPeriodEnd: true,
  });
}

export function resumeUserSubscription(email: string = DEFAULT_USER_EMAIL): UserSubscriptionState {
  return updateUserSubscription(email, {
    cancelAtPeriodEnd: false,
  });
}

async function whopApiRequest(
  path: string,
  init: { method?: string; body?: Record<string, unknown> } = {}
): Promise<{ ok: boolean; status: number; data: any }> {
  const apiKey = getWhopApiKey();
  if (!apiKey) {
    return { ok: false, status: 500, data: { error: 'WHOP_API_KEY is not configured.' } };
  }

  const response = await fetch(`${WHOP_API_BASE}${path}`, {
    method: init.method || 'GET',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
  });

  const text = await response.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = { raw: text };
  }

  return { ok: response.ok, status: response.status, data: parsed };
}

export async function cancelWhopUserSubscription(
  email: string = DEFAULT_USER_EMAIL
): Promise<UserSubscriptionState> {
  const current = getUserSubscription(email);
  if (isWhopApiConfigured() && current.subscriptionId) {
    const res = await whopApiRequest(
      `/memberships/${encodeURIComponent(current.subscriptionId)}/cancel`,
      {
        method: 'POST',
        body: {
          cancel_at_period_end: true,
          reason: 'Canceled by customer from ChannelDNA Billing settings',
        },
      }
    );
    if (!res.ok) {
      throw new Error(
        res.data?.error?.message ||
          res.data?.message ||
          'Unable to schedule cancellation with Whop right now.'
      );
    }
  }
  return cancelUserSubscription(email);
}

export async function resumeWhopUserSubscription(
  email: string = DEFAULT_USER_EMAIL
): Promise<UserSubscriptionState> {
  const current = getUserSubscription(email);
  if (isWhopApiConfigured() && current.subscriptionId) {
    const res = await whopApiRequest(
      `/memberships/${encodeURIComponent(current.subscriptionId)}`,
      {
        method: 'PATCH',
        body: { cancel_at_period_end: false },
      }
    );
    if (!res.ok) {
      throw new Error(
        res.data?.error?.message ||
          res.data?.message ||
          'Unable to resume subscription renewal with Whop right now.'
      );
    }
  }
  return resumeUserSubscription(email);
}

export function addCreditPack(
  email: string = DEFAULT_USER_EMAIL,
  packType: string,
  paymentId?: string
): { success: boolean; subscription: UserSubscriptionState; invoice: BillingInvoice } {
  const normalized = email.toLowerCase().trim();
  const current = getUserSubscription(normalized);
  const now = new Date();
  const matchedPack = CREDIT_PACKS.find((p) => p.id === packType) || CREDIT_PACKS[0];

  const amount = matchedPack.priceUsd;
  const label = `${matchedPack.title} (${matchedPack.badge})`;
  const addedAnalyses = matchedPack.analysesAdded;
  const addedChat = matchedPack.chatAdded;

  const invoiceId = paymentId || `inv_addon_${Date.now()}`;
  const invoice: BillingInvoice = {
    id: invoiceId,
    number: `INV-ADD-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    date: now.toISOString(),
    amount,
    currency: 'USD',
    status: 'paid',
    planName: label,
    billingInterval: current.billingInterval,
  };

  if (paymentId && creditedPaymentIds.has(paymentId)) {
    return {
      success: true,
      subscription: current,
      invoice,
    };
  }
  if (paymentId) {
    creditedPaymentIds.add(paymentId);
  }

  const updatedCredits: UserCredits = {
    ...current.credits,
    analysesRemaining: current.credits.analysesRemaining + addedAnalyses,
    analysesTotal: current.credits.analysesTotal + addedAnalyses,
    chatTurnsLimitMonth: current.credits.chatTurnsLimitMonth + addedChat,
  };

  const updated = updateUserSubscription(normalized, {
    credits: updatedCredits,
    invoices: current.invoices.some((i) => i.id === invoiceId)
      ? current.invoices
      : [invoice, ...current.invoices],
  });

  return {
    success: true,
    subscription: updated,
    invoice,
  };
}

/**
 * Checks and consumes credits for a requested operation.
 * Strictly enforces limits for Free, Creator ($7.99/mo), and Pro ($14.99/mo) plans.
 */
export function checkAndConsumeCredit(
  operation: 'analysis' | 'chat' | 'api' | 'visual_evidence',
  email: string = DEFAULT_USER_EMAIL,
  count: number = 1
): { allowed: boolean; reason?: string; remaining: number; tier: SubscriptionTier } {
  const sub = getUserSubscription(email);

  if (operation === 'analysis') {
    if (sub.credits.analysesRemaining < count) {
      if (sub.tier === 'free') {
        return {
          allowed: false,
          reason: `You have used all ${sub.credits.analysesTotal} free channel analyses this month. Upgrade to Creator ($7.99/mo) for 30 monthly analyses or Pro ($14.99/mo) for 100 analyses.`,
          remaining: sub.credits.analysesRemaining,
          tier: sub.tier,
        };
      } else if (sub.tier === 'creator') {
        return {
          allowed: false,
          reason: `You have used all ${sub.credits.analysesTotal} channel analyses included in your Creator plan this month. Upgrade to Pro ($14.99/mo) for 100 monthly analyses.`,
          remaining: sub.credits.analysesRemaining,
          tier: sub.tier,
        };
      } else {
        return {
          allowed: false,
          reason: `You have reached your limit of ${sub.credits.analysesTotal} channel analyses on the Pro plan this month.`,
          remaining: sub.credits.analysesRemaining,
          tier: sub.tier,
        };
      }
    }
    const remaining = sub.credits.analysesRemaining - count;
    updateUserSubscription(email, {
      credits: { ...sub.credits, analysesRemaining: remaining },
    });
    return { allowed: true, remaining, tier: sub.tier };
  }

  if (operation === 'chat') {
    if (sub.tier === 'free') {
      if (sub.credits.chatTurnsToday >= sub.credits.chatTurnsLimit) {
        return {
          allowed: false,
          reason: `Daily free chat limit reached (${sub.credits.chatTurnsLimit} messages/day). Upgrade to Creator ($7.99/mo) for 500 monthly messages or Pro ($14.99/mo) for 2,000 messages.`,
          remaining: 0,
          tier: sub.tier,
        };
      }
      const today = sub.credits.chatTurnsToday + 1;
      const monthCount = (sub.credits.chatTurnsThisMonth || 0) + 1;
      updateUserSubscription(email, {
        credits: { ...sub.credits, chatTurnsToday: today, chatTurnsThisMonth: monthCount },
      });
      return { allowed: true, remaining: sub.credits.chatTurnsLimit - today, tier: sub.tier };
    } else if (sub.tier === 'creator') {
      const monthLimit = sub.credits.chatTurnsLimitMonth || 500;
      const monthCount = (sub.credits.chatTurnsThisMonth || 0) + 1;
      if (monthCount > monthLimit) {
        return {
          allowed: false,
          reason: `Creator monthly chat quota reached (${monthLimit} messages/month). Upgrade to Pro ($14.99/mo) for 2,000 monthly messages.`,
          remaining: 0,
          tier: sub.tier,
        };
      }
      const today = sub.credits.chatTurnsToday + 1;
      updateUserSubscription(email, {
        credits: { ...sub.credits, chatTurnsToday: today, chatTurnsThisMonth: monthCount },
      });
      return { allowed: true, remaining: monthLimit - monthCount, tier: sub.tier };
    } else {
      const monthLimit = sub.credits.chatTurnsLimitMonth || 2000;
      const monthCount = (sub.credits.chatTurnsThisMonth || 0) + 1;
      if (monthCount > monthLimit) {
        return {
          allowed: false,
          reason: `Pro monthly chat quota reached (${monthLimit} messages/month).`,
          remaining: 0,
          tier: sub.tier,
        };
      }
      const today = sub.credits.chatTurnsToday + 1;
      updateUserSubscription(email, {
        credits: { ...sub.credits, chatTurnsToday: today, chatTurnsThisMonth: monthCount },
      });
      return { allowed: true, remaining: monthLimit - monthCount, tier: sub.tier };
    }
  }

  if (operation === 'api') {
    if (sub.tier === 'free') {
      return {
        allowed: false,
        reason:
          'Model Context Protocol (MCP) & REST API access requires a Creator ($7.99/mo) or Pro ($14.99/mo) plan.',
        remaining: 0,
        tier: sub.tier,
      };
    }
    const apiLimit = sub.credits.apiCallsLimit || (sub.tier === 'creator' ? 1000 : 10000);
    if (sub.credits.apiCallsThisMonth >= apiLimit) {
      return {
        allowed: false,
        reason: `Monthly API limit of ${apiLimit.toLocaleString()} requests exceeded for your ${sub.tier.toUpperCase()} plan.`,
        remaining: 0,
        tier: sub.tier,
      };
    }
    const used = sub.credits.apiCallsThisMonth + count;
    updateUserSubscription(email, {
      credits: { ...sub.credits, apiCallsThisMonth: used, apiCallsLimit: apiLimit },
    });
    return { allowed: true, remaining: apiLimit - used, tier: sub.tier };
  }

  return { allowed: true, remaining: 999, tier: sub.tier };
}

// ============================================================================
// WHOP DIRECT CHECKOUT & PORTAL HELPERS
// ============================================================================

export function createWhopCheckoutSession(params: {
  tier: 'creator' | 'pro';
  interval: BillingInterval;
  email?: string;
}) {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === params.tier) || SUBSCRIPTION_PLANS[1];
  const planId = params.tier === 'pro' ? getWhopProPlanId() : getWhopCreatorPlanId();
  return {
    mode: 'whop' as const,
    url: getWhopCheckoutUrlForTier(params.tier, params.email),
    sessionId: planId,
    plan: plan.name,
    price: plan.price.month,
  };
}

export async function getWhopManagePortalUrl(email: string): Promise<string | null> {
  const normalized = email.toLowerCase().trim();
  const current = getUserSubscription(normalized);
  if (current.manageUrl) {
    return current.manageUrl;
  }

  if (isWhopApiConfigured() && current.subscriptionId) {
    try {
      const res = await whopApiRequest(`/memberships/${encodeURIComponent(current.subscriptionId)}`);
      if (res.ok && typeof res.data?.manage_url === 'string' && res.data.manage_url) {
        updateUserSubscription(normalized, { manageUrl: res.data.manage_url });
        return res.data.manage_url;
      }
    } catch (err: any) {
      console.warn('[Whop Portal] Could not retrieve membership manage_url:', err?.message || err);
    }
  }

  if (current.paymentProvider === 'whop' || current.subscriptionId || current.customerId) {
    return 'https://whop.com/hub';
  }
  return null;
}

// ============================================================================
// WHOP API v1 LICENSE & MEMBERSHIP VERIFICATION
// ============================================================================

interface WhopMembershipLike {
  id?: string;
  status?: string;
  plan_id?: string;
  variant_id?: string;
  plan?: { id?: string } | null;
  variant?: { id?: string } | null;
  license_key?: string;
  email?: string;
  customer_email?: string;
  member_id?: string;
  user_id?: string;
  member?: { id?: string; email?: string } | null;
  user?: { id?: string; email?: string } | null;
  metadata?: Record<string, unknown> | null;
  manage_url?: string;
  current_period_end?: string | null;
  renewal_period_end?: number | string | null;
  cancel_at_period_end?: boolean;
}

function extractMembershipPlanId(m: WhopMembershipLike): string | null {
  return (
    (typeof m.plan_id === 'string' && m.plan_id.trim()) ||
    (typeof m.plan?.id === 'string' && m.plan.id.trim()) ||
    (typeof m.variant_id === 'string' && m.variant_id.trim()) ||
    (typeof m.variant?.id === 'string' && m.variant.id.trim()) ||
    null
  );
}

function extractMembershipEmail(m: WhopMembershipLike): string | null {
  const candidates = [
    m.user?.email,
    m.member?.email,
    m.email,
    m.customer_email,
    typeof m.metadata?.email === 'string' ? m.metadata.email : undefined,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim().includes('@')) {
      return candidate.toLowerCase().trim();
    }
  }
  return null;
}

function extractMembershipPeriodEnd(m: WhopMembershipLike): string | undefined {
  if (typeof m.current_period_end === 'string' && m.current_period_end) {
    return m.current_period_end;
  }
  if (typeof m.renewal_period_end === 'number' && Number.isFinite(m.renewal_period_end)) {
    return new Date(m.renewal_period_end * 1000).toISOString();
  }
  if (typeof m.renewal_period_end === 'string' && m.renewal_period_end) {
    return m.renewal_period_end;
  }
  return undefined;
}

export interface VerifyLicenseResult {
  valid: boolean;
  plan?: 'pro' | 'creator';
  status?: string;
  membershipId?: string;
  currentPeriodEnd?: string;
  manageUrl?: string;
  subscription?: UserSubscriptionState;
  error?: string;
}

export async function verifyWhopLicense(params: {
  email?: string;
  licenseKey?: string;
}): Promise<VerifyLicenseResult> {
  const normalizedEmail = typeof params.email === 'string' ? params.email.toLowerCase().trim() : '';
  const cleanLicenseKey = typeof params.licenseKey === 'string' ? params.licenseKey.trim() : '';

  if (!normalizedEmail && !cleanLicenseKey) {
    return {
      valid: false,
      error: 'Provide an account email or Whop membership/license key to verify.',
    };
  }

  if (!isWhopApiConfigured()) {
    return {
      valid: false,
      error: 'WHOP_API_KEY is not configured on the server.',
    };
  }

  try {
    // 1. Direct license key / membership ID check if provided
    if (cleanLicenseKey) {
      let membership: WhopMembershipLike | null = null;

      const directRes = await whopApiRequest(`/memberships/${encodeURIComponent(cleanLicenseKey)}`);
      if (directRes.ok && directRes.data && typeof directRes.data === 'object') {
        membership = (directRes.data.data || directRes.data) as WhopMembershipLike;
      } else {
        // Fallback: check active memberships list for a matching license_key or id
        const listRes = await whopApiRequest('/memberships?valid=true');
        if (listRes.ok) {
          const rows: WhopMembershipLike[] = Array.isArray(listRes.data)
            ? listRes.data
            : Array.isArray(listRes.data?.data)
            ? listRes.data.data
            : [];
          membership =
            rows.find(
              (row) =>
                row.id === cleanLicenseKey ||
                (typeof row.license_key === 'string' && row.license_key.trim() === cleanLicenseKey)
            ) || null;
        }
      }

      if (!membership) {
        return {
          valid: false,
          error: 'No matching Whop membership or license key was found.',
        };
      }

      const status = String(membership.status || '').toLowerCase().trim();
      if (!VALID_MEMBERSHIP_STATUSES.has(status)) {
        return {
          valid: false,
          error: `Membership status is "${status || 'inactive'}" and is not currently valid.`,
        };
      }

      const planId = extractMembershipPlanId(membership);
      const tier = resolveTierFromWhopPlanId(planId);
      if (!tier) {
        return {
          valid: false,
          error: 'This Whop membership does not match a ChannelDNA Creator or Pro plan.',
        };
      }

      let memberEmail = extractMembershipEmail(membership);

      // If Whop omitted inline email on the membership object, look up the member record
      if (!memberEmail && membership.member_id) {
        const memRes = await whopApiRequest(`/members/${encodeURIComponent(membership.member_id)}`);
        if (memRes.ok) {
          const fetchedEmail =
            (typeof memRes.data?.email === 'string' && memRes.data.email) ||
            (typeof memRes.data?.user?.email === 'string' && memRes.data.user.email) ||
            '';
          if (fetchedEmail.includes('@')) {
            memberEmail = fetchedEmail.toLowerCase().trim();
          }
        }
      }

      // Enforce ownership: prevent one paying user from sharing a membership ID across accounts
      if (normalizedEmail && memberEmail) {
        if (canonicalizeEmailForQuota(memberEmail) !== canonicalizeEmailForQuota(normalizedEmail)) {
          return {
            valid: false,
            error:
              'This Whop membership belongs to a different email address. Sign in with the email used at Whop checkout.',
          };
        }
      }

      const targetEmail = normalizedEmail || memberEmail || '';
      const resolvedMembershipId = membership.id || cleanLicenseKey;
      const canonicalTarget = targetEmail ? canonicalizeEmailForQuota(targetEmail) : '';

      if (resolvedMembershipId && canonicalTarget) {
        const existingOwner = claimedMembershipOwners.get(resolvedMembershipId);
        if (existingOwner && existingOwner !== canonicalTarget) {
          return {
            valid: false,
            error: 'This Whop membership is already linked to another ChannelDNA account.',
          };
        }
        claimedMembershipOwners.set(resolvedMembershipId, canonicalTarget);
      }

      const periodEnd = extractMembershipPeriodEnd(membership);
      const manageUrl = membership.manage_url || 'https://whop.com/hub';

      let syncedSub: UserSubscriptionState | undefined;
      if (targetEmail) {
        const upgraded = upgradeUserPlan({
          email: targetEmail,
          tier,
          interval: 'month',
          status: status === 'trialing' ? 'trialing' : 'active',
          customerId: membership.member_id || membership.member?.id || membership.user?.id,
          subscriptionId: resolvedMembershipId,
          manageUrl,
          currentPeriodEnd: periodEnd,
          paymentProvider: 'whop',
          recordInvoice: false,
        });
        syncedSub = updateUserSubscription(targetEmail, {
          cancelAtPeriodEnd: Boolean(membership.cancel_at_period_end),
        });
        if (!syncedSub) syncedSub = upgraded.subscription;
      }

      return {
        valid: true,
        plan: tier,
        status,
        membershipId: resolvedMembershipId,
        currentPeriodEnd: periodEnd,
        manageUrl,
        subscription: syncedSub,
      };
    }

    // 2. Email-based lookup via GET https://api.whop.com/api/v1/memberships?valid=true
    const listRes = await whopApiRequest('/memberships?valid=true');
    if (!listRes.ok) {
      return {
        valid: false,
        error:
          listRes.data?.error?.message ||
          listRes.data?.message ||
          `Whop API returned status ${listRes.status}.`,
      };
    }

    const memberships: WhopMembershipLike[] = Array.isArray(listRes.data)
      ? listRes.data
      : Array.isArray(listRes.data?.data)
      ? listRes.data.data
      : [];

    const validStatusMemberships = memberships.filter((m) =>
      VALID_MEMBERSHIP_STATUSES.has(String(m.status || '').toLowerCase().trim())
    );

    // Direct email match on membership payload
    let matchedMemberships = validStatusMemberships.filter(
      (m) => extractMembershipEmail(m) === normalizedEmail
    );

    // Resilience fallback: if Whop v1 returns member_id/user_id without inline email,
    // resolve member IDs via /members?query=<email>
    if (matchedMemberships.length === 0 && validStatusMemberships.length > 0) {
      const membersRes = await whopApiRequest(
        `/members?query=${encodeURIComponent(normalizedEmail)}`
      );
      if (membersRes.ok) {
        const membersList: any[] = Array.isArray(membersRes.data)
          ? membersRes.data
          : Array.isArray(membersRes.data?.data)
          ? membersRes.data.data
          : [];
        const matchedMemberIds = new Set<string>();
        const matchedUserIds = new Set<string>();
        for (const mem of membersList) {
          const memEmail =
            (typeof mem?.email === 'string' && mem.email.toLowerCase().trim()) ||
            (typeof mem?.user?.email === 'string' && mem.user.email.toLowerCase().trim()) ||
            '';
          if (memEmail === normalizedEmail) {
            if (typeof mem?.id === 'string') matchedMemberIds.add(mem.id);
            if (typeof mem?.user?.id === 'string') matchedUserIds.add(mem.user.id);
            if (typeof mem?.user_id === 'string') matchedUserIds.add(mem.user_id);
          }
        }

        if (matchedMemberIds.size > 0 || matchedUserIds.size > 0) {
          matchedMemberships = validStatusMemberships.filter(
            (m) =>
              (m.member_id && matchedMemberIds.has(m.member_id)) ||
              (m.member?.id && matchedMemberIds.has(m.member.id)) ||
              (m.user_id && matchedUserIds.has(m.user_id)) ||
              (m.user?.id && matchedUserIds.has(m.user.id))
          );
        }
      }
    }

    // Resolve plan_id against WHOP_PRO_PLAN_ID / WHOP_CREATOR_PLAN_ID (prefer Pro over Creator)
    const resolvedMatches = matchedMemberships
      .map((m) => ({
        membership: m,
        plan: resolveTierFromWhopPlanId(extractMembershipPlanId(m)),
        status: String(m.status || '').toLowerCase().trim(),
      }))
      .filter((item): item is { membership: WhopMembershipLike; plan: 'pro' | 'creator'; status: string } =>
        Boolean(item.plan)
      );

    const bestMatch =
      resolvedMatches.find((item) => item.plan === 'pro') || resolvedMatches[0];

    if (!bestMatch) {
      return {
        valid: false,
        error: 'No active Whop membership found for this email.',
      };
    }

    const periodEnd = extractMembershipPeriodEnd(bestMatch.membership);
    const manageUrl = bestMatch.membership.manage_url || 'https://whop.com/hub';

    upgradeUserPlan({
      email: normalizedEmail,
      tier: bestMatch.plan,
      interval: 'month',
      status: bestMatch.status === 'trialing' ? 'trialing' : 'active',
      customerId:
        bestMatch.membership.member_id ||
        bestMatch.membership.member?.id ||
        bestMatch.membership.user?.id,
      subscriptionId: bestMatch.membership.id,
      manageUrl,
      currentPeriodEnd: periodEnd,
      paymentProvider: 'whop',
      recordInvoice: false,
    });

    const syncedSub = updateUserSubscription(normalizedEmail, {
      cancelAtPeriodEnd: Boolean(bestMatch.membership.cancel_at_period_end),
    });

    return {
      valid: true,
      plan: bestMatch.plan,
      status: bestMatch.status,
      membershipId: bestMatch.membership.id,
      currentPeriodEnd: periodEnd,
      manageUrl,
      subscription: syncedSub,
    };
  } catch (err: any) {
    console.warn('[Whop Verify License Error]:', err?.message || err);
    return {
      valid: false,
      error: err?.message || 'Unable to verify Whop membership right now.',
    };
  }
}

export async function syncUserWhopEntitlementFromApi(
  email: string,
  forceRefresh = false
): Promise<UserSubscriptionState> {
  const normalized = email.toLowerCase().trim();
  const existing = getUserSubscription(normalized);
  if (isVipEmail(normalized)) return existing;
  if (!isWhopApiConfigured()) return existing;

  const lastSync = lastWhopSyncAt.get(normalized) || 0;
  if (!forceRefresh && Date.now() - lastSync < 60_000) {
    return existing;
  }

  lastWhopSyncAt.set(normalized, Date.now());
  const verified = await verifyWhopLicense({ email: normalized });
  if (verified.valid && verified.subscription) {
    return verified.subscription;
  }

  if (existing.tier !== 'free' && existing.paymentProvider === 'whop') {
    const activeGift = activeGiftPasses.get(canonicalizeEmailForQuota(normalized));
    if (activeGift && !isGiftPassExpired(activeGift)) {
      return applyGiftPassToSubscription(activeGift);
    }
    return downgradeUserToFree(normalized);
  }

  return existing;
}

export async function verifyWhopCheckoutReturn(params: {
  email: string;
  membershipId?: string;
  licenseKey?: string;
}): Promise<{
  verified: boolean;
  plan?: 'pro' | 'creator';
  status?: string;
  membershipId?: string;
  subscription: UserSubscriptionState;
  message: string;
}> {
  const normalized = params.email.toLowerCase().trim();
  const res = await verifyWhopLicense({
    email: normalized,
    licenseKey: params.licenseKey || params.membershipId,
  });

  if (res.valid && res.plan) {
    return {
      verified: true,
      plan: res.plan,
      status: res.status,
      membershipId: res.membershipId,
      subscription: res.subscription || getUserSubscription(normalized),
      message: `Verified ${res.plan.toUpperCase()} membership via Whop.`,
    };
  }

  return {
    verified: false,
    subscription: getUserSubscription(normalized),
    message:
      res.error ||
      'No active Whop membership found yet. Make sure you checked out with your ChannelDNA email or paste your Whop membership ID.',
  };
}

// ============================================================================
// WHOP STANDARD WEBHOOKS SIGNATURE VERIFICATION & HANDLER
// ============================================================================

function verifyWhopWebhookSignature(
  rawBody: string,
  webhookId: string,
  webhookTimestamp: string,
  webhookSignature: string,
  secret: string
): void {
  const tsSeconds = Number.parseInt(webhookTimestamp, 10);
  if (!Number.isFinite(tsSeconds)) {
    throw new Error('Invalid webhook-timestamp header.');
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - tsSeconds) > 300) {
    throw new Error('Webhook timestamp outside tolerance window.');
  }

  const keyBytes = secret.startsWith('whsec_')
    ? Buffer.from(secret.slice('whsec_'.length), 'base64')
    : Buffer.from(secret, 'utf8');

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expectedSig = crypto
    .createHmac('sha256', keyBytes)
    .update(signedContent)
    .digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  const candidates = webhookSignature
    .split(/\s+/)
    .map((entry) => entry.trim())
    .filter(Boolean);

  let matched = false;
  for (const entry of candidates) {
    const parts = entry.split(',');
    const version = parts[0];
    const sig = parts[1];
    if (version !== 'v1' || !sig) continue;
    const sigBuf = Buffer.from(sig, 'utf8');
    if (sigBuf.length === expectedBuf.length && crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      matched = true;
      break;
    }
  }

  if (!matched) {
    throw new Error('Invalid Whop webhook signature.');
  }
}

export async function verifyAndHandleWhopWebhook(
  rawBody: string,
  headers: Record<string, string | string[] | undefined>
): Promise<{ received: boolean; eventType: string; duplicate?: boolean }> {
  const webhookSecret = process.env.WHOP_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    throw new Error('WHOP_WEBHOOK_SECRET is not configured.');
  }

  const headerValue = (name: string) => {
    const val = headers[name] || headers[name.toLowerCase()];
    return Array.isArray(val) ? val[0] : val || '';
  };

  const webhookId = headerValue('webhook-id');
  const webhookSignature = headerValue('webhook-signature');
  const webhookTimestamp = headerValue('webhook-timestamp');

  if (!webhookId || !webhookSignature || !webhookTimestamp) {
    throw new Error('Missing required Whop webhook signature headers.');
  }

  verifyWhopWebhookSignature(
    rawBody,
    webhookId,
    webhookTimestamp,
    webhookSignature,
    webhookSecret
  );

  const payload = JSON.parse(rawBody) as any;
  const eventType: string = payload?.type || payload?.action || '';

  if (processedWebhookIds.has(webhookId)) {
    return { received: true, eventType: eventType || 'unknown', duplicate: true };
  }
  processedWebhookIds.add(webhookId);

  const data = (payload?.data || {}) as WhopMembershipLike;
  let customerEmail = extractMembershipEmail(data);

  if (!customerEmail && data.member_id && isWhopApiConfigured()) {
    const memberRes = await whopApiRequest(`/members/${encodeURIComponent(data.member_id)}`);
    if (memberRes.ok && typeof memberRes.data?.email === 'string') {
      customerEmail = memberRes.data.email.toLowerCase().trim();
    }
  }

  if (!customerEmail) {
    return { received: true, eventType };
  }

  lastWhopSyncAt.delete(customerEmail);
  const planId = extractMembershipPlanId(data);

  switch (eventType) {
    case 'membership.activated':
    case 'membership.went_valid':
    case 'membership_went_valid': {
      const tier = resolveTierFromWhopPlanId(planId) || 'creator';
      upgradeUserPlan({
        email: customerEmail,
        tier,
        interval: 'month',
        customerId: data.member_id || data.user?.id,
        subscriptionId: data.id,
        manageUrl: data.manage_url || 'https://whop.com/hub',
        currentPeriodEnd: extractMembershipPeriodEnd(data),
        paymentProvider: 'whop',
      });
      break;
    }

    case 'membership.cancel_at_period_end_changed': {
      updateUserSubscription(customerEmail, {
        cancelAtPeriodEnd: Boolean(data.cancel_at_period_end),
        currentPeriodEnd:
          extractMembershipPeriodEnd(data) || getUserSubscription(customerEmail).currentPeriodEnd,
      });
      break;
    }

    case 'membership.deactivated':
    case 'membership.went_invalid':
    case 'membership_went_invalid': {
      const periodEnd = extractMembershipPeriodEnd(data);
      const periodEndMs = periodEnd ? new Date(periodEnd).getTime() : 0;
      if (data.cancel_at_period_end && periodEndMs > Date.now()) {
        updateUserSubscription(customerEmail, {
          cancelAtPeriodEnd: true,
          currentPeriodEnd: periodEnd,
        });
      } else {
        downgradeUserToFree(customerEmail);
      }
      break;
    }

    case 'payment.failed':
    case 'payment_failed': {
      updateUserSubscription(customerEmail, {
        status: 'past_due',
      });
      break;
    }

    default:
      break;
  }

  return { received: true, eventType };
}

// ============================================================================
// PRINTABLE RECEIPT / INVOICE HTML
// ============================================================================

export function generatePrintableReceiptHtml(
  invoiceId: string,
  email: string = DEFAULT_USER_EMAIL
): string {
  const sub = getUserSubscription(email);
  const defaultAmount = sub.tier === 'pro' ? 14.99 : 7.99;
  const defaultPlanName = sub.tier === 'pro' ? 'Pro' : 'Creator';

  const invoice = sub.invoices.find((i) => i.id === invoiceId) || {
    id: invoiceId,
    number: `INV-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    date: new Date().toISOString(),
    amount: defaultAmount,
    currency: 'USD',
    status: 'paid' as const,
    planName: defaultPlanName,
    billingInterval: sub.billingInterval,
  };

  const formattedDate = new Date(invoice.date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const paymentMethodLabel = sub.paymentMethod
    ? `${sub.paymentMethod.brand} •••• ${sub.paymentMethod.last4}`
    : sub.paymentProvider === 'vip'
    ? 'VIP Complimentary Pass'
    : 'Processed via Whop Checkout';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Receipt - ${invoice.number} - ChannelDNA</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1e293b; line-height: 1.5; padding: 40px 20px; background: #f8fafc; }
    .invoice-card { max-width: 680px; margin: 0 auto; background: #ffffff; border-radius: 12px; border: 1px solid #e2e8f0; padding: 40px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #f1f5f9; padding-bottom: 24px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 800; color: #0f172a; }
    .brand span { color: #6366F1; }
    .badge-paid { background: #dcfce7; color: #166534; padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 700; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 30px; font-size: 13px; color: #64748b; }
    .grid strong { color: #0f172a; display: block; font-size: 14px; margin-bottom: 2px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    th { text-align: left; padding: 12px 8px; border-bottom: 1px solid #cbd5e1; font-size: 12px; text-transform: uppercase; color: #64748b; }
    td { padding: 16px 8px; border-bottom: 1px solid #f1f5f9; font-size: 14px; }
    .total-row { display: flex; justify-content: flex-end; gap: 40px; font-size: 16px; font-weight: 700; color: #0f172a; padding-top: 16px; border-top: 2px solid #0f172a; }
    .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 20px; }
    @media print { body { background: #fff; padding: 0; } .invoice-card { border: none; box-shadow: none; padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="no-print" style="margin-bottom: 20px; display: flex; justify-content: flex-end;">
      <button onclick="window.print()" style="background: #6366f1; color: white; border: none; padding: 8px 16px; border-radius: 6px; font-weight: 600; cursor: pointer;">Print / Save as PDF</button>
    </div>

    <div class="header">
      <div>
        <div class="brand">Channel<span>DNA</span></div>
        <div style="font-size: 12px; color: #64748b; margin-top: 4px;">YouTube Reverse Engineering Studio</div>
      </div>
      <div style="text-align: right;">
        <span class="badge-paid">Paid</span>
        <div style="font-size: 13px; font-weight: 600; color: #0f172a; margin-top: 6px;">${invoice.number}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <strong>Billed To:</strong>
        ${email}<br>
        Account ID: usr_${email.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10)}
      </div>
      <div style="text-align: right;">
        <strong>Date of Issue:</strong>
        ${formattedDate}<br>
        Payment Method: ${paymentMethodLabel}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th>Interval</th>
          <th style="text-align: right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <strong>${invoice.planName}</strong><br>
            <span style="font-size: 12px; color: #64748b;">Channel reverse engineering suite, deep pattern analysis &amp; AI exports</span>
          </td>
          <td>${invoice.billingInterval === 'year' ? 'Annual (1 Year)' : 'Monthly (1 Month)'}</td>
          <td style="text-align: right; font-weight: 600;">$${invoice.amount.toFixed(2)} ${invoice.currency}</td>
        </tr>
      </tbody>
    </table>

    <div class="total-row">
      <span>Total Paid:</span>
      <span>$${invoice.amount.toFixed(2)} ${invoice.currency}</span>
    </div>

    <div class="footer">
      Thank you for choosing ChannelDNA Studio. For billing support, contact profblackie001@gmail.com.
    </div>
  </div>
</body>
</html>
`;
}


/** Aggregate subscription counts by tier for the admin metrics endpoint. */
export function getSubscriptionTierCounts(): Record<string, number> {
  const counts: Record<string, number> = { free: 0, creator: 0, pro: 0 };
  for (const sub of userSubscriptions.values()) {
    counts[sub.tier] = (counts[sub.tier] || 0) + 1;
  }
  return counts;
}
