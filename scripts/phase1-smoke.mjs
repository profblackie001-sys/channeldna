// Phase 1 smoke checks against a locally running server.
// Usage: PORT=3107 node scripts/phase1-smoke.mjs
const base = `http://127.0.0.1:${process.env.PORT || 3107}`;
let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const home = await fetch(`${base}/`);
const homeText = await home.text();
check('GET / 200', home.status === 200, `status=${home.status}`);
check('title is ChannelDNA', homeText.includes('ChannelDNA — YouTube Channel Intelligence'));
check('no old-brand title', !homeText.includes('Tube' + 'Reverse —'));

for (const path of ['/api/health', '/api/ai/status']) {
  const res = await fetch(`${base}${path}`);
  const body = await res.json().catch(() => ({}));
  check(`GET ${path} 200 ok`, res.status === 200 && body.status === 'ok', `status=${res.status}`);
  check(
    `GET ${path} hides internals`,
    !('provider' in body) && !('aiProvider' in body) && !('model' in body) &&
      !Object.keys(body).some((k) => k.endsWith('Configured')),
    JSON.stringify(body),
  );
}

const plansRes = await fetch(`${base}/api/billing/plans`);
const plans = await plansRes.json().catch(() => ({}));
const free = plans.plans?.find((p) => p.id === 'free');
check('GET /api/billing/plans 200', plansRes.status === 200, `status=${plansRes.status}`);
check('Free chat quota below Creator', free?.limits?.chatQueriesPerDay === 10 && free?.limits?.chatQueriesPerMonth === 100,
  JSON.stringify(free?.limits));

const mcpBody = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
for (const [name, headers] of [
  ['no token', {}],
  ['fake vip prefix', { authorization: 'Bearer vip_mcp_token_deadbeef' }],
  ['fake claude prefix', { authorization: 'Bearer claude_deadbeef' }],
  ['fake authcode prefix', { authorization: 'Bearer authcode_deadbeef' }],
]) {
  const res = await fetch(`${base}/api/v1/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: mcpBody,
  });
  check(`POST /api/v1/mcp ${name} -> 401`, res.status === 401, `status=${res.status}`);
}

const tokenRes = await fetch(`${base}/oauth/token`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ grant_type: 'authorization_code', code: 'authcode_fake', client_id: 'claude_default' }),
});
check('POST /oauth/token fake code rejected', tokenRes.status === 400, `status=${tokenRes.status}`);

const userinfo = await fetch(`${base}/oauth/userinfo`);
check('GET /oauth/userinfo unauthenticated -> 401', userinfo.status === 401, `status=${userinfo.status}`);

process.exit(failures ? 1 : 0);
