# Testing Strategy

## Test layers

- **Pure unit tests:** normalization, validation, scoring, Classic phase transitions, deadline expiry, Freeze bounds, Risk outcomes, combo behavior, seeded selection, duplicate prevention, deterministic reveal, recovery validation, and final statistics.
- **Content contract tests:** Zod validation, locale balance, difficulty coverage, and normalized-answer uniqueness.
- **Component tests:** localized landing pages plus the complete Classic UI, including Turkish input, guesses, strategic mechanics, round resolution, focus movement, completion, and recovery fallbacks.
- **Browser tests:** deterministic Turkish and English completions, Enter submission, Reveal, Freeze, Risk confirmation, 320px reflow, and axe-core serious/critical checks in Chromium.
- **Build checks:** ESLint, strict TypeScript, Prisma validation, and `next build` catch framework integration errors.

Tests use fixed inputs and frozen fixture dates. They do not use network access or a database. Pure tests pass explicit timestamps. Browser tests use a deterministic query seed and a development-only timer override; production always uses centralized configuration. No browser test waits for a real deadline.

## Required gates

Every pull request targeting `main` must pass dependency installation, audit, schema validation, lint, type-check, unit/component tests, production build, browser tests, and `git diff --check` on Node 22. Rules must not be weakened, tests skipped, or checks disabled to obtain a passing run.
