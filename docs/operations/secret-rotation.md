# Secret rotation

Never paste secret values into tickets, chat, logs, or this repository. Rotate in the secret manager/provider and replace running instances.

| Secret | Procedure | Likely user impact |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | Schedule a maintenance window, replace the secret in every instance, and invalidate prior material. | Active authentication sessions and verification/reset links may become invalid. |
| `WORDX_SESSION_SECRET` | Replace together across instances and verify Daily cookie issuance. | In-progress signed Daily sessions become invalid; guest modes remain available. |
| `DATABASE_URL` credentials | Create least-privilege replacement credentials, update variables, recycle pools, verify readiness, then revoke old credentials. | Brief account-feature interruption if pools are not replaced cleanly. |
| `RESEND_API_KEY` | Create a scoped replacement, update and verify capture/staging delivery, then revoke the old key. | Verification/reset delivery may pause; authentication tokens remain authoritative. |
| `RESEND_WEBHOOK_SECRET` | Coordinate the new signing secret in Resend and the app, allow only a documented short overlap if technically supported, verify signed delivery, then revoke old endpoint/secret. | Delivery status events may be rejected during mismatch; email verification is unaffected. |
| `CRON_SECRET` | Update scheduler and application atomically, verify a count-only dry run, then revoke the old value. | Cleanup/reconciliation pauses; user traffic continues. |

For suspected exposure: contain access, rotate, inspect privacy-safe logs, validate dependants, document user impact and communication decision, and complete a post-incident review.
