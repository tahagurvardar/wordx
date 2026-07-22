# Architecture

## Shape

WordX uses the Next.js 16 App Router with Server Components by default. The dynamic `[locale]` segment shares the landing, mode, and rules components between Turkish and English. Typed dictionaries supply copy; brand values and scoring values are separate centralized configuration modules.

The dependency direction is intentional:

```text
app routes → shared UI → dictionaries/config
                    ↘ framework-independent domain ← validated fixtures
Prisma schema (future persistence boundary; not required to render)
```

## Boundaries

- `src/app`: routing, metadata, layouts, and global styles.
- `src/components`: reusable, locale-agnostic presentation. No scoring decisions.
- `src/i18n`: dictionaries with one shared TypeScript contract.
- `src/config`: rename-safe brand values and numeric game configuration.
- `src/domain`: pure types, normalization, scoring, seeded selection, duplicate prevention, and deterministic reveal.
- `src/content`: Zod schema and an in-memory typed development fixture.
- `prisma`: PostgreSQL-compatible future persistence model. No client is initialized in Phase 0.

## Rendering and data

Localized informational pages are statically generated from `generateStaticParams`. Phase 0 reads its small validated fixture in memory and performs no network or database access. A later repository layer can map Prisma records to domain types without importing Prisma into pure game logic. Database clients must be initialized lazily inside server-only functions so builds do not require runtime credentials.

## Quality and security

Strict TypeScript, ESLint, Vitest, Testing Library, Prisma validation, and production build run in CI on Node 22. The workflow has read-only repository permission and a non-secret placeholder database URL. No credentials, authentication assumptions, or external services exist in this phase.
