# Retention policy

This is an initial product/operations policy, not a claim of legal compliance.

| Data | Initial policy |
| --- | --- |
| Completed game results, progression ledger, achievements | Retain until account deletion; no time-based deletion decision in Phase 4C. |
| Authentication sessions and verification records | Expired records eligible after a 7-day operational grace period. |
| Rate-limit rows | Entries whose `lastRequest` epoch-millisecond timestamp is strictly older than 24 hours. This exceeds every configured WordX limit window and preserves the cutoff boundary and active buckets. |
| Email delivery events | Minimal signed-provider metadata for 30 days. No body, token, or recipient address. |
| Structured application logs | Target 30 days once a provider exists; always redacted. |
| Local guest data | Browser-controlled until the player clears it. |
| Account exports | Stream directly; do not persist server-side. |
| Deleted accounts | Cascade user-owned/auth records; retain only records required by a separately approved policy. |

The installed Better Auth 1.6.24 schema defines `RateLimit.lastRequest` as an epoch-millisecond timestamp and opportunistically prunes rows beyond its active window. WordX's maintenance sweep also removes only rows strictly older than the conservative 24-hour cutoff so custom account-operation buckets do not accumulate indefinitely.

The maintenance endpoint defaults to dry-run, deletes in bounded batches only, and reports counts without keys or user/request metadata. Review quarterly: applicable jurisdictions, lawful basis, user promises, provider retention, backups/PITR copies, legal holds, deletion propagation, minor/user considerations, security access, log necessity, and assigned privacy/legal owner.
