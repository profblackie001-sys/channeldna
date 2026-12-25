# Firestore persistence (Phase 2)

## Why

Subscriptions, usage counters, API keys, blueprints, chats, gift passes and
OAuth client records used to live only in server memory. Every restart
(Render redeploy, spin-down, crash) wiped them: paying users could lose
their tier/credits, API keys stopped working, blueprints and chats vanished.

They are now write-through persisted to Firestore (`server/durableStore.ts`)
**when a Firebase service account is configured**. Until then the server
behaves exactly as before (in-memory only) and logs a loud warning at
startup:

```
[Persistence] WARNING: FIREBASE_SERVICE_ACCOUNT_JSON is not configured, ...
```

## Activate it (one-time, ~5 minutes)

### 1. Get a service-account key from Firebase

1. Open the [Firebase console](https://console.firebase.google.com/) and
   select the ChannelDNA project (the same project as
   `firebase-applet-config.json`).
2. Click the gear icon → **Project settings** → **Service accounts** tab.
3. Click **Generate new private key** → **Generate key**. A JSON file
   downloads. Treat it like a password: never commit it, never paste it in
   chat.
4. Make sure Firestore is enabled for the project: left sidebar →
   **Firestore Database**. If it asks, create the database (production
   mode). No collections need to be created by hand; the server creates
   them on first write.

### 2. Set the env var on Render

1. Open the Render dashboard → the `channeldna` web service →
   **Environment**.
2. Add an environment variable:
   - **Key:** `FIREBASE_SERVICE_ACCOUNT_JSON`
   - **Value:** the entire contents of the downloaded JSON file, pasted as
     one line. (Base64 of the file also works if your tooling prefers it.)
3. Save. Render redeploys automatically.

Alternatively, for local/self-hosted runs, set
`GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json` instead.

### 3. Verify

In the Render logs after deploy you should see:

```
[Persistence] Firestore persistence enabled (service account configured).
[Persistence] Hydrated N doc(s) from server_subscriptions.   (once data exists)
```

Then create an API key (or use a credit), restart/redeploy the service, and
confirm the key/credits still work.

## What is stored where

All collections are prefixed `server_` and are only accessed with the Admin
SDK, which bypasses Firestore security rules. The existing rules
default-deny these collections to client SDKs, so browser users cannot read
or write them. Each document is `{ key, value, updatedAt }` under a SHA-256
of the map key (the original key is readable in the `key` field). Values
larger than ~700 KB JSON are split into chunk documents and reassembled on
load.

| Collection | Contents |
| --- | --- |
| `server_subscriptions` | Tier, status, credits/usage counters, invoices per user |
| `server_ip_usage_counters` | Free analyses per IP per day |
| `server_feature_usage_counters` | Daily feature quotas (outliers, blueprint, ...) |
| `server_gift_passes` / `server_revoked_gift_passes` | Active / revoked gift passes |
| `server_claimed_memberships` | Whop membership → owner email (anti-sharing) |
| `server_processed_webhooks` | Whop webhook idempotency (pruned after 30 days) |
| `server_credited_payments` | Credit-pack payment idempotency |
| `server_api_keys` | API keys, **SHA-256 hashed** (raw keys never stored) |
| `server_api_usage_logs` | Last 100 API usage log entries |
| `server_blueprints` | Generated blueprints (by blueprint id and analysis id) |
| `server_saved_insights` | Saved insights per analysis |
| `server_conversations` / `server_conversation_state` | Chat history / intent state |
| `server_visual_evidence` | Visual-evidence analyses + version history |
| `server_oauth_clients` / `server_oauth_codes` | OAuth registrations (secret hashed) / codes |

Usage counters and subscription credit changes are applied with Firestore
transactions/increments, so concurrent instances do not overwrite each
other's increments. Other records are last-writer-wins per key.

## Deliberately still in memory

- Analysis/result caches, outlier scan cache, AI section caches — recomputed
  on demand; persisting them would cost writes for no correctness gain.
- Per-minute API rate-limit windows — they reset within 60 seconds anyway.
- Whop sync throttle timestamps — losing them allows one extra sync.
- In-flight analysis locks and SSE sessions — inherently per-process.

## Notes / limits

- Writes are queued per key and flushed on `SIGTERM`/`SIGINT` (Render sends
  SIGTERM on deploy). A hard crash can still lose the last few milliseconds
  of writes; counters use transactions to minimise that window.
- Blueprints are stored under two keys (blueprint id + analysis id), so
  each blueprint occupies two documents. Fine at current scale; dedupe with
  alias docs if storage cost ever matters.
- OAuth records persist, but token issuance still fails closed until the
  flow is bound to an authenticated user. Persistence does not change that.
- Rotating the service-account key: generate a new key in Firebase, update
  the Render env var, then delete the old key in Google Cloud Console →
  IAM → Service Accounts.
