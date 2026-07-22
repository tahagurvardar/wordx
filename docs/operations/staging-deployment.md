# Future staging deployment

No external resource has been created or verified in Phase 4C.

## Implemented in code

Resend/capture adapters, Better Auth verification/reset callbacks, signed webhook ingestion, liveness/readiness, migration and release checks, bounded cron endpoints, redaction, security headers, and operational runbooks are implemented.

## Manual setup required

1. Create an isolated Vercel staging project and an isolated Neon PostgreSQL project/branch. Do not share production data.
2. Configure pooled `DATABASE_URL` for runtime and a direct URL only where Prisma/provider guidance requires it.
3. Set `WORDX_ENVIRONMENT=staging`, HTTPS `BETTER_AUTH_URL` and `WORDX_PUBLIC_URL`, strong auth/session/cron secrets, and all Resend variables from `.env.example`.
4. Verify a staging-only sender/domain in Resend. Do not use real recipients for automated tests.
5. Ensure Vercel is the only trusted ingress before relying on Better Auth's platform-derived client address. Do not forward arbitrary public `x-forwarded-for` values through another proxy; WordX custom limits use authenticated, hashed user subjects instead.
6. Register `/api/webhooks/resend`, select only supported delivery events, and copy its signing secret to the staging secret scope.
7. Confirm provider backups/PITR, take the pre-migration recovery point, then run `npx prisma migrate deploy`.
8. Verify `/api/health/live`, `/api/health/ready`, security headers, Turkish/English guest modes, authenticated persistence, capture-controlled verification/reset, session revocation, and webhook idempotency.
9. Run the smoke checklist with an explicitly configured synthetic staging account only when permanent test data is acceptable.
10. Roll back application code only if schema-compatible; otherwise forward-fix or restore according to the incident decision.
11. When staging is no longer required, disable cron/webhooks, revoke secrets, retain or delete data per policy, and remove the project through an approved manual change.

Not yet verified: a real sender domain, live Resend delivery, Vercel/Neon settings, provider backups, restore timing, production monitoring, and platform proxy-header behavior.
