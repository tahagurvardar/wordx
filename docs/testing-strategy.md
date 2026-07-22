# Testing Strategy

## Test layers

- **Pure unit tests:** normalization, validation, mode-specific scoring, Classic and Quick Rush phase transitions, deadline expiry, Freeze bounds, Risk outcomes, Quick Rush penalties and exhaustion, seeded selection, duplicate prevention, recovery validation, and final statistics.
- **Content contract tests:** Zod validation, locale balance, difficulty coverage, and normalized-answer uniqueness.
- **Component tests:** localized landing pages plus both complete mode UIs, including Turkish input, guesses, strategic mechanics, Skip, timer thresholds, focus movement, fixture exhaustion, replay/new seeds, and recovery fallbacks.
- **Browser tests:** deterministic Turkish and English completions for both modes; Enter submission; Classic mechanics; Quick Rush penalties, Skip, controlled-clock expiry, replay and recovery; 320px reflow; reduced motion; and axe-core serious/critical checks in Chromium.
- **Build checks:** ESLint, strict TypeScript, Prisma validation, and `next build` catch framework integration errors.

Tests use fixed inputs and frozen fixture dates. They do not use network access or a database. Pure tests pass explicit timestamps. Browser tests use deterministic query seeds, development-only timer/transition overrides, and Playwright's controlled clock; production always uses centralized configuration. No browser test waits for a real deadline.

## Required gates

Every pull request targeting `main` must pass dependency installation, audit, schema validation, lint, type-check, unit/component tests, production build, browser tests, and `git diff --check` on Node 22. Rules must not be weakened, tests skipped, or checks disabled to obtain a passing run.
# Phase 3 coverage

Unit tests cover pack quality, UTC selection determinism and cycle exhaustion, progress deduplication/streaks, HMAC tamper rejection, server answer checking, timeout resolution, reveal limits, and active-response answer leakage. Component tests cover the updated localized mode surfaces. Playwright covers both Daily locales, a five-round official completion, wrong-guess continuation, Reveal, signed refresh recovery, response leakage, narrow layouts, and accessibility.

CI runs content validation, Prisma validation, lint, strict type checking, Vitest, production build, and Chromium Playwright tests.
