# Incident response

Every incident record needs an incident lead placeholder, timestamps, scope, decisions, user-impact assessment, communication owner/placeholder, recovery evidence, and post-incident review. Do not invent an on-call team or contact address.

| Scenario | Detection | Immediate containment and user impact | Recovery and validation |
| --- | --- | --- | --- |
| Authentication outage | Auth failures/readiness and safe logs | Preserve guest play; pause risky account changes. Users cannot sign in/manage accounts. | Restore DB/auth configuration; verify sign-up, sign-in, sessions, reset, and generic errors. |
| Database unavailable | Readiness fails/database category rises | Keep guest gameplay available; stop migrations/jobs. Account persistence is unavailable. | Restore connectivity/pool, confirm migration status, readiness, transactions, and no partial writes. |
| Migration failure | `migrate deploy` fails/readiness schema check fails | Stop rollout and writes that require the new schema. | Follow migration runbook; forward-fix or isolated restore; validate schema and smoke checks. |
| Email provider outage | Provider failures/delivery events delayed | Keep auth/guest play; communicate verification/reset delay without claiming delivery. | Restore adapter/key/domain, send user-triggered retries only, verify no duplicate storm. |
| Verification/reset delay | Delayed/bounce aggregates and user reports | Rate-limit resends; do not mark addresses verified. | Verify provider, sender/DNS and callbacks; test synthetic delivery and token expiry. |
| Session-secret compromise | Secret exposure or forged-session indicators | Rotate `BETTER_AUTH_SECRET`/session material, revoke sessions, restrict account operations. | Require fresh sign-in; validate cookies, auth events, and affected window. |
| Database credential compromise | Provider alert/secret leak | Revoke network/access path, create new least-privilege credential, preserve evidence. | Replace pools, rotate credential, inspect access, validate readiness and integrity. |
| Resend API-key compromise | Provider alert/unexpected sends | Revoke key, disable sending, preserve provider audit metadata. | Issue scoped key, verify staging send, inspect abuse and communication need. |
| Webhook-signature failures | Rejection metric rises | Continue rejecting; never bypass verification. Delivery status may be stale. | Coordinate secret/endpoint, replay only authenticated retained events, verify idempotency. |
| Elevated error rate | Aggregate errors/readiness/latency | Halt release, reduce noncritical jobs, preserve correlation IDs. | Roll back schema-compatible release or fix forward; run complete smoke/regression checks. |
| Accidental account-data deletion | User report/count anomaly | Stop deletion/jobs and writes if propagation risk exists. | Assess PITR in an isolated branch, obtain approval, restore minimally, validate ownership and notify decision. |
| Progression inconsistency | Reconciliation count is nonzero | Run dry-run only; do not delete orphan rows. | Review trusted sources, apply idempotent rebuild, re-run counts and user dashboard checks. |
| Leaked environment variable | Scanner/provider alert | Remove exposure, revoke/rotate affected secret, restrict logs/artifacts. | Validate all dependants and history scope; never rewrite released history without a coordinated security decision. |
| Bad application release | Error/health regression after release | Stop promotion; keep database compatibility in view. | Roll back only if schema-compatible or forward-fix; verify health, auth, guest play, persistence, and headers. |

For every row: assign the communication placeholder based on confirmed impact, validate recovery with evidence rather than absence of alerts, and schedule a blameless post-incident review with corrective owners/dates.
