# Acad

An institutional services marketplace with buyer/seller accounts, gigs, private messaging, orders, revisions, reviews, dispute resolution and admin moderation. Services must comply with institutions’ academic integrity rules.

## Stack
Next.js 16, React 19, TypeScript, Tailwind, **Turso/libSQL**, Zod, signed-cookie authentication, S3-compatible private storage, a transactional email outbox and optional Stripe checkout/Connect integrations.

## Local preview
```sh
npm ci
cp .env.example .env.local
npm run db:migrate
npm run db:seed
npm run build
npm run start -- --hostname 0.0.0.0
```
Local demo accounts all use `password123`: buyer@acad.test, sarah@acad.test, michael@acad.test, fatima@acad.test, admin@acad.test. Seeding resets the local database and refuses remote Turso URLs. **Never seed demo users into a hosted database.**

## Checks
```sh
npm run build
npm test
npm audit --audit-level=high
```
Integration tests start a separate application server on port 3101 and use a disposable libSQL database. They do not spend money or send email. Test coverage includes permissions, input tampering, order transitions, pending earnings, double spending, dispute resolution replay, settlement replay, messaging, reporting, payment signatures and password reset revocation. The CI workflow runs these checks on pushes and PRs.

## Hosted setup
See [DEPLOYMENT.md](DEPLOYMENT.md) for Turso, provider configuration, workers, scheduled jobs and launch gates. See [ARCHITECTURE.md](ARCHITECTURE.md) for persistence and transaction trade-offs.

**Status:** implemented and tested locally; not deployed or certified production-ready. Real-provider flows require credentials, supported-country checks, staging tests, reconciliation, legal review and operational setup. Production mode disables demo top-ups and welcome balances.

## Custom offers in the inbox
Sellers can send a fixed-scope quote for an active gig from an existing conversation. Quotes include price, delivery days, revisions and expiry. Buyers may accept or decline; sellers may withdraw an open quote. Acceptance creates a normal order using the agreed terms and reserves available wallet credit, with replay/double-spend protection. Live payment collection remains a separate, pending provider setup.

## Order workspace
The dashboard highlights participant-specific next actions and upcoming deadlines. Orders support search and filters, deep links from the dashboard, local-time delivery/review deadlines, guarded completion/cancellation/dispute actions, separate action drafts, and a refreshable activity/file history. These are presentation improvements; server-side lifecycle, authorization and wallet rules remain authoritative.

## Public seller profiles
Public profiles at `/sellers/[id]` show a seller's introduction, expertise, languages, self-reported availability, active services, and up to eight portfolio samples. Sellers edit these details from Profile. Samples are self-reported and must be owned or shared with permission; they are not verified credentials. Optional sample links must use HTTPS without embedded credentials and open externally with no referrer. Availability does not pause listings.

The public API uses an explicit field allowlist and excludes account email, credentials, wallet data and private order details. Suspended accounts and buyers are not listed. Review summaries are derived from completed seller orders; only the latest 50 reviews are returned, with buyer first names and no buyer or order IDs. Existing document-backed users need no SQL migration for the optional profile fields.

## Service discovery and comparison
Marketplace filters are URL-driven, so searches can be bookmarked or shared and browser Back/Forward restores applied filters. Apply submits all fields together; stale requests are cancelled when the URL changes. Search includes category, discipline, seller language, maximum package price, delivery days and sort order. Budget and delivery must match the same available package; price sorting uses the cheapest qualifying package. Seller language is self-reported and matched without case sensitivity. Suspended sellers and inactive services are excluded from results.

Buyers can compare up to three services in the browse page. Comparison displays the package that matched when selected, including price before buyer fees, delivery, revision allowance and features. Selections survive filter changes within that page, but are not persisted across reloads; the service page remains the source of current terms before checkout.

## Acad Guide: Gemini and multi-turn matching
`/guide` supports back-and-forth refinement using up to 11 recent **buyer messages** per request. Conversations are held in page memory only, not persisted in database/localStorage, and are cleared by reload or Start over. Every request is authenticated and length/schema checked; client history is untrusted user content, not a source of system/assistant instructions. Budget, delivery, language and category controls override inferred conversation constraints. The interpreted brief and constraints are visible for correction.

