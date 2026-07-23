# Database migrations

1. Create development migrations only against a disposable development database with `npx prisma migrate dev --name descriptive_name`.
2. Run `npx prisma format`, `npx prisma validate`, and inspect every generated SQL statement, index, constraint, lock risk, and data transformation. Never use `db push`, `--accept-data-loss`, or an unknown database.
3. Validate the complete chain on a fresh isolated PostgreSQL database and the upgrade from the last released schema.
4. Obtain the backup/PITR prerequisite in [backup-and-restore.md](backup-and-restore.md).
5. Apply to isolated staging with `npx prisma migrate deploy`; run readiness, auth, gameplay-persistence, webhook uniqueness, and smoke checks.
6. Review `npm run migration:preflight`. It prints only environment classification, redacted host/database, and migration status. External status queries require an explicit read-only acknowledgement.
7. Apply production changes only with `npx prisma migrate deploy`. Never use `migrate dev` in production.
8. Verify migration status, `/api/health/ready`, error rate, auth, persistence, and cleanup queries.

Do not rewrite released migration history or hotfix schema through a provider dashboard. If a migration fails, stop application rollout, preserve the exact error privately, check Prisma's failed-migration guidance for the installed version, and decide between a safe forward fix and restoration. Record emergency SQL, reviewer, timestamp, affected environment, and follow-up migration. Rollback application code only when it remains compatible with the migrated schema.
