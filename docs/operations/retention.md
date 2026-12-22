# Retention policy

This is an initial product/operations policy, not a claim of legal compliance.

| Data | Initial policy |
| --- | --- |
| Completed game results, progression ledger, achievements | Retain until account deletion; no time-based deletion decision in Phase 4C. |
| Authentication sessions and verification records | Expired records eligible after a 7-day operational grace period. |
| Better Auth rate-limit rows | Entries whose `lastRequest` epoch-millisecond timestamp is strictly older than 24 hours. This exceeds every configured WordX limit window and preserves the cutoff boundary and active buckets. |
| WordX quota buckets | Entries whose fixed window (`QuotaBucket.windowEndsAt`, epoch milliseconds) has already closed. A closed window carries no state the next request needs. |
| Email delivery events | Minimal signed-provider metadata for 30 days. No body, token, or recipient address. |
| Structured application logs | Target 30 days once a provider exists; always redacted. |
| Local guest data | Browser-controlled until the player clears it. |
| Account exports | Stream directly; do not persist server-side. |
| Deleted accounts | Cascade user-owned/auth records; retain only records required by a separately approved policy. |

WordX treats `RateLimit.lastRequest` as an epoch-millisecond timestamp. The maintenance sweep rechecks the cutoff when it deletes each batch so a refreshed bucket remains active.

Better Auth updates `RateLimit.lastRequest` on every request (a sliding marker), while WordX API quotas use fixed windows. WordX quotas therefore live in the separate `QuotaBucket` table so auth pruning can never erase a longer WordX window such as the hourly export budget. Each decision is one atomic `INSERT ... ON CONFLICT DO UPDATE`, so concurrent requests admit exactly the configured limit; a storage error denies the request and logs only the error category.

## Maintenance and reconciliation

Both jobs accept bodyless POST requests with a bearer credential in the authorization header. Keep credentials out of URLs and logs. Preview has no cron access. Local runs are read-only. Each job defaults to a dry run. Review the counts and obtain operational approval before requesting writes with `dryRun=false`. A dry run does not reserve records for a subsequent request.

| Endpoint | Default batch | Maximum | Continuation |
| --- | ---: | ---: | --- |
| `/api/cron/maintenance` | 100 per table | 500 per table | After applying a batch, repeat while `hasMore` is true. |
| `/api/cron/reconcile` | 10 users | 50 users | Pass the returned `nextCursor` as the URL-encoded `cursor` parameter for the next page. |

Use a positive decimal integer for `batchSize`. Supply each option once. Maintenance reports eligible counts at selection time. A concurrent refresh can reduce the number deleted. Each table contributes at most one extra row to check for more work.

Reconciliation returns aggregate counts and an opaque continuation cursor. Restart from the first page after a credential rotation or when upgrading from raw ID cursors. A page plans up to 50 missing ledger entries across all users. If `deferredRepairs` is positive after applying a page, repeat that **same input page** before advancing. The per-user history comparison still scales with the size of each account. Reconciliation retains orphan ledger entries for review. After an interrupted run, check the same page in dry-run mode before resuming.

Review retention quarterly with the privacy owner, including backups, deletion propagation and legal holds.
