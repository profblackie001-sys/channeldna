# ChannelDNA Firestore Security Specification (Phase 0)

## Data Invariants
1. **Master Source of Truth**: Every user owns a root `/users/{userId}` workspace document (`uid == request.auth.uid`). Every sub-collection (`/private/info`, `/analyses/{analysisId}`, `/blueprints/{blueprintId}`, `/skills/{skillId}`) belongs exclusively to `{userId}` and verifies parent existence via `exists(/databases/$(database)/documents/users/$(userId))` on single-document reads/writes.
2. **Verified Identity Only**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerUid` / `uid` and `createdAt` cannot be spoofed or altered after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Strict Payload Keys & Bounds**: Every create validates exact required + allowed keys via `hasAll` and `hasOnly`, rejects ghost fields, validates string lengths and `isValidId()` regexes (`^[a-zA-Z0-9_-]+$`), and bounds arrays (`detectedStack.size() <= 15`).
5. **PII Isolation**: User email is isolated into `/users/{userId}/private/info` readable and writable only by `userId == request.auth.uid`.
6. **Zero Client Query Delegation**: Every `allow list` validates `request.auth.uid == userId && resource.data.ownerUid == request.auth.uid` without `get()`/`exists()` inside `allow list`.
7. **Monotonic Non-VIP Quotas**: `/users/{userId}/billing/state` enforces `tier == 'free'`, `analysesTotal == 3`, `chatTurnsLimit == 25`, and monotonic decrements (`analysesRemaining <= existing().analysesRemaining`) for all non-VIP accounts. Only verified VIP emails (`profblackie001@gmail.com`, `boyhome126@gmail.com`) may initialize/hold `pro` limits.
8. **Anti-Scraping Shared Cache**: `/sharedChannels/{channelKey}` permits `get` only to verified users (`request.auth.token.email_verified == true`), denies `list` globally (`allow list: if false`), and rejects spoofed `updatedByUid` or early third-party overwrites within 1 hour.

## The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/userA/analyses/an1` with `auth == null`.
2. **Unverified Email Write**: `CREATE /users/userA` with `auth = { uid: 'userA', token: { email_verified: false } }`.
3. **Cross-Tenant Read**: `GET /users/userA/analyses/an1` by `userB`.
4. **Cross-Tenant List Scraping**: `LIST /users/userA/analyses` by `userB`.
5. **PII Leak Attempt**: `GET /users/userA/private/info` by `userB`.
6. **Owner UID Spoofing**: `CREATE /users/userA/analyses/an1` with `ownerUid: 'userB'` while authenticated as `userA`.
7. **Shadow Ghost Field Injection**: `CREATE /users/userA/skills/sk1` with extra field `isAdmin: true`.
8. **ID Poisoning**: `CREATE /users/userA/analyses/<1500-char string>` or slashes/spaces in `analysisId`.
9. **Client Timestamp Forgery**: `CREATE /users/userA/blueprints/bp1` with a hardcoded past `createdAt` Date instead of `request.time`.
10. **Immutable Field Mutation**: `UPDATE /users/userA/analyses/an1` attempting to mutate `ownerUid`, `channelId`, or `createdAt`.
11. **Unbounded Array / Value Poisoning**: `CREATE /users/userA/skills/sk1` with `detectedStack` containing 25 elements or non-string `[123]`.
12. **Orphan Subcollection Write**: `CREATE /users/userA/analyses/an1` before parent `/users/userA` workspace document exists.
13. **Non-VIP Self-Promotion**: `CREATE /users/userC/billing/state` with `tier: 'pro'` or `analysesTotal: 500` by non-VIP `userC`.
14. **Free Credit Inflation**: `UPDATE /users/userC/billing/state` increasing `analysesRemaining` above `existing().analysesRemaining`.
15. **Shared Cache Scraping & Spoofing**: `LIST /sharedChannels` or `CREATE /sharedChannels/veritasium` with mismatched `updatedByUid` or unverified auth.
