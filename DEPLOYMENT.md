# Hosted setup and launch checklist

## 1. Turso
1. Create a Turso database in your own account and obtain its database URL and auth token.
2. Put `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` in the hosting provider’s **secret environment settings**. Do not paste secrets into chat or commit them.
3. Set `ACAD_DEMO=false`, `APP_URL` to the public HTTPS origin, and a random `JWT_SECRET` of at least 32 characters. Generate a separate random `CRON_SECRET`.
4. Run `npm run db:migrate` with those environment settings. No hosted database was created or contacted during this implementation.
5. Bootstrap an admin with `ADMIN_EMAIL` and `ADMIN_INITIAL_PASSWORD` using `npm run admin:create`; remove the initial password variable immediately afterwards. Do not use the demo seed remotely.
6. To migrate legacy JSON into an **empty** database, back it up, set `ACAD_IMPORT_FILE` and run `npm run db:import-json`. Review historical pending balances manually: earlier demo data had incomplete clearance accounting.
7. Configure Turso backups/restore retention for your plan and test recovery before launch. This repository does not provision managed backups.

CLI scripts load `.env.local` using the framework environment loader. Use secret environment variables in hosted jobs/CI. SQL migrations are also checked on cold start; the application therefore currently needs schema permissions. A restricted runtime role and separate migration deployment are recommended as the data layer evolves.

## 2. Hosting
Deploy the Next.js app on a Node.js 22-capable platform. Build with `npm run build`; run `npm start` for a Node server, or use the host’s Next.js adapter. Ensure the `migrations/` folder is included in deployed artifacts. Use hosted Turso, not a local SQLite file, on serverless hosts.

Set `TRUST_PROXY=true` only if the hosting proxy overwrites `X-Forwarded-For`. Check cross-origin rejection using the actual deployed host. SSE support depends on host streaming/time limits; the client reconnects and inbox polling remains available.

## 3. Email
Set `RESEND_API_KEY` and a verified-domain `EMAIL_FROM`. Configure SPF/DKIM and test delivery, spam handling and reset-link expiry in staging. Use a stable HTTPS `APP_URL` for links. Outbox messages contain confidential reset/verification links: restrict database/operator access.

Schedule an authorized GET to `/api/jobs/email` every minute with `Authorization: Bearer <CRON_SECRET>`. Do not put this secret in a query string. Failed messages retry up to five times; monitor pending/exhausted items.

## 4. Scheduled settlement
Schedule an authorized GET or POST to `/api/jobs/settle` at least every five minutes. Use the same authorization header convention. The code is retry-safe; hosted scheduling is not provisioned automatically. Alert when jobs fail or stop running.

## 5. Private storage and malware scanning
Configure `S3_BUCKET`, `S3_REGION`, optional `S3_ENDPOINT`, `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` with restricted bucket-only permissions. Keep the bucket private, disable public listing/access, and configure storage lifecycle retention/deletion.

Bucket CORS must allow your exact app origin, PUT, and the signed `Content-Type` and `If-None-Match` headers. Use a provider that honors conditional writes. Do not remove the write-once control to work around incompatible storage.

Run `npm run files:scan` regularly on a trusted worker with ClamAV installed and updated definitions (`freshclam`). The worker downloads the exact uploaded version, scans it, and records CLEAN/REJECTED. A scan error leaves files quarantined. No scan service was installed in the sandbox.

Alternatively implement a trusted scanner integration that submits `{ id, etag, clean }` to `/api/uploads/scan` with `Authorization: Bearer <UPLOAD_SCANNER_SECRET>`. The callback trusts that scanner: never expose the secret to browsers. Validate clean, infected, oversized, malformed and changed-object cases with actual storage before launch.

