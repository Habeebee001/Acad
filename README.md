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

## Acad Guide and provider setup
`/guide` provides authenticated guided matching over public service descriptions, seller skills/introductions and portfolio descriptions. It enforces seller visibility/availability, language, same-package delivery and **total buyer budget including fees**. Keyword relevance is transparent and not equivalent to semantic search; unmatched briefs return no results rather than arbitrary sellers. Review evidence is derived from completed seller orders, and new sellers are not treated as low quality simply for having no reviews. Enquiry drafts are display-only and no order/message/wallet mutation is available to the guide.

Optional OpenAI ranking requires `GUIDE_AI_ENABLED=true`, a valid OpenAI `OPENAI_API_KEY` in server-only environment settings and a model configured in `OPENAI_MODEL` (default `gpt-5.4-mini`). Never paste secrets into chat or commit them. Keys for other providers are not interchangeable. Leave AI disabled until billing, provider terms and privacy disclosures are reviewed. The supplied key in conversation was not stored or used.

AI processing requires explicit buyer opt-in. Only the brief, constraints and up to eight bounded public candidates are sent to the fixed OpenAI endpoint; no website fetching or private file/message access is permitted. The provider returns candidate IDs only; unknown/duplicate IDs and malformed results are rejected, while match evidence and prices always come from server data. Seller descriptions are untrusted data, never instructions. `store:false`, a 12-second timeout, 500 output-token limit, ten attempts per user per UTC day and 100 per deployment database per UTC day bound usage. Attempts, including failed requests, consume the daily quota; these are call limits, not a guaranteed monetary cap. Provider failure falls back to explicitly labelled guided matching. The live provider path has mock coverage but requires a valid configured key for end-to-end testing.

This version is a brief-driven shortlist assistant, not a general conversational agent. Follow-up questions and enquiry drafts are shown for buyer review. Provider ranking does not independently verify credentials or portfolio ownership. Conversational history, semantic retrieval, multilingual relevance evaluation and admin content moderation remain follow-up work.

Mobile improvements include a single-pane inbox with a back-to-conversations control, guarded message sending, IME-safe Enter handling, wrapped long message text, labelled composer, larger touch targets and 16px mobile form controls. Automated tests do not replace manual screen-reader and real-device checks.
