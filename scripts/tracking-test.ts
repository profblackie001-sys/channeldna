// Phase 4 unit tests: outlier detection, tier limits, pack markdown,
// share-link lifecycle. Run: bun scripts/tracking-test.ts
const {
  median,
  detectOutliers,
  canTrackMore,
  formatPackAsMarkdown,
  createPackShare,
  revokePackShare,
  getSharedPack,
  nextVideoPacksStore,
  OUTLIER_MULTIPLIER,
} = await import('../server/trackingEngine');
const { SUBSCRIPTION_PLANS, getPlanLimits, checkAndConsumeFeatureQuota, refundFeatureQuota } =
  await import('../server/billingEngine');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const now = new Date('2026-12-25T12:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();
const vid = (id: string, viewCount: number, ageDays: number) => ({
  id,
  viewCount,
  publishedAt: daysAgo(ageDays),
});

// median
check('median odd', median([3, 1, 2]) === 2);
check('median even', median([1, 2, 3, 4]) === 2.5);
check('median empty', median([]) === 0);

// Outlier: baseline median 10k, candidate 45k (4.5x) 2 days old
const base = [8000, 9000, 10000, 11000, 12000, 10000].map((v, i) => vid(`b${i}`, v, 5 + i));
const hit = detectOutliers([...base, vid('hit', 45000, 2)], now);
check('detects 4.5x outlier', hit.length === 1 && hit[0].videoId === 'hit' && hit[0].multiplier === 4.5,
  JSON.stringify(hit));
check('baseline excludes candidate', hit[0]?.baselineMedianViews === 10000);

// Exactly at threshold counts; just below does not
check('exactly 3x counts', detectOutliers([...base, vid('x', 30000, 1)], now).length === 1);
check('2.9x does not count', detectOutliers([...base, vid('x', 29000, 1)], now).length === 0);
check('multiplier constant is 3', OUTLIER_MULTIPLIER === 3);

// Old breakout does not re-alert
check('old video ignored', detectOutliers([...base, vid('old', 90000, 30)], now).length === 0);

// Tiny channel noise floor: median 200 views
const tiny = [100, 200, 200, 300, 200, 250].map((v, i) => vid(`t${i}`, v, 3 + i));
check('tiny channel below floor ignored', detectOutliers([...tiny, vid('t-hit', 5000, 1)], now).length === 0);

// Too few baseline videos
const few = [10000, 10000, 10000].map((v, i) => vid(`f${i}`, v, 3 + i));
check('insufficient baseline ignored', detectOutliers([...few, vid('f-hit', 90000, 1)], now).length === 0);

// Tier limits
check('free tracks 1', getPlanLimits('free').trackedChannels === 1);
check('creator tracks 5', getPlanLimits('creator').trackedChannels === 5);
check('pro tracks 20', getPlanLimits('pro').trackedChannels === 20);
check('free packs 0/day (preview-only)', getPlanLimits('free').nextVideoPacksPerDay === 0);
check('creator packs 5/day', getPlanLimits('creator').nextVideoPacksPerDay === 5);
check('pro packs 20/day', getPlanLimits('pro').nextVideoPacksPerDay === 20);
check('all plans define new limits',
  SUBSCRIPTION_PLANS.every((p) => typeof p.limits.trackedChannels === 'number' && typeof p.limits.nextVideoPacksPerDay === 'number'));
check('canTrackMore under limit', canTrackMore(0, 1) && canTrackMore(4, 5));
check('canTrackMore at limit', !canTrackMore(1, 1) && !canTrackMore(20, 20));

// Pack quota: free user blocked by limit-0 backstop, no consumption
const freeQuota = checkAndConsumeFeatureQuota('next_video_pack', 'free-test@example.com');
check('free pack quota blocked', !freeQuota.allowed && freeQuota.tier === 'free', JSON.stringify(freeQuota));
refundFeatureQuota('next_video_pack', 'free-test@example.com'); // must not throw / go negative
const freeQuota2 = checkAndConsumeFeatureQuota('next_video_pack', 'free-test@example.com');
check('free pack quota still blocked after refund', !freeQuota2.allowed);

// Pack markdown + share lifecycle (insert directly, no AI call)
const pack = {
  id: 'pack_test123',
  ownerEmail: 'owner@example.com',
  channelId: 'UCtest',
  channelName: 'Test Channel',
  channelHandle: '@testchannel',
  createdAt: now.toISOString(),
  ideas: [
    {
      titleOptions: ['Title One', 'Title Two'],
      hook: 'Stop scrolling, this changes everything.',
      thumbnailText: 'IT WORKED',
      thumbnailVisual: 'Shocked face next to a giant graph.',
      outline: ['Beat 1', 'Beat 2'],
      whyItFits: 'Rides the proven breakdown format.',
      formatName: 'Breakdown',
      pillarName: 'Tutorials',
    },
  ],
};
nextVideoPacksStore.set(pack.id, pack as any);
const md = formatPackAsMarkdown(pack as any);
check('markdown has title/hook/outline',
  md.includes('# Next 10 Videos — Test Channel') && md.includes('Title One') &&
  md.includes('Stop scrolling') && md.includes('1. Beat 1') && md.includes('Why it fits'));

const token = createPackShare('owner@example.com', pack.id);
check('share token unguessable length', Boolean(token && token.length >= 30), token?.slice(0, 6));
const shared = token ? getSharedPack(token) : null;
check('shared pack readable without owner data',
  Boolean(shared) && !(shared as any).ownerEmail && !(shared as any).shareToken);
check('other user cannot share pack', createPackShare('intruder@example.com', pack.id) === null);
check('revoke works', revokePackShare('owner@example.com', pack.id) === true);
check('revoked link dead', token ? getSharedPack(token) === null : false);
check('garbage token rejected', getSharedPack('short') === null && getSharedPack('x'.repeat(40)) === null);

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
