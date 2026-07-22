# Architecture

## Shape

WordX uses the Next.js 16 App Router with Server Components by default. The dynamic `[locale]` segment shares the landing, mode, and rules components between Turkish and English. Typed dictionaries supply copy; brand values and scoring values are separate centralized configuration modules.

The dependency direction is intentional:

```text
app routes → shared UI → dictionaries/config
                    ↘ framework-independent mode state machines ← validated fixtures
mode-specific sessionStorage snapshots · Prisma schema (future boundary)
```

## Boundaries

- `src/app`: routing, metadata, layouts, and global styles.
- `src/components`: reusable, locale-agnostic presentation. No scoring decisions.
- `src/i18n`: dictionaries with one shared TypeScript contract.
- `src/config`: rename-safe brand values and numeric game configuration.
- `src/domain`: pure types, normalization, mode-specific scoring, seeded selection, duplicate prevention, deterministic reveal, Classic and Quick Rush transitions, snapshot validation, and summary statistics.
- `src/content`: Zod schema and an in-memory typed development fixture.
- `prisma`: PostgreSQL-compatible future persistence model. No client is initialized in Phase 0.

## Rendering and data

Localized routes are statically generated from `generateStaticParams`. The interactive Classic client component delegates gameplay decisions to one pure reducer transition function. The reducer stores fixture IDs rather than answer strings, rejects phase-invalid actions, and produces immutable round results using centralized scoring functions.

Classic and Quick Rush have dedicated reducers with shared domain primitives rather than one overly generic engine. Quick Rush phases are `idle`, `active`, `transitioning`, and `completed`. Correct answers and skips resolve once into immutable word results; the transition phase rejects duplicate actions and advances atomically.

Classic rounds and the full Quick Rush session use absolute deadlines. Display ticks only trigger recalculation; they are not the source of truth. Classic Freeze adds exactly five seconds to its round deadline. Quick Rush wrong answers subtract two seconds and Skip subtracts one second from the shared deadline. Background-tab visibility changes trigger immediate reconciliation in both modes.

Phase 2 reads validated fixtures in memory and performs no network or database access. Separate versioned Zod schemas and storage keys prevent Classic and Quick Rush snapshots from being confused. Snapshots contain stable IDs, timing authority, mechanic state, and results—not form input or duplicated authored answers. Expired Quick Rush snapshots complete as timed out; exhausted pools restore as completed. A later repository layer can map Prisma records to domain types without importing Prisma into pure game logic.

## Quality and security

Strict TypeScript, ESLint, Vitest, Testing Library, Playwright, axe-core, Prisma validation, and production builds form the quality gates. Browser coverage exercises both modes and locales, controlled clocks, recovery, keyboard submission, 320px reflow, reduced motion, and serious automated accessibility checks. No credentials, authentication assumptions, server persistence, or external services exist in this phase.
# Phase 3 Daily boundaries

Daily Challenge uses `WordContentRepository` and `DailyProgressRepository` ports. The running app reads the validated `daily-v1` pack through a server adapter and writes completed official progress through a versioned, bounded browser adapter. In-memory adapters keep domain tests independent of browser and database APIs. The Prisma models are a future persistence target only; no runtime route imports Prisma.

The UTC selector sorts canonical IDs, shuffles them with a locale/content/rules/cycle seed, and consumes five-word windows. With the current 60-word locale packs, a 12-day cycle exhausts the pool before the next permutation. A content or rules version change deliberately creates a new deterministic sequence.

Daily answers remain in server-only content. The API cookie contains signed identifiers, timing, score, reveal, and result state but no answer text. HMAC verification occurs before every mutation; cookie options are HttpOnly, SameSite=Lax, path-wide, age-bounded, and Secure in production. `WORDX_SESSION_SECRET` is mandatory in production, deterministic in isolated tests, and has a documented local-only development fallback.
