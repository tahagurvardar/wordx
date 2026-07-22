# Testing Strategy

## Phase 4C additions

Unit/component coverage includes email rendering/escaping and capture delivery, environment validation, redaction/correlation, localized recovery UI, and bounded retention logic. PostgreSQL integration covers the complete migration chain and email-event uniqueness. Browser tests use synthetic capture configuration and never call Resend. Restore drills require real `pg_dump`/`pg_restore`; missing tools are reported as not executed.

## Test layers

- **Pure unit tests:** normalization, validation, mode-specific scoring, Classic and Quick Rush phase transitions, deadline expiry, Freeze bounds, Risk outcomes, Quick Rush penalties and exhaustion, seeded selection, duplicate prevention, recovery validation, and final statistics.
- **Content contract tests:** Zod validation, locale balance, difficulty coverage, and normalized-answer uniqueness.
- **Component tests:** localized landing pages plus both complete mode UIs, including Turkish input, guesses, strategic mechanics, Skip, timer thresholds, focus movement, fixture exhaustion, replay/new seeds, and recovery fallbacks.
- **Browser tests:** deterministic Turkish and English completions for both modes; Enter submission; Classic mechanics; Quick Rush penalties, Skip, controlled-clock expiry, replay and recovery; 320px reflow; reduced motion; and axe-core serious/critical checks in Chromium.
- **PostgreSQL integration:** sequential Phase 4A→4B migrations from empty PostgreSQL, Better Auth password storage, export isolation, ownership, uniqueness, concurrent XP writes, cascades, reconciliation, rebuild idempotency, aggregates, and history ordering.
- **Build checks:** ESLint, strict TypeScript, Prisma format/validation, and `next build` catch framework integration errors.

Tests use synthetic accounts, fixed inputs, and explicit dates. `npm run test:integration` launches a disposable real PostgreSQL instance, applies migrations, and deletes only its verified workspace cluster. CI also executes the count-only progression rebuild dry-run smoke test. Browser tests cover export headers/content, password-confirmed deletion, session revocation, trusted progression, 320px privacy/security/progress reflow, reduced motion, and serious accessibility findings without production services or arbitrary sleeps.

## Required gates

Every pull request targeting `main` must pass dependency installation, audit, schema validation, lint, type-check, unit/component tests, production build, browser tests, and `git diff --check` on Node 22. Rules must not be weakened, tests skipped, or checks disabled to obtain a passing run.
# Phase 3 coverage

Unit tests cover pack quality, UTC selection determinism and cycle exhaustion, progress deduplication/streaks, HMAC tamper rejection, server answer checking, timeout resolution, reveal limits, and active-response answer leakage. Component tests cover the updated localized mode surfaces. Playwright covers both Daily locales, a five-round official completion, wrong-guess continuation, Reveal, signed refresh recovery, response leakage, narrow layouts, and accessibility.

CI runs content validation, Prisma validation, lint, strict type checking, Vitest, production build, and Chromium Playwright tests.
