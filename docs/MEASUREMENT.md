# Measurement (Phase 3)

Self-hosted product analytics, AI cost metering and error tracking.
No third-party trackers, no raw IPs, no email addresses stored — users are
keyed by a salted SHA-256 hash. Data lives in Firestore `server_*`
collections when persistence is configured (see PERSISTENCE.md), otherwise
in memory only.

## Funnel events

Daily aggregates (`server_analytics_daily`, one doc per UTC day) plus a
capped recent-event log (500, `server_analytics_recent`).

| Event | When it fires |
|---|---|
| `landing_view` | `GET /` |
| `analyze_started` | `POST /api/channel/analyze` or `/api/v1/channels/analyze` |
| `analyze_completed` | analyze request finishes 2xx |
| `analyze_failed` | analyze request finishes 5xx (4xx quota/auth rejections are not failures) |
| `signup_completed` | first authenticated request from a user the server has never seen (signup itself happens client-side in Firebase, so this is an approximation) |
| `checkout_started` | `POST /api/billing/checkout` succeeds (session created; payment completion is `subscription_activated`) |
| `subscription_activated` | subscription tier moves free → creator/pro (Whop webhook, license verify, gift, VIP) |
| `api_key_created` | `POST .../keys` succeeds |
| `mcp_call` | `POST .../mcp` finishes 2xx (auth failures excluded) |
| `export_used` | blueprint export download succeeds |

Active users = distinct hashed users seen in events that day/window
(capped at 5,000 tracked per day).

## AI cost metering

Every provider attempt in `ResilientAIProvider` (including failovers) is
recorded per feature (from the route: `channel_analysis`, `chat`,
`blueprint`, `visual_evidence`, `outlier_radar`, `mcp`, …), per
provider/model, per hashed user, per UTC day (`server_ai_cost_daily`).

- Real token usage is used when the provider returns it (chat on
  OpenRouter/xKiro). Otherwise tokens are estimated from text length
  (~4 chars/token; images +1,000 tokens each, YouTube videos +5,000) and
  the call is flagged in `estimatedCalls`.
- Failed attempts are counted but costed at $0 (usually not billed).
- Prices are **estimates** in `server/aiPricing.ts` (USD per 1M tokens).
  Update that file when provider pricing changes, or override without a
  deploy via `AI_PRICE_OVERRIDES_JSON`:
  `{"mistralai/mistral-large-2512":{"inputPer1M":2,"outputPer1M":6}}`
  Keys match the model exactly, then as substring, then provider name.

Not metered: xKiro connectivity/model-list checks (no generation) and
YouTube Data API quota (separate limit, not dollars).

## Error tracking

Capped durable log (200, `server_error_log`): HTTP 5xx responses, AI
provider failures, unhandled rejections, uncaught exceptions (captured,
then the process exits so the host restarts it), and Express errors that
route handlers did not catch. Messages/stacks are truncated and scrubbed
of emails and bearer/API keys. There is no Sentry integration; adding one
later only needs a hook in `captureError` (`server/measurement.ts`).

## Admin endpoint

`GET /api/admin/metrics` returns JSON: funnel + AI cost by feature for the
last 7 and 30 days, daily series, active-user estimate, top/recent errors,
recent events, subscription tier counts, known-user count.

Auth (fails closed): either header `x-admin-token: <ADMIN_API_TOKEN>`
(constant-time compared; `Authorization: Bearer <token>` also works), or a
signed-in super-admin Firebase session. If `ADMIN_API_TOKEN` is unset, only
the super-admin path works.

```bash
curl -H "x-admin-token: $ADMIN_API_TOKEN" https://channeldna.onrender.com/api/admin/metrics
```

There is no admin web page yet; the JSON is the source for a future page.

## Env vars

| Var | Purpose |
|---|---|
| `ADMIN_API_TOKEN` | Token for `/api/admin/metrics`. Long random value; set on Render. |
| `ANALYTICS_HASH_SALT` | Salt for hashing user ids. Changing it resets known-user/active-user continuity. |
| `AI_PRICE_OVERRIDES_JSON` | Optional price-table overrides (see above). |

## Tests

```bash
bun scripts/measurement-test.ts        # unit: pricing, funnel, sanitization
# with a local server running (ADMIN_API_TOKEN=dummy PORT=3109 bun run start):
PORT=3109 ADMIN_API_TOKEN=dummy node scripts/phase3-smoke.mjs
```
