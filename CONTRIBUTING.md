# Contributing to WordX

## Development workflow

1. Create a focused branch from `main`.
2. Install with `npm ci`.
3. Keep gameplay rules and numeric values in the domain and configuration layers, not React components.
4. Add both Turkish and English dictionary entries for user-facing copy.
5. Add or update deterministic tests with every behavior change.
6. Run the full local checks before opening a pull request.
7. Use Node.js 22 (`.nvmrc`) and reproducible `npm ci`; review lockfile and high-risk dependency changes. Do not auto-merge major upgrades.

```bash
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run prisma:format:check
npm run prisma:validate
npm run progression:rebuild:test
npm run build
npm run release:check
npm run release:check:full
```

`npm run test:integration` starts a disposable real PostgreSQL cluster under `.wordx-postgres`, applies committed migrations, runs the suite, stops PostgreSQL, and removes the cluster. Never point tests at an unknown, staging, or production database. Inspect generated migration SQL before applying it and use `prisma migrate deploy` in CI.

Run `npm audit --audit-level=high`, the secret scan, and generated-artifact check before release. Production changes require the operations runbooks; never use `prisma migrate dev`, `db push`, or dashboard schema hotfixes in production.

Release checks require Node 22.x. The full check performs a clean install and enables isolated PostgreSQL, Chromium, and restore-drill gates. It requires compatible PostgreSQL server/client tools (`initdb`, `pg_ctl`, `pg_dump`, and `pg_restore`) on `PATH` or in `WORDX_POSTGRES_BIN`; it never targets a production-like database.

Progression rebuilds default to dry-run. Use `npm run progression:rebuild -- --user=USER_ID --apply` only after reviewing the count-only report. Production additionally requires `WORDX_PROGRESSION_REBUILD_PRODUCTION=I_UNDERSTAND`. Rebuilds add missing trusted entries and achievements idempotently; they never delete reported orphan ledger rows.

## Content standards

Submit only original, unambiguous clues and appropriate single-word answers. Do not copy commercial question banks. Turkish text must preserve dotted and dotless I correctly. See [docs/content-guidelines.md](docs/content-guidelines.md).

## Commit and pull request scope

Use concise imperative commit messages and keep unrelated changes separate. Pull requests should explain the user-visible result, rule/config changes, and validation performed.
