# Testing Strategy

## Test layers

- **Pure unit tests:** normalization, validation, every scoring function, seeded selection, duplicate prevention, and deterministic reveal.
- **Content contract tests:** Zod validation, locale balance, difficulty coverage, and normalized-answer uniqueness.
- **Component tests:** localized landing-page headings, actions, and route destinations in jsdom.
- **Build checks:** ESLint, strict TypeScript, Prisma validation, and `next build` catch framework integration errors.
- **Future browser tests:** keyboard-only Classic completion, timer announcements, responsive layouts, and language switching once gameplay exists.

Tests use fixed inputs and frozen fixture dates. They do not use network access, a database, or wall-clock time. Seeded algorithms must produce the same result from the same ordered candidate set; tests assert repeatability and invariants rather than coupling to an implementation-specific shuffle order where unnecessary.

## Required gates

Every pull request targeting `main` must pass dependency installation, schema validation, lint, type-check, unit/component tests, and production build on Node 22. Rules must not be weakened, tests skipped, or checks disabled to obtain a passing run.
