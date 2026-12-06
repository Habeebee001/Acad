# Acad architecture

## Persistence: Turso / libSQL
`@libsql/client` connects using `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. Development uses `file:data/acad.db`; a hosted database uses the URL supplied by Turso. Production requires an explicit URL unless `ACAD_DEMO=true`.

`migrations/001_initial.sql` defines separate SQL tables for users, gigs, orders, conversations, messages, reviews, transactions, favorites, disputes, notifications, uploads, auth tokens, outbox, payments, withdrawals, rate limits, reports and audit logs. Documents use JSON columns with validity checks and SQL uniqueness indexes for email, username, reviews, favorites and disputes. The migration is repeatable and records its version.

`withDatabase()` starts a write transaction, loads a request-scoped snapshot via a batch, and applies only changed/deleted records in another batch. AsyncLocalStorage prevents cross-request cache leakage. Financial checks and ledger writes are serialized in the same transaction: concurrent orders cannot spend the same balance. Exceptions roll back the request. No process-global mutable database snapshot or JSON file persistence remains.

### Important scale trade-off
This is an initial transactional repository, not a high-volume query layer: it currently hydrates all collections and serializes API requests through write transactions. Before a large public launch, replace whole-collection hydration with indexed, paginated SQL repositories and narrower transactions. This also avoids loading unrelated private data into each handler’s memory. Turso interactive transactions have short lifetime limits; provider requests are bounded but must be moved to a robust orchestration/outbox design for high latency or high traffic. Load-test the hosted region before release.

## Security
- HTTP-only signed JWT cookies, secure in non-demo production; configurable signing secret required.
- Current-user lookup, suspension checks and token-version checks invalidate stale sessions.
- Zod input schemas, field allowlists, same-origin mutation checks, request limits, persistent rate buckets.
- Reverse-proxy IP trust is opt-in; if disabled, requests share a conservative bucket. Trusted proxies must overwrite client-supplied forwarding headers.
- Reset/verification tokens are single-use, hashed at rest and expire. Reset increments token version.
- Security headers, structured request-failure logs and request IDs. CSP currently permits inline scripts and eval for framework compatibility: tighten with nonces after testing.
- No card details are collected by Acad. Sensitive secrets stay in environment settings.

## Money model
Amounts are USD with two-decimal validation and rounding; provider requests use integer cents. A future ledger migration should use integer minor units throughout.

Order placement debits available wallet credit into a simulated internal escrow ledger. Completion creates pending seller earnings after a 20% demo fee; earnings do not become spendable until the settlement job clears them after 14 days. Buyer fee: 5%, minimum $2. Completion and dispute resolution have state/idempotency guards. These are Acad’s proposed commercial rules, not financial licensing approval.

Checkout uses provider-hosted Stripe sessions. Only signed, timestamp-checked webhooks matching stored amount/currency/session can credit wallets, once per intent. Signed refund/chargeback events create manual reconciliation incidents; automatic recovery from already-spent credit is intentionally not attempted. Operator monitoring/reconciliation is a launch requirement.

Withdrawals reserve available cleared earnings, require verified supported-country connected-account onboarding, and await admin review. Approval creates an idempotent transfer to the connected account. TRANSFERRED does **not** mean the bank payout succeeded. Connected-account bank settlement, failed/reversed transfers, negative balances and regulatory reconciliation must be tested and operationally supported before enabling live money. Demo credit is not withdrawable.

## Files
Private S3-compatible uploads use randomized keys, short-lived presigned PUTs and write-once headers. Completion checks size/type and records the object ETag. Files are quarantined until a trusted scanner approves that exact ETag. `scripts/scan-files.ts` provides a ClamAV worker with size/content checks and bounded archive scanning; ClamAV and signature updates are external infrastructure, not bundled here. An authenticated scanner callback can be used instead.

Only owners, linked order/message participants and administrators can request short-lived downloads. Downloads bind the scanned ETag and force attachment disposition. Bucket permissions, CORS, scan-worker operation and lifecycle deletion are operator responsibilities.

## Jobs and notifications
- `/api/jobs/settle`: auto-completion, late flags, pending earnings clearance and expired-token cleanup; safe to retry.
- `/api/jobs/email`: leases an outbox batch and sends through Resend outside database transactions, with provider idempotency keys and bounded retries. Failed items remain visible in admin operations.
- `/api/events`: authenticated short-lived SSE streams with database checks every three seconds, heartbeats and browser reconnection. This is near-real-time, not a dedicated message broker.
- Inbox polling is a fallback; notifications and activity screens refresh from authorized APIs.

## Moderation
Reporting, order activity/evidence, admin suspension/reinstatement APIs, gig pausing, dispute decisions, withdrawal review and audit records. Account suspension revokes sessions and pauses listings. Soft removal preserves financial/order history. Institutional integrity enforcement still requires human policy and moderation operations.

## Seller progression and gig limits
`src/lib/seller-levels.ts` is the shared Acad policy for both UI and server enforcement. Initial caps: New Seller 4, Level 1 10, Level 2 10, Top Rated 30. Metrics use completed/released orders, distinct buyers, completed gross sales (excluding buyer fees), linked reviews and membership age; client-supplied badges and review counts cannot promote a seller. Top Rated requires current eligibility plus an audited admin approval; approval alone cannot override thresholds.

Creation and archive restoration enforce caps inside the same write transaction, including concurrent requests. Active, paused and draft gigs consume slots; archived gigs do not. Archiving is a soft-delete preserving order/review history. Owners manage listings in `/seller`; archived/paused gigs are not publicly viewable. On reevaluation, a downgrade pauses excess active listings without deleting them. Existing over-limit sellers must archive excess listings before creating/reactivating any. Admin moderation holds cannot be removed through seller activation. Reviews, completion, settlement, workspace and creation refresh levels. These are Acad's initial configurable commercial rules, not a claim to reproduce any other service's complete system.

## Custom offers
Migration `002_custom_offers.sql` adds private immutable offers, a unique seller/request key, conversation lookup index and a unique order/custom-offer index. The migration loader applies numbered SQL files in order; each migration is repeatable.

A seller creates an offer only for their own active gig and a conversation in which they participate. If a conversation is tied to a gig, the offered gig must match. Offer recipients are derived from conversation participants, not client-provided buyer IDs. Terms include title, scope, price, delivery days, revisions and a 1–30 day acceptance window. The composer retains its creation request ID when a request fails so a retry cannot duplicate the same offer.

Offers transition from OPEN to ACCEPTED, DECLINED, WITHDRAWN or EXPIRED. Expiry is enforced on every acceptance and materialized when conversations are read; no worker is required for correctness. Buyers alone accept/decline; the issuing seller alone withdraws. Admin status does not grant offer acceptance rights. Terms cannot be edited after sending; withdraw and replace an open offer to renegotiate.

Acceptance uses the same transaction-local `placeOrder()` helper as gig checkout. It validates service/seller availability, buyer verification, clean owned requirements files and available wallet balance. Stored terms—not request values—determine the order price, fee, delivery deadline and revision limit. The order preserves custom scope, links back to the offer and records an activity event. Delivery begins on acceptance. Existing delivery/revision/completion/refund/review/earnings flows apply unchanged.

Acceptance marks the offer accepted, creates one order and debits the buyer atomically. Replaying acceptance returns the existing order, even if that order was subsequently cancelled; it never creates another charge. Transactions also serialize withdrawal/acceptance races and separate offers competing for the same wallet balance. Insufficient funds do not consume the offer. Email and payment integrations remain pending; production offers cannot bypass missing wallet funds or verification requirements.

Conversation responses include offers only after participant authorization. Offer updates also append ordinary chat messages for unread indicators, email outbox and SSE change detection. Messaging validates the referenced gig/order participants and supports an explicit conversation ID to prevent attaching an unrelated order to a chat.
