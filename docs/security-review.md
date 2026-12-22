# Local security review

Date: 2026-07-23
Scope: WordX 1.0.0

This is a focused local engineering review, not a penetration test, legal opinion, compliance assessment, or formal security certification.

## Reviewed surfaces

- Better Auth sign-up/sign-in, email verification, password reset, password-change session revocation, and cookies
- account export, deletion, preferences, session listing/revocation, server-derived ownership, and rate limiting
- Classic, Quick Rush, guest import, Daily signing/answer authority, persistence idempotency, and progression derivation
- Resend adapter and signed webhook ingestion
- maintenance/reconciliation cron authentication and bounds
- environment validation, callback/return-path validation, health responses, correlation IDs, logs, metrics, CSP, and cache/security headers
- Prisma uniqueness, foreign keys, concurrency-sensitive transactions, migrations, backup/restore safety, and repository secret/artifact checks

Searches covered committed credential patterns, unrestricted redirects, public user/score/XP selection, answer leakage, plaintext token logging, raw error responses, missing authorization, non-constant secret comparison, unbounded operations, and security-relevant TODO/FIXME/HACK markers.

## Resolved findings

1. Production-like secrets were required but not length-enforced. Better Auth, Daily HMAC, and cron secrets now require at least 32 characters in staging/production.
2. `WORDX_ALLOW_INSECURE_TEST_COOKIES` could weaken a production-like configuration. Environment parsing now rejects it outside local/test, and staging auth/Daily cookies are explicitly secure.
3. CSP omitted a default and script boundary. It now restricts default, script, frame, worker, media, manifest, connection, image, font, style, form, object, and base sources.
4. Resend webhook bodies were unbounded. Declared and actual bodies above 256 KiB are rejected before signature processing.
5. Several persistence paths used ad-hoc `console.error`. They now use categorized structured logging with recursive redaction.
6. Stale custom `RateLimit` rows had no deterministic lifecycle. A documented, indexed, dry-run-capable 24-hour bounded cleanup now preserves every configured active window and the exact cutoff boundary.
7. Release/database scripts assumed npm was installed beside Node, preventing safe portable Node 22 validation. Child npm/npx resolution now follows the invoking npm executable.
8. WordX quotas shared Better Auth's `RateLimit` table and used a serializable read-then-write transaction. Under contention, serialization failures denied requests that were within quota, and pruning tuned for short auth windows could reset the hourly export budget. Quotas now use the separate `QuotaBucket` table with one atomic upsert per decision (PostgreSQL concurrency tests admit exactly the remaining quota). The Daily route charges the caller's quota before reading or parsing the body.

## Confirmed controls

- Protected handlers derive the user from a validated server session and scope reads/writes to that user.
- Client game snapshots and scores are revalidated; progression XP and achievements derive from trusted persisted results.
- Daily cookies use HMAC verification with constant-time signature comparison and contain IDs/state rather than authored answers.
- Cron secrets use equal-length `timingSafeEqual`; Resend uses provider signature verification over the raw body.
- Verification/reset links are bounded and same-origin; account return paths are locale-relative and reject external/scheme-relative paths.
- Export limits result collections, deletion reauthenticates and uses a transaction, and sensitive account operations fail closed when shared rate limiting is unavailable.
- Webhook provider-event, result idempotency, Daily attempt, progression-source, and achievement constraints are database-enforced.
- Public errors and health responses omit raw provider/database exceptions and credentials.

## Accepted local-development limitations

- Local/test environments use explicit synthetic fallback secrets and insecure localhost cookies.
- The capture endpoint exposes synthetic action URLs only when both test classification and the browser-test flag are active.
- The CSP keeps `style-src 'unsafe-inline'` because React and Next emit style attributes that a nonce cannot cover. Scripts no longer use `'unsafe-inline'` (see the closure update below). Third-party origins remain disallowed.
- Restore drills use synthetic credentials and data in a dedicated ignored local directory that is removed after the run.

## Closure update (2026-12-22)

- **CSP:** `src/proxy.ts` now issues a per-request nonce and `script-src 'self' 'nonce-…' 'strict-dynamic'` (built in `src/server/csp.ts`), so an injected inline script or handler cannot run. `base-uri` is `'none'`, production and staging add `upgrade-insecure-requests`, and the static header set gained `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin`. The cost is that every page renders dynamically (the root layout reads the nonce). The CSP is no longer set in `next.config.ts`, so there is a single policy. Verified by unit tests and the Chromium E2E assertion that the served nonce matches the header.
- **Guest Daily rate limit:** the single instance-wide 600/minute bucket let cookie-less flooding lock out every guest. Requests with a valid server-signed Daily cookie now spend their own 90/minute per-session budget (key is an HMAC of the cookie), cookie-less requests share a 120/minute start budget, and a 3,000/minute backstop, charged only for requests inside their own session budget, bounds the total. In-memory buckets sweep expired windows past 2,048 keys. Signed-in routes are unchanged (shared `QuotaBucket`, fail closed).
- **Content:** unapproved packs cannot be served in `preview`, `staging` or `production`; the preview variables make the server refuse to start there.

### Limitations that remain after this pass

- Guest quotas are per server instance and are not shared across serverless instances; a distributed attacker can multiply them by the instance count. A client that collects about 34 signed sessions from the start budget and replays them can still exhaust the 3,000/minute backstop for that instance. A shared guest store would need a database or paid service, which this release does not add.
- No client address is trusted for guests (no verified ingress yet), so one abusive network cannot be isolated from others.
- `style-src 'unsafe-inline'` remains. CSP violation reporting is not collected because there is no approved reporting sink.
- Nonce CSP and dynamic rendering were verified on a local production build only, not behind a real CDN.

## Deployment prerequisites and remaining risks

- Validate secure cookies, CSP, proxy-derived client addresses, callback origins, and cache headers behind the actual trusted staging ingress.
- Configure and verify a scoped Resend sender/domain, signing secret, bounce/complaint handling, and real delivery without using production recipients for automation.
- Enable and test managed backups/PITR, set approved RPO/RTO, repeat the restore drill in isolated staging, and assign incident/operations owners.
- Connect the metrics interface and redacted logs to approved monitoring with alerts, access controls, and retention.
- Complete dependency review, privacy/legal retention review, threat modeling for the selected infrastructure, staging smoke/regression testing, and an independent security assessment before material production use.
