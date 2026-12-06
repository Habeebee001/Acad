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
