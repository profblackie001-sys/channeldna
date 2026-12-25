// Phase 3 measurement unit tests: cost estimation, funnel aggregation,
// error sanitization. Run: bun scripts/measurement-test.ts
process.env.ANALYTICS_HASH_SALT = 'test-salt';
process.env.AI_PRICE_OVERRIDES_JSON = JSON.stringify({
  'custom-model-x': { inputPer1M: 10, outputPer1M: 20 },
});

const { estimateCostUsd, estimateTokens, priceForModel, __resetPriceOverridesForTests } =
  await import('../server/aiPricing');
__resetPriceOverridesForTests();
const { recordEvent, recordAiCall, captureError, getMetricsSummary, hashId, flushMeasurementWrites } =
  await import('../server/measurement');

let failures = 0;
const check = (name: string, ok: boolean, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

// Cost estimation
check('free model costs 0', estimateCostUsd('openrouter', 'openrouter/free', 1_000_000, 1_000_000) === 0);
check(
  'mistral-large estimate',
  estimateCostUsd('xkiro', 'mistralai/mistral-large-2512', 1_000_000, 500_000) === 5,
  String(estimateCostUsd('xkiro', 'mistralai/mistral-large-2512', 1_000_000, 500_000))
);
check('env override wins', estimateCostUsd('x', 'custom-model-x', 100_000, 100_000) === 3);
check('unknown model uses default price', priceForModel('x', 'nope-9000').inputPer1M === 1.0);
check('estimateTokens ~4 chars/token', estimateTokens('a'.repeat(400)) === 100);
check('hashId hides email', !hashId('Person@Example.com').includes('@') && hashId('a@b.com') === hashId('A@B.com'));

// Funnel + AI aggregation
recordEvent('landing_view');
recordEvent('analyze_started', { userId: 'user1@example.com' });
recordEvent('analyze_completed', { userId: 'user1@example.com' });
recordEvent('analyze_failed', { userId: 'user2@example.com' });
recordAiCall({
  feature: 'chat', provider: 'xkiro', model: 'mistralai/mistral-large-2512',
  inputTokens: 1_000_000, outputTokens: 0, estimated: false, success: true,
  userHash: hashId('user1@example.com'),
});
recordAiCall({
  feature: 'channel_analysis', provider: 'gemini', model: 'gemini-4-hydrogen',
  inputTokens: 1000, outputTokens: 1000, estimated: true, success: false,
});
captureError(new Error('boom for user1@example.com with Bearer abcdefghijklmnop'), { type: 'test_error' });
flushMeasurementWrites();

const summary = getMetricsSummary({ free: 3, creator: 1, pro: 2 });
const funnel = summary.last7Days.funnel;
check('funnel landing_view=1', funnel.landing_view === 1, JSON.stringify(funnel));
check('funnel analyze_completed=1', funnel.analyze_completed === 1);
check('funnel analyze_failed=1', funnel.analyze_failed === 1);
check('active users estimate=2', summary.last7Days.activeUsersEstimate === 2, String(summary.last7Days.activeUsersEstimate));
check('ai chat cost $2', summary.last7Days.aiByFeature.chat?.costUsd === 2, JSON.stringify(summary.last7Days.aiByFeature));
check('failed ai call cost $0 + failure counted',
  summary.last7Days.aiByFeature.channel_analysis?.costUsd === 0 &&
  summary.last7Days.aiByFeature.channel_analysis?.failures === 1);
check('estimated calls flagged', summary.last7Days.aiTotals.estimatedCalls === 1);
check('tier counts passthrough', summary.subscriptionTierCounts.pro === 2);
const errText = JSON.stringify(summary.recentErrors);
check('error sanitized (no email/token)', !errText.includes('user1@example.com') && !errText.includes('abcdefghijklmnop'), errText.slice(0, 200));
check('recent events have no raw email', !JSON.stringify(summary.recentEvents).includes('@example.com'));

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
