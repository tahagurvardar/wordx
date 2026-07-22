# Architecture

## Shape

WordX uses the Next.js 16 App Router with Server Components by default. The dynamic `[locale]` segment shares the landing, mode, and rules components between Turkish and English. Typed dictionaries supply copy; brand values and scoring values are separate centralized configuration modules.

The dependency direction is intentional:

```text
app routes → shared UI → dictionaries/config
                    ↘ framework-independent Classic state machine ← validated fixtures
sessionStorage (validated recovery snapshot) · Prisma schema (future boundary)
```

## Boundaries

- `src/app`: routing, metadata, layouts, and global styles.
- `src/components`: reusable, locale-agnostic presentation. No scoring decisions.
- `src/i18n`: dictionaries with one shared TypeScript contract.
- `src/config`: rename-safe brand values and numeric game configuration.
- `src/domain`: pure types, normalization, scoring, seeded selection, duplicate prevention, deterministic reveal, Classic transitions, snapshot validation, and summary statistics.
- `src/content`: Zod schema and an in-memory typed development fixture.
- `prisma`: PostgreSQL-compatible future persistence model. No client is initialized in Phase 0.

## Rendering and data

Localized routes are statically generated from `generateStaticParams`. The interactive Classic client component delegates gameplay decisions to one pure reducer transition function. The reducer stores fixture IDs rather than answer strings, rejects phase-invalid actions, and produces immutable round results using centralized scoring functions.

Each active round has an absolute deadline. Display ticks only trigger recalculation; they are not the source of truth. Freeze adds exactly five seconds to the deadline and records its real start/end instants, so background-tab throttling cannot grant extra time. Visibility changes trigger immediate reconciliation.

Phase 1 reads validated fixtures in memory and performs no network or database access. A versioned Zod-validated `sessionStorage` snapshot contains IDs, timing state, mechanic flags, and results—not form input or authored answers. An expired restored deadline resolves as timed out. A later repository layer can map Prisma records to domain types without importing Prisma into pure game logic.

## Quality and security

Strict TypeScript, ESLint, Vitest, Testing Library, Playwright, axe-core, Prisma validation, and production builds form the quality gates. Browser coverage exercises both locales, keyboard submission, strategic mechanics, 320px reflow, and serious automated accessibility checks. No credentials, authentication assumptions, server persistence, or external services exist in this phase.
