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

`npm run restore:drill` creates a dedicated run directory and, when no database URL is supplied, starts a fresh local PostgreSQL cluster using `initdb`/`pg_ctl` discovered through `PATH` or `WORDX_POSTGRES_BIN`. It creates uniquely prefixed source/target databases, applies migrations, inserts synthetic account, authentication, Classic, Daily, progression, and email-event data, dumps and restores without putting the password in command arguments, validates counts, ownership, Daily/progression uniqueness, and cascade/SetNull foreign-key behavior, then removes only that run's databases, dump, log, password file, and cluster. A configured non-local host still requires explicit isolated-database acknowledgement.

## Local drill record

On 2026-07-23, the drill passed locally under Node.js 22.23.1 with PostgreSQL 17.10 client/server tools. All four committed migrations applied. Synthetic critical counts were users 1, accounts 1, sessions 1, verifications 1, Classic results 1, Daily attempts 1, progression entries 2, and email events 1. The final standalone logical backup took 209 ms and the isolated restore took 352 ms. This proves only the local scripted method; it does not establish provider backups, PITR, production RPO/RTO, or production restore timing.