## 6. Payments and seller transfers
The implementation supplies a **Stripe adapter in USD**, not a provisioned merchant account. Confirm that both your platform country and sellers’ countries are supported for your chosen Connect model. This is particularly important for a Nigeria-focused launch; do not assume eligibility. If unavailable, replace the adapter with a locally supported marketplace provider after confirming fund-holding/payout terms.

Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`. Configure the webhook endpoint `/api/webhooks/stripe` for:
- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `account.updated`
- `charge.dispute.created`
- `charge.refunded`

Start in provider test mode. Test checkout cancellation, delayed payment, signature failures, duplicate/out-of-order callbacks, amount mismatches, account onboarding, withdrawal rejection, transfer retries and failed bank payouts. Admin transfer approval means funds reached the connected account, not its bank. Independently reconcile provider balances, wallet liabilities, pending earnings, fees and payouts. Chargebacks/refunds currently require manual reconciliation, exposed through audit incidents.

Do not enable live payments until financial/legal review confirms marketplace payment collection, escrow terminology, refunds, KYC, taxes, fund safeguarding and payout obligations. No money was moved or payment account connected here.

## 7. Monitoring and legal operations
- Health check: `/api/health` returns only dependency availability, without credentials.
- Collect server JSON request-failure logs and request IDs in your host’s observability system.
- Alert on webhook failures, reconciliation incidents, exhausted email retries, pending scans and overdue settlement jobs.
- Review privacy notice, operator identity/contact, retention policy, dispute service levels and commercial policies with counsel.
- Define allowed tutoring/research support and prohibit impersonation, exam cheating and purchased submissions presented as a student’s own work.
- Perform hosted-region load testing and an independent security review. The current repository hydrates collections per transaction; optimize indexed queries before substantial traffic.
- Verify backup restores, account recovery, support escalation and moderation staffing.

## Tested locally versus still external
Local build, type checks, dependency audit and isolated API integration tests run without remote credentials. Hosted Turso connectivity, actual object uploads/scans, email delivery, external payment calls, bank payouts, managed backups and deployment monitoring remain **unverified until configured and tested in staging**.

## Optional encrypted snapshots
`npm run db:backup` exports an AES-256-GCM encrypted application snapshot into ignored `data/backups/`. Set a random 32-byte hex `BACKUP_ENCRYPTION_KEY` and keep the key in a different restricted system from the backup. Move encrypted snapshots to durable restricted backup storage; local files alone are not disaster recovery.

For a recovery drill, create a new empty database, point the environment at it, set `ACAD_BACKUP_FILE` and the encryption key, then run `npm run db:restore`. Restore refuses nonempty destinations and invalidates sessions. Reconcile payment-provider events since the snapshot before going live. This complements, rather than provisions or replaces, Turso-managed backup/point-in-time recovery.

Withdrawal approvals commit a durable PROCESSING reservation before contacting the provider. An uncertain response never triggers a refund. Admins may retry the same transfer key for up to 23 hours; older uncertain requests require manual reconciliation to avoid outliving provider idempotency retention. Do not resolve uncertainty by creating a second withdrawal.

## Cloudflare R2 activation
1. Keep the bucket private: disable r2.dev and public custom domains. In R2 bucket Settings → CORS policy, paste `config/r2-cors.json`. It allows only the production Acad origin. Add another exact origin only if deliberately testing there; do not use `*`. CORS is not access control; signed URLs and app authorization remain required.
2. Set the five S3 variables in Vercel Production, using the account S3 endpoint without a bucket path and region `auto`. Redeploy to load new variables. Never expose storage credentials via NEXT_PUBLIC variables.
3. Sign in as an administrator, open `/admin`, and choose **Check storage connection**. This read-only HEAD check verifies reachability/bucket access, not write access, CORS, bucket privacy or scanning. Access-denied may also mean the token lacks permission for HEAD; test with a bucket-scoped Object Read & Write token.
4. Set up a trusted scanner machine: Node 22, this repository, ClamAV (`clamscan`) and regularly refreshed signatures (`freshclam`). Supply Turso URL/token and the S3 variables through that machine's secret environment. Run `npm ci`, then `npm run files:scan` every minute with a non-overlapping scheduler. Restrict machine access, run unprivileged, and monitor failures and oldest PENDING_SCAN age. It processes up to ten pending files per run. ClamAV is not installed/run in Vercel functions. Free scanner software does not imply free always-on hosting.
5. The direct database worker does **not** need UPLOAD_SCANNER_SECRET. Only a separately implemented callback scanner uses that secret; setting it alone does not create a scanner. Never mark files CLEAN manually just to enable sharing.
6. Signed-in browser acceptance test: upload a harmless small `.txt` file via an order or inbox. Confirm PUT succeeds, file becomes PENDING_SCAN, and it cannot be selected/downloaded. Run the worker and confirm CLEAN, then share with the intended participant. Verify an unrelated account cannot download it. Confirm an unsigned object URL is denied, a reused PUT cannot overwrite, and downloads expire. In staging only, test the standard EICAR antivirus test file and verify REJECTED; never use real malware. Test mismatched MIME, wrong size, changed ETag and missing ClamAV as well.
7. Set R2 usage alerts and review retention. The 10 MB app check is not a hard bucket/spend cap: signed PUTs may upload oversized objects before completion rejects them. Monitor and remove abandoned/rejected objects under an approved retention policy. Do not apply a blanket short expiry to `private/`, which also contains legitimate deliveries.

R2 data-plane access and browser CORS require external connectivity and real credentials. Local mocked tests are not proof of successful production uploads or malware detection.


## One-time activation of an existing first administrator
An operator may temporarily set `ADMIN_BOOTSTRAP_EMAIL` to the exact existing account email in Vercel Production and redeploy. The account owner signs in and opens `/admin`, then confirms their existing password in Acad. `/api/admin/bootstrap` requires that account's valid session, the configured email and password reauthentication; it refuses if any administrator already exists or the persistent bootstrap-consumed audit marker exists. Failed password attempts are capped at five per 15 minutes per account. Activation increments tokenVersion to invalidate old sessions; sign out and back in. Remove the variable and redeploy immediately after activation. No password is sent through chat, stored in logs, or reset by this flow. This is not an ongoing role-editing API or a recovery mechanism for losing the only admin account.


The first-admin bootstrap now also establishes the main Super Admin permission. If the authorized account was activated as an ordinary administrator before this change, sign in and use **Super Admin control centre → Activate Super Admin access**, confirming the account password. Only the email in the temporary ADMIN_BOOTSTRAP_EMAIL setting may claim this, and only once. Remove that setting after activation. Fee and delegated-access changes require Super Admin permission, password confirmation and an audit reason. Never test fee changes against real paid orders without operator approval; local tests use isolated databases only.
