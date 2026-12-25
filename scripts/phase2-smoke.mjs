// Phase 2 smoke checks against a locally running server with Firestore
// persistence UNCONFIGURED (in-memory fallback must behave as before).
// Usage: PORT=3108 node scripts/phase2-smoke.mjs
const base = `http://127.0.0.1:${process.env.PORT || 3108}`;
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const health = await fetch(`${base}/api/health`);
const healthBody = await health.json().catch(() => ({}));
check('GET /api/health 200 ok', health.status === 200 && healthBody.status === 'ok', `status=${health.status}`);
check(
  'health hides internals (no persistence/config leak)',
  !Object.keys(healthBody).some((k) => /persist|firestore|firebase|provider|model/i.test(k)),
  JSON.stringify(healthBody)
);

const plansRes = await fetch(`${base}/api/billing/plans`);
const plans = await plansRes.json().catch(() => ({}));
check('GET /api/billing/plans 200', plansRes.status === 200 && Array.isArray(plans.plans), `status=${plansRes.status}`);

// Phase 1 security must not regress: fake MCP tokens still 401
const mcpBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
for (const [name, headers] of [
  ['no token', {}],
  ['fake vip prefix', { authorization: 'Bearer vip_mcp_token_fake' }],
  ['fake claude prefix', { authorization: 'Bearer claude_fake' }],
  ['fake authcode prefix', { authorization: 'Bearer authcode_fake' }],
  ['fake api key', { authorization: 'Bearer tr_live_000000000000000000000000000000000000000000000000' }],
]) {
  const res = await fetch(`${base}/api/v1/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: mcpBody,
  });
  check(`POST /api/v1/mcp ${name} -> 401`, res.status === 401, `status=${res.status}`);
}

// OAuth stays fail-closed: registration works, authorize/token do not mint tokens
const registerRes = await fetch(`${base}/oauth/register`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ client_name: 'phase2-smoke', redirect_uris: ['https://claude.ai/api/auth/callback'] }),
});
const registered = await registerRes.json().catch(() => ({}));
check('POST /oauth/register 201 with client_id+secret', registerRes.status === 201 && Boolean(registered.client_id) && Boolean(registered.client_secret), `status=${registerRes.status}`);

const authorizeRes = await fetch(
  `${base}/oauth/authorize?client_id=${encodeURIComponent(registered.client_id || 'x')}&redirect_uri=${encodeURIComponent('https://claude.ai/api/auth/callback')}&response_type=code`
);
check('GET /oauth/authorize fail-closed 501', authorizeRes.status === 501, `status=${authorizeRes.status}`);

const tokenRes = await fetch(`${base}/oauth/token`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ grant_type: 'authorization_code', code: 'authcode_fake', client_id: registered.client_id }),
});
check('POST /oauth/token fake code rejected', tokenRes.status === 400, `status=${tokenRes.status}`);

const userinfo = await fetch(`${base}/oauth/userinfo`);
check('GET /oauth/userinfo unauthenticated -> 401', userinfo.status === 401, `status=${userinfo.status}`);

console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL PASS');
process.exit(failures ? 1 : 0);
