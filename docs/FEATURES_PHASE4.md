# Phase 4 — Tracked channels, outlier alerts, Next-10-Videos packs

Sellable features built on the Phase 1–3 base (auth, Firestore DurableStore,
measurement). All state lives in DurableMaps, so it survives restarts once
`FIREBASE_SERVICE_ACCOUNT_JSON` is set (see `docs/PERSISTENCE.md`); otherwise
it is in-memory like the rest of the app.

## Tier limits (existing prices unchanged)

| Feature | Free ($0) | Creator ($7.99/mo) | Pro ($14.99/mo) |
| --- | --- | --- | --- |
| Tracked competitor channels | 1 | 5 | 20 |
| Outlier alerts (in-app) | yes | yes | yes |
| Force-refresh tracked channel | no (6h cache) | yes | yes |
| Next-10-Videos packs | preview only (locked) | 5/day | 20/day |
| Pack Markdown export + share link | — | yes | yes |

Limits are defined once in `SUBSCRIPTION_PLANS`
(`limits.trackedChannels`, `limits.nextVideoPacksPerDay` in
`server/billingEngine.ts`, typed in `src/types.ts`) and shown in pricing copy.
Pack generation uses its own daily feature quota (`next_video_pack`), **not**
analysis credits; a failed generation refunds the quota unit. Free users are
tier-gated (HTTP 402, `requiresUpgrade`) before any quota is consumed.

## Tracked channels

- Add by channel URL, @handle, channel ID or video URL. Snapshot = channel
  stats (subscribers / total views / video count) + latest 15 uploads with
  view counts.
- Snapshots are reused for **6 hours**. Manual refresh inside that window
  returns the cached snapshot (`fetched: false`) unless a paid user forces it.
- Each refresh keeps the previous snapshot, so the UI shows subscriber/view/
  video deltas since last check.
- Re-adding an already-tracked channel is a no-op (200, `alreadyTracked`).

### YouTube quota behaviour

A snapshot costs **~3 Data API units** (`channels.list` + `playlistItems.list`
+ `videos.list`). It never uses `search.list` (100 units) and never fetches
transcripts — a handle that does not resolve directly returns an error instead
of falling back to search. Against the default 10,000 units/day quota that is
roughly 3,000 snapshots/day before other features (analysis, outlier radar)
spend anything.

Periodic checker: every 6 hours (env `TRACKING_PERIODIC_INTERVAL_MS`, minimum
1h) it refreshes at most **20** channels that have not been checked in **12h**,
oldest first. Disable with `TRACKING_PERIODIC_CHECKS=off`. A channel that
errors is marked checked so it is not retried every run. Worst case added
spend: 20 channels × 4 runs/day × 3 units = **240 units/day**, regardless of
user count — but note this cap means with many tracked channels, periodic
coverage is best-effort; manual refresh is the guaranteed path. Raise
`PERIODIC_MAX_PER_RUN` in `server/trackingEngine.ts` only with quota headroom
(or a quota extension from Google).

## Outlier alerts

A video alerts when **all** of these hold at snapshot time:

- published within the last **14 days**,
- the channel has at least **5** other recent videos in the snapshot,
- the **median** views of those other videos is **≥ 1,000** (noise floor for
  tiny channels),
- the video's views are **≥ 3×** that median (candidate excluded from its own
  baseline).

Alerts are deduped per user + channel + video, stored in
`server_outlier_alerts`, shown in the Tracking view with an unread badge in
the nav, and can be marked read individually or all at once. **In-app only**
for now; email/push delivery is future work (needs a mail provider + opt-in).

## Next-10-Videos pack

From a saved channel analysis, one click generates 10 ideas, each with 3 title
options, a first-3-seconds hook, thumbnail text + visual brief, 5–7 outline
beats, why it fits the channel's proven formats/pillars, and format/pillar
tags. Generation goes through the existing AI provider path, so Phase 3 cost
metering records it under feature `next_video_pack`. Packs are saved per user
(`server_next_video_packs`), listed in the Tracking view, and exportable as
Markdown.

### Share links

A pack owner can create a public read-only report link
(`GET /api/report/<token>`, Markdown by default, `?format=json` for JSON).
Tokens are 192-bit random, revocable by the owner, and the public payload
contains no owner data. Blueprint share links were **skipped**: blueprints
have no owner model in the existing system (any signed-in user can fetch one
by analysis ID), so a share/revoke flow there would be theatre until blueprint
ownership exists.

## Endpoints (all require Firebase auth except the public report)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/tracking/channels` | list + limit + unread count |
| POST | `/api/tracking/channels` | `{input}`; 402 at tier cap |
| POST | `/api/tracking/channels/:channelId/refresh` | `{force}` paid-only force |
| DELETE | `/api/tracking/channels/:channelId` | untrack |
| GET | `/api/tracking/alerts` | latest 100 + unread |
| POST | `/api/tracking/alerts/:alertId/read` | mark one read |
| POST | `/api/tracking/alerts/read-all` | mark all read |
| GET | `/api/packs` | list + tier + packs/day |
| POST | `/api/packs/generate` | `{analysis}` or `{analysisId}`; 402 free/quota |
| GET | `/api/packs/:packId/export` | Markdown download |
| POST | `/api/packs/:packId/share` | create/reuse share token |
| DELETE | `/api/packs/:packId/share` | revoke share link |
| GET | `/api/report/:token` | **public** read-only pack report |

Analytics events: `track_channel`, `alert_created`, `pack_generated`
(Phase 3 funnel, hashed users only).

## Tests

- `bun scripts/tracking-test.ts` — outlier rule, tier limits, quota backstop,
  Markdown, share lifecycle.
- `PORT=3110 node scripts/phase4-smoke.mjs` — against a locally running
  built server: health, plan limits, 401s on every new endpoint, public
  report 404, fake MCP token 401, admin 401.