Enable Gemini only after securely configuring `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-flash-latest`) and `GUIDE_AI_ENABLED=true` in server environment settings. No exposed chat credential was stored or used. The model alias is configurable and may change behavior; pin an available stable model in deployment settings for production evaluations. The old OpenAI integration has been replaced, not used as an automatic fallback.

When a buyer sends a Guide message and Gemini is configured, Gemini first extracts structured requirements from the buyer messages, then ranks IDs from up to eight eligible candidates. Eligibility and fees are always calculated server-side from current listings. Seller content is untrusted data. Model output is schema-validated, unknown/duplicate IDs are rejected, output is JSON-only and calls use a fixed Google host, header-based authentication, a 6-second timeout and 1,500 output-token limit per call, within a shared 7-second external-AI budget per turn. Each AI turn reserves two calls (including failures/unused ranking) against 10 per user and 100 across the database per UTC day. These are call limits, not guaranteed monetary caps.

Only recent buyer messages, constraints and bounded public listing/profile excerpts are sent to Gemini; never account email, wallet data, private marketplace chats or uploads. Provider data use and retention terms still apply, especially on free tiers. The Send action invokes Gemini automatically when configured; an inline disclosure explains the data sharing before submission. Provider errors or quota exhaustion continue with clearly labelled guided matching. Guided mode remembers text and recognizes simple `$22` and `within 3 days` patterns, but does not have semantic understanding; use explicit form fields for reliable constraints. Retrieval remains keyword-based even when Gemini summarizes the conversation, so it may miss relevant services. The assistant cannot send messages, spend wallet credit, access URLs or place orders.

Live Gemini credentials and model availability were not tested from the sandbox; mock coverage validates request structure, history handling, failed/truncated responses and ID restrictions. End-to-end provider testing requires a newly rotated key configured securely. Manual real-device/screen-reader and recommendation-quality evaluations remain necessary.

Mobile improvements include single-pane inbox navigation, a back-to-conversations control, guarded message sending, IME-safe Enter handling, wrapped long text, labelled composer, larger touch targets and 16px mobile inputs.

## Production database incident checks
`/api/health` is the readiness probe (503 on failure). `/api/status` is an HTTP-200 diagnostic document: clients must inspect `ready`, not treat HTTP 200 as database health. It returns only allowlisted error categories/statuses and boolean configuration checks, never raw driver messages, SQL, endpoint values or tokens. A valid URL shape does not verify the hostname identifies the correct database; `tokenLooksLikeJWT` is only a format check, not signature/expiry validation.

Connection errors are checked before schema initialization to separate credentials/endpoint issues from migrations. Failed migration initialization is retried on subsequent requests rather than caching a rejected promise for the instance's lifetime. Surrounding whitespace and one matching quote pair are normalized on database environment settings, but credential contents are never rewritten.

If the status reports HTTP 400 at stage `connection` with `tokenLooksLikeJWT:false`, re-copy a **database access token** from Turso for the same database as `TURSO_DATABASE_URL`. Do not use a management API token, AI-provider key, full shell command, `Bearer ` prefix or an environment assignment as the value. Store it as the Production `TURSO_AUTH_TOKEN` in Vercel and redeploy. Sensitive Vercel values cannot be recovered through this connector. Do not paste replacement tokens into chat, source files or public issue reports. Verify `ready:true` and live service loading after redeploying.


### Guide latency and provider fallbacks
Guide reserves its daily usage allowance in a short transaction, then commits before invoking Gemini using the `AfterDatabase` API response mechanism. The provider wait no longer holds the application's database write lock. Candidate selection uses the request's snapshot; checkout remains authoritative for current availability and pricing. The AI budget bounds external waiting, not total request/database/cold-start latency.

