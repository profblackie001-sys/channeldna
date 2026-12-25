// Phase 3 smoke checks against a locally running server (dummy env).
// Start server first, e.g.:
//   ADMIN_API_TOKEN=dummy-admin-token PORT=3109 bun run start
// Usage: PORT=3109 ADMIN_API_TOKEN=dummy-admin-token node scripts/phase3-smoke.mjs
const base = `http://127.0.0.1:${process.env.PORT || 3109}`;
const adminToken = process.env.ADMIN_API_TOKEN || 'dummy-admin-token';
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const health = await fetch(`${base}/api/health`);
check('GET /api/health 200', health.status === 200, `status=${health.status}`);

// Guest-safe action that records a funnel event
await fetch(`${base}/`).catch(() => null);

// Admin endpoint fails closed without / with wrong token
const noToken = await fetch(`${base}/api/admin/metrics`);
check('GET /api/admin/metrics no token -> 401', noToken.status === 401, `status=${noToken.status}`);
const wrongToken = await fetch(`${base}/api/admin/metrics`, { headers: { 'x-admin-token': 'wrong' } });
check('GET /api/admin/metrics wrong token -> 401', wrongToken.status === 401, `status=${wrongToken.status}`);

// Fake MCP token still 401 (Phase 1 security intact)
const mcp = await fetch(`${base}/api/v1/mcp`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer vip_mcp_token_fake' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
});
check('POST /api/v1/mcp fake token -> 401', mcp.status === 401, `status=${mcp.status}`);

// Admin endpoint works with the dummy token and shows the landing_view
const admin = await fetch(`${base}/api/admin/metrics`, { headers: { 'x-admin-token': adminToken } });
const metrics = await admin.json().catch(() => ({}));
check('GET /api/admin/metrics with token -> 200', admin.status === 200, `status=${admin.status}`);
check('metrics has funnel + ai + tiers',
  Boolean(metrics.last7Days?.funnel) && Boolean(metrics.last30Days) &&
  Array.isArray(metrics.topErrors) && Boolean(metrics.subscriptionTierCounts),
  JSON.stringify(Object.keys(metrics)));
check('landing_view recorded from guest GET /',
  (metrics.last7Days?.funnel?.landing_view || 0) >= 1,
  JSON.stringify(metrics.last7Days?.funnel));

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
