// Phase 4 smoke checks against a locally running server (dummy env).
// Start server first, e.g.:
//   PORT=3110 ADMIN_API_TOKEN=dummy-admin-token bun run build && PORT=3110 ADMIN_API_TOKEN=dummy-admin-token node dist/server.cjs
// Usage: PORT=3110 node scripts/phase4-smoke.mjs
const base = `http://127.0.0.1:${process.env.PORT || 3110}`;
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const health = await fetch(`${base}/api/health`);
check('GET /api/health 200', health.status === 200, `status=${health.status}`);
const healthBody = await health.json().catch(() => ({}));
check('health minimized (no provider/config leak)',
  !('aiProvider' in healthBody) && !('model' in healthBody), JSON.stringify(healthBody));

// Plans expose Phase 4 limits
const plansRes = await fetch(`${base}/api/billing/plans`);
const plans = (await plansRes.json().catch(() => ({}))).plans || [];
const byId = Object.fromEntries(plans.map((p) => [p.id, p]));
check('plans: trackedChannels 1/5/20',
  byId.free?.limits?.trackedChannels === 1 &&
  byId.creator?.limits?.trackedChannels === 5 &&
  byId.pro?.limits?.trackedChannels === 20,
  JSON.stringify(plans.map((p) => [p.id, p.limits?.trackedChannels])));
check('plans: nextVideoPacksPerDay 0/5/20',
  byId.free?.limits?.nextVideoPacksPerDay === 0 &&
  byId.creator?.limits?.nextVideoPacksPerDay === 5 &&
  byId.pro?.limits?.nextVideoPacksPerDay === 20);

// New endpoints require auth
const unauth = [
  ['GET', '/api/tracking/channels'],
  ['POST', '/api/tracking/channels'],
  ['POST', '/api/tracking/channels/UCx/refresh'],
  ['DELETE', '/api/tracking/channels/UCx'],
  ['GET', '/api/tracking/alerts'],
  ['POST', '/api/tracking/alerts/read-all'],
  ['POST', '/api/tracking/alerts/abc/read'],
  ['GET', '/api/packs'],
  ['POST', '/api/packs/generate'],
  ['GET', '/api/packs/pack_x/export'],
  ['POST', '/api/packs/pack_x/share'],
  ['DELETE', '/api/packs/pack_x/share'],
];
for (const [method, path] of unauth) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: method === 'POST' ? '{}' : undefined,
  });
  check(`${method} ${path} unauthenticated -> 401`, res.status === 401, `status=${res.status}`);
}

// Public report: unknown token 404 (not 401, not data)
const report = await fetch(`${base}/api/report/${'x'.repeat(40)}`);
check('GET /api/report/<unknown> -> 404', report.status === 404, `status=${report.status}`);

// Phase 1 security intact: fake MCP token 401
const mcp = await fetch(`${base}/api/v1/mcp`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', authorization: 'Bearer vip_mcp_token_fake' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
});
check('POST /api/v1/mcp fake token -> 401', mcp.status === 401, `status=${mcp.status}`);

// Admin still fail-closed
const admin = await fetch(`${base}/api/admin/metrics`);
check('GET /api/admin/metrics no token -> 401', admin.status === 401, `status=${admin.status}`);

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