With one eligible candidate, Guide skips a redundant ranking call. A shared 7-second AI deadline and 6-second per-call limit bound provider work. Failures trigger a best-effort per-instance cooldown (30 seconds for transient errors, 60 seconds for credential/model/request errors); no briefs/results are cached and a changed model/key invalidates the cooldown. Raw provider messages are never returned/logged. Safe error categories distinguish credentials, model access, rejected request, quota, timeout and invalid output. The browser shows elapsed time and bounds its request at 20 seconds. Provider availability and actual latency still require signed-in production testing; shorter fallback latency is not a claim of increased model success rate.


### Publishing, deletion and cover moderation
The gig form supplies a stable UUID `Idempotency-Key`. Publication checks that key and a normalized payload fingerprint inside the database write transaction before checking gig limits; exact retries return the existing gig, conflicting key reuse returns 409, and identical submissions across keys are coalesced for 60 seconds. Publication keys stay with the gig even after deletion. Sellers can archive/restore or delete; deletion is a permanent seller-visible removal (`DELETED`) that preserves records for existing orders, reviews and disputes. Deleted gigs do not use a gig slot.

New cover images must be owned approval records, not external URLs. PNG/JPEG input is bounded to 2 MB/16 megapixels, resized and re-encoded to JPEG (metadata stripped), and sent to Gemini's configured model for conservative branding/content checks. SVG, arbitrary URLs, invalid/incomplete provider output, unavailable verification and detected branding are blocked. Cover verification uses GEMINI_API_KEY/GEMINI_MODEL independently of Guide, with 10 attempts per seller and 100 platform-wide per UTC day. Gemini's semantic branding assessment is probabilistic, not a guarantee; production adversarial/quality testing and operator review are still needed. This raster re-encoding pipeline is separate from private document ClamAV scanning. Only approved covers linked to active gigs have a public app image endpoint; R2 remains private and object reads are ETag-bound. Existing legacy covers are not retroactively moderated. Unlinked cover objects need an operator-approved cleanup policy.

Admin overview uses a read-only database transaction limited to users/gigs/orders/disputes, no per-request rate-limit write, compact projections and 30-record pages. Moderation loads only on demand. This reduces lock contention and payload cost, but whole selected collections are still hydrated; it is not a claim of measured production response times or full database scalability.


### Super Admin controls and fee policy
Super Admin is an additional persisted permission on an ADMIN account, not a publicly selectable role. New first-admin bootstrap also activates this permission. If the operator-authorized bootstrap email already belongs to an ADMIN, `/admin` offers password-confirmed one-time owner activation; sessions are invalidated and activation is audited. An ordinary administrator cannot read the owner control endpoint, alter fees or delegate access. The main Super Admin cannot be demoted or removed via delegated-access controls. Remove ADMIN_BOOTSTRAP_EMAIL and redeploy after activation. MFA and a formal out-of-band owner recovery procedure remain recommended launch work.

The control centre shows order/listing status counts, users, disputes/reports, pending scans/mail/withdrawals, and internal ledger totals, plus links to existing operational tools. Counts reflect stored records and are not proof of external provider health or reconciled cash. Mail and live payment activation remain pending. The existing `/profile` page edits the owner's profile without exposing permission fields.

Fee policy defaults remain buyer 5%/USD2 minimum and seller 20%. Super Admin may set buyer percentage 0–30%, buyer minimum USD0–100, seller commission 0–50%, with password reauthentication, a reason, optimistic version checking and an append-only application audit event. These are platform-wide settings, not individual negotiated overrides. Changes apply only at NEW package/custom-offer checkout. New orders snapshot both rates, minimum, calculated commission and policy version. Legacy orders retain the historical 20% seller commission fallback and their stored buyer fee. Release/auto-completion/disputes use the order snapshot, never today's rate. Current policy is used in listing totals, custom-offer estimates, seller-editor previews and Guide eligibility. Updated clients submit the viewed policy version and must refresh/review if fees changed. Offer fee estimates are current acceptance-time fees, not a guarantee of the fee at a later acceptance date.

Seller workspace now links to an owner-only shared gig editor for active, paused and archived listings. Editing does not consume another slot or modify existing order prices/deadlines/revision allowances. A legacy external cover must be replaced by an approved upload or removed when editing; current branding validation still applies. Existing extras/FAQs are retained by the editor.
