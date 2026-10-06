# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original, guest-first Turkish and English word puzzle. Concise clues, deterministic help, bounded scoring, and accessible keyboard workflows support three complete modes:

- **Classic:** ten rounds with Reveal, Freeze, and an optional Risk Answer.
- **Quick Rush:** one shared countdown with rapid answers, skips, and time penalties.
- **Daily Challenge:** five server-selected rounds with one official attempt per locale/date and a separate Practice mode.

Every game remains playable without an account. Optional password accounts add private server-persisted history, XP, levels, achievements, preferences, session controls, personal-data export, and permanent password-confirmed deletion. There are no public profiles or leaderboards.

## Screenshots

Real guest interfaces captured from the local production build at 1440×900.
Classic and Quick Rush use the fixed `portfolio-v1` seed and a paused screenshot
clock; Daily Challenge uses its actual server UTC date and content selection.
No account, email, private history or synthetic user is shown.

| Landing | Classic gameplay |
|---|---|
| ![WordX landing](docs/assets/screenshots/landing-en.png) | ![Seeded Classic gameplay](docs/assets/screenshots/classic-en.png) |
| Quick Rush | Daily Challenge |
| ![Seeded Quick Rush gameplay](docs/assets/screenshots/quick-rush-en.png) | ![Daily Challenge guest gameplay](docs/assets/screenshots/daily-challenge-en.png) |

[Capture provenance and reproduction](docs/assets/screenshots/README.md).
Account features remain disabled on the public staging demo.

## Release status

The source repository is published as WordX v1.0.0. A public guest-first staging demo is available at [wordx-staging.vercel.app](https://wordx-staging.vercel.app). Classic, Quick Rush, Daily Challenge, and Daily Practice are playable there without an account. Account features are temporarily disabled on the public staging demo.

Full Resend-backed accounts, a verified email domain, and production infrastructure are not yet configured. PostgreSQL migrations, health checks, redacted diagnostics, rate limiting, bounded reconciliation/retention jobs, security headers, release checks, and operational runbooks are implemented.

## Technology and architecture

- Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS
- Better Auth with Prisma and PostgreSQL
- Zod validation, HMAC-signed HttpOnly Daily cookies, server-side answer checking
- Vitest, Testing Library, Playwright Chromium, and axe-core

Framework-independent game state machines own timing, scoring, recovery, and validation. Server application services revalidate completed game state before persistence and derive progression from trusted stored results. Protected routes derive ownership from a server-validated session; client input cannot select another user or award XP. See [architecture](docs/architecture.md) and the [security review](docs/security-review.md).

## Local setup

Requirements:

- Node.js 22.x and npm
- PostgreSQL for account-backed development

```bash
npm ci
copy .env.example .env
npm run dev
```

Set `DATABASE_URL` to a disposable local PostgreSQL database and apply migrations:

```bash
npx prisma migrate deploy
```

Guest landing pages and gameplay remain available when account storage is unavailable. Local email defaults to capture and performs no Resend request. Synthetic browser tests can inspect captured messages only when both the test environment and browser-test flag are active.

Integration and browser tests automatically create isolated PostgreSQL clusters under the ignored `.wordx-postgres` directory. The restore drill additionally requires PostgreSQL `initdb`, `pg_ctl`, `pg_dump`, and `pg_restore` from one compatible installation, discoverable through `PATH` or `WORDX_POSTGRES_BIN`.

## Commands

```bash
npm run dev
npm run content:validate
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:migration-upgrade
npm run build
npm run test:browser
npm run restore:drill
npm run release:check
npm run release:check:full
```

`release:check` requires Node 22 and always runs repository-safe checks; isolated PostgreSQL, browser, and restore checks are clearly optional unless explicitly enabled. `release:check:full` enables all of them, starts from `npm ci`, uses only local synthetic data, and performs no push or deployment.

## Test summary

The current suite contains:

- 165 unit/component tests across 36 Vitest files
- 17 PostgreSQL integration tests across 3 files
- 38 Chromium browser tests across 7 files
- 220 tests across 46 files in total

Coverage includes Turkish/English gameplay, recovery, accessibility and narrow layouts, auth and privacy controls, trusted progression, concurrency/idempotency, retention boundaries, migration upgrades, health/security headers, email capture, signed webhooks, and restore safety.

## Privacy, security, and operations

Passwords, sessions, verification/reset tokens, and rate limiting are owned by Better Auth. Daily state is HMAC-signed and does not include answers. Resend callbacks verify the exact signed raw body and retain only bounded delivery metadata. Operational logs recursively redact sensitive fields; metrics remain behind an unconfigured adapter. Account exports are streamed and account deletion cascades owned data.

Runbooks cover [retention](docs/operations/retention.md), [backup and restore](docs/operations/backup-and-restore.md), [database migrations](docs/operations/database-migrations.md), [incidents](docs/operations/incidents.md), [secret rotation](docs/operations/secret-rotation.md), and [future staging](docs/operations/staging-deployment.md).

## Deployment requirements and limitations

The following remain external/manual:

- isolated production application/database resources
- production secrets and trusted proxy/ingress configuration
- a verified Resend sender/domain and signed webhook endpoint
- provider backup/PITR confirmation and measured staging recovery objectives
- production monitoring, alerting, and log retention
- privacy/legal review and assigned operational owners
- production migration, account, email, webhook, smoke, and rollback validation

WordX does not currently include multiplayer, public profiles, global leaderboards, an admin/editorial interface, analytics, payments, or a production deployment.

## Roadmap

Staging and production validation come before editorial tooling or multiplayer work. See the [roadmap](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
