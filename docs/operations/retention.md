# Retention policy

This is an initial product/operations policy, not a claim of legal compliance.

| Data | Initial policy |
| --- | --- |
| Completed game results, progression ledger, achievements | Retain until account deletion; no time-based deletion decision in Phase 4C. |
| Authentication sessions and verification records | Expired records eligible after a 7-day operational grace period. |
| Email delivery events | Minimal signed-provider metadata for 30 days. No body, token, or recipient address. |
| Structured application logs | Target 30 days once a provider exists; always redacted. |
| Local guest data | Browser-controlled until the player clears it. |
| Account exports | Stream directly; do not persist server-side. |
| Deleted accounts | Cascade user-owned/auth records; retain only records required by a separately approved policy. |

The maintenance endpoint defaults to dry-run, deletes in bounded batches only, and reports counts. Review quarterly: applicable jurisdictions, lawful basis, user promises, provider retention, backups/PITR copies, legal holds, deletion propagation, minor/user considerations, security access, log necessity, and assigned privacy/legal owner.
