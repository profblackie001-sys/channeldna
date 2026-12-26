// Outlier Radar tier-limit tests. Run: bun scripts/outlier-quota-test.ts
process.env.FIREBASE_SERVICE_ACCOUNT_JSON = '';
const {
  OUTLIER_RADAR_LIMITS,
  getOutlierRadarQuota,
  getFeatureQuotaStatus,
  checkAndConsumeFeatureQuota,
  refundFeatureQuota,
} = await import('../server/billingEngine');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

check('free limits 3/day, 1 custom, preview 5',
  OUTLIER_RADAR_LIMITS.free.scansPerDay === 3 &&
  OUTLIER_RADAR_LIMITS.free.customScansPerDay === 1 &&
  OUTLIER_RADAR_LIMITS.free.resultsPreview === 5);
check('creator higher than free', OUTLIER_RADAR_LIMITS.creator.scansPerDay > OUTLIER_RADAR_LIMITS.free.scansPerDay && OUTLIER_RADAR_LIMITS.creator.resultsPreview > 5);
check('pro highest', OUTLIER_RADAR_LIMITS.pro.scansPerDay > OUTLIER_RADAR_LIMITS.creator.scansPerDay);

const email = `quota-test-${Date.now()}@example.com`;
const before = getOutlierRadarQuota(email);
check('new free user full allowance', before.tier === 'free' && before.scansRemaining === 3 && before.customScansRemaining === 1);
check('peek does not consume', getOutlierRadarQuota(email).scansRemaining === 3);

check('scan 1 allowed', checkAndConsumeFeatureQuota('outliers', email).allowed);
check('scan 2 allowed', checkAndConsumeFeatureQuota('outliers', email).allowed);
check('remaining reflects consumption', getFeatureQuotaStatus('outliers', email).remaining === 1);
check('scan 3 allowed', checkAndConsumeFeatureQuota('outliers', email).allowed);
const blocked = checkAndConsumeFeatureQuota('outliers', email);
check('scan 4 blocked with upgrade reason', !blocked.allowed && /Upgrade/.test(blocked.reason || '') && blocked.remaining === 0);

refundFeatureQuota('outliers', email);
check('refund restores one scan (failed-scan path)', getOutlierRadarQuota(email).scansRemaining === 1);

check('custom scan 1 allowed', checkAndConsumeFeatureQuota('outliers_custom', email).allowed);
check('custom scan 2 blocked for free', !checkAndConsumeFeatureQuota('outliers_custom', email).allowed);
check('custom quota independent of general', getOutlierRadarQuota(email).scansRemaining === 1);

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
