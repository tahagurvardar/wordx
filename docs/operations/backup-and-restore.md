# Backup and restore

This runbook prepares a future PostgreSQL deployment; it does not prove that a backup currently exists.

## Responsibility matrix

| Responsibility | Placeholder owner |
| --- | --- |
| Enable and test provider point-in-time recovery (PITR) | Database owner: TBD |
| Review backup retention and encryption | Security/privacy owner: TBD |
| Take pre-migration logical backup | Release operator: TBD |
| Run quarterly isolated restore drill | Operations owner: TBD |
| Approve application cutover | Incident lead: TBD |

RPO: **TBD after provider selection and product review.** RTO: **TBD after a measured staging drill.** Provider-managed PITR should be enabled for staging and production where available. Confirm its window, region, encryption, access controls, and restoration procedure in the provider console; never infer coverage from this document.

## Pre-migration backup

1. Confirm the database, environment classification, migration set, owner, and rollback decision point.
2. Confirm provider PITR is healthy and note a recovery timestamp without copying credentials.
3. For an additional logical backup, use a short-lived credential and encrypted operator-controlled storage: `pg_dump --format=custom --no-owner --dbname="$DATABASE_URL" --file=wordx-pre-migration.dump`.
4. Restrict the dump, record its checksum and expiry, and never commit or attach it to an issue.
5. Run `npx prisma migrate deploy` only after the backup prerequisite is explicitly acknowledged.

## Restore and cutover

Restore into a separate database or provider branch first: `pg_restore --no-owner --exit-on-error --dbname="$ISOLATED_RESTORE_URL" wordx-pre-migration.dump`. Apply no writes to production during validation. Check migration status, table/row counts, foreign keys, auth uniqueness, progression relationships, a synthetic sign-in in staging, and `/api/health/ready`. Compare critical aggregates without exposing user rows.

For cutover, pause writes if required, take a final recovery point, replace application connection variables atomically, recycle connection pools, verify health and smoke checks, then resume writes. If validation fails, route back to the original untouched database. Prefer a forward fix after an already-public schema migration; restore only with incident-lead approval and a documented data-loss window.

`npm run restore:drill` creates uniquely prefixed source/target databases, applies migrations, inserts synthetic auth/progression data, dumps, restores, validates, and deletes only those databases. It requires `pg_dump`, `pg_restore`, and `WORDX_RESTORE_DRILL_DATABASE_URL`; non-local hosts require explicit acknowledgement. Missing tools are a failed/not-executed drill, never a pass.
