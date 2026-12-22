# Architecture

## v2 overview (Lexical Arena)

v2 keeps a single Next.js application and one PostgreSQL database. Its main changes are: signed-in Classic and Quick Rush run on server-owned, revisioned play sessions; official Daily attempts are bound to one owner and UTC date; WordX quotas use dedicated atomic storage; and the interface is the Lexical Arena design system ([design/lexical-arena.md](design/lexical-arena.md)).

```mermaid
flowchart LR
  subgraph Browser["Browser (untrusted)"]
    UI["Lexical Arena UI<br/>React client components"]
    Guest["Guest engines<br/>pure Classic / Rush reducers"]
    Local[("localStorage / sessionStorage<br/>practice history · snapshots · prefs")]
    UI --> Guest --> Local
  end
  subgraph Server["Next.js server (trusted)"]
    Pages["Server components<br/>/[locale]/*"]
    Practice["/api/practice · expanded guest games"]
    PlayAPI["/api/play<br/>verified Classic & Rush"]
    DailyAPI["/api/daily<br/>official & practice"]
    Account["/api/account/* · /api/auth/*<br/>Better Auth"]
    Cron["/api/cron/*<br/>bearer, dry-run default"]
    Quota["DatabaseRateLimiter<br/>atomic upsert, fail-closed"]
    Domain["src/domain<br/>scoring · selection · normalization"]
  end
  subgraph DB["PostgreSQL"]
    Sessions[("PlaySession<br/>seed · revision · deadline")]
    Results[("Results · Ledger · Achievements<br/>verified flag")]
    Buckets[("QuotaBucket")]
    Auth[("User · Session · RateLimit")]
  end
  UI -- "opaque continuation · no XP" --> Practice --> Domain
  UI -- "guest Daily (HMAC cookie)" --> DailyAPI
  UI -- "signed-in actions + revision" --> PlayAPI
  UI --> Account
  PlayAPI --> Quota --> Buckets
  DailyAPI --> Quota
  PlayAPI --> Domain
  DailyAPI --> Domain
  PlayAPI --> Sessions --> Results
  DailyAPI --> Sessions
  Account --> Auth
  Cron --> Results
  Cron --> Buckets
```

Trust boundaries:

- **Guest play** is practice. Its results stay in the browser, are labelled unverified, and never earn XP.
- **Signed-in play** sends actions, never outcomes. The server owns the seed, the deadline, answer checking, scoring and finalization.
- **Daily guest state** is an HMAC-signed cookie with no answers. Official signed-in Daily attempts are unique per user, language and UTC date.
- **Accounts** are disabled in the public guest demo (`WORDX_PUBLIC_ACCOUNTS_ENABLED=false`).

```mermaid
sequenceDiagram
  participant C as Client
  participant P as /api/play
  participant Q as QuotaBucket
  participant S as PlaySession (row)
  C->>P: START {mode, locale}
  P->>Q: consume(hash(user), 180/min)
  P->>S: create (server seed, rules/content version, deadline, revision 0)
  P-->>C: view (clue, mask, deadline) — no answer
  C->>P: SUBMIT_GUESS {id, revision, guess}
  P->>S: compare-and-set on revision (stale or other owner → 409)
  P-->>C: view (revision + 1, feedback)
  C->>P: RESUME after deadline
  P->>S: derive time-outs from server clock, finalize once
  P-->>C: completed view → verified result + XP ledger (exactly once)
```

## Practice sessions and content versions

The play page sends a mode flag to the browser. The server resolves authorization for every
candidate request independently. The guest continuation uses AES-256-GCM with an independent
key derived from the session secret, a fresh random IV per response and a one-day expiry.
Local runs without a secret use an ephemeral key. A restart can end such a guest session.
Guest replay never enters the verified ledger. Account writes retain PostgreSQL ownership,
revision checks and the original pack. Only reviewed fixtures remain in the browser bundle.

## Phase 4C operational boundaries

Better Auth remains authoritative for verification/reset tokens and session revocation. Domain code depends on `TransactionalEmailService`, with pinned Resend, development capture, and in-memory test adapters. Provider callbacks use the Next.js serverless completion boundary and never log tokens. Signed Resend webhooks store only bounded delivery metadata with provider-event idempotency.

Server-only environment parsing, typed operational categories, recursive redaction, safe correlation IDs, and a no-op metrics adapter form the diagnostics boundary. Public health responses expose stable status only. Better Auth uses its database-backed limiter for auth routes; export, deletion, and session revocation use hashed-subject PostgreSQL limits, with a deterministic in-memory adapter reserved for unit tests. Custom limits do not trust client IP headers.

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
- `src/application`, `src/adapters`, and `src/server`: result verification, user-scoped persistence, account queries, and lazy database/authentication initialization.
- `prisma`: Better Auth identity tables, user-owned result tables, constraints, indexes, and committed PostgreSQL migration history.

## Rendering and data

Localized routes are rendered per request: the root layout reads the CSP nonce that `src/proxy.ts` issues. The interactive Classic client component delegates gameplay decisions to one pure reducer transition function. The reducer stores fixture IDs rather than answer strings, rejects phase-invalid actions, and produces immutable round results using centralized scoring functions.

Classic and Quick Rush have dedicated reducers with shared domain primitives rather than one overly generic engine. Quick Rush phases are `idle`, `active`, `transitioning`, and `completed`. Correct answers and skips resolve once into immutable word results; the transition phase rejects duplicate actions and advances atomically.

Classic rounds and the full Quick Rush session use absolute deadlines. Display ticks only trigger recalculation; they are not the source of truth. Classic Freeze adds exactly five seconds to its round deadline. Quick Rush wrong answers subtract two seconds and Skip subtracts one second from the shared deadline. Background-tab visibility changes trigger immediate reconciliation in both modes.

Phase 2 reads validated fixtures in memory and performs no network or database access. Separate versioned Zod schemas and storage keys prevent Classic and Quick Rush snapshots from being confused. Snapshots contain stable IDs, timing authority, mechanic state, and results—not form input or duplicated authored answers. Expired Quick Rush snapshots complete as timed out; exhausted pools restore as completed. A later repository layer can map Prisma records to domain types without importing Prisma into pure game logic.

## Phase 4A identity and trust boundaries

This section supersedes the historical Phase 0–3 persistence descriptions above and below: PostgreSQL and Prisma are now active only for optional account features, while pure gameplay domain modules remain database-independent.

Better Auth owns password hashing, secure session cookies, CSRF/origin checks, sign-out revocation, and database rate limits. Every protected handler derives the user ID from a server-validated session; public input cannot select roles or ownership. New users are always USER, while ADMIN is reserved for later content management.

Guest active Classic/Quick Rush snapshots stay in sessionStorage and guest Daily completions stay in validated localStorage. Signed-in completed Classic and Quick Rush snapshots are reconstructed from stable fixture IDs and scores are recomputed before an idempotent PostgreSQL write. Daily uses its signed server session and a database unique key over user, UTC date, locale, and challenge version. Explicit guest Daily imports never overwrite server attempts and are marked `GUEST_IMPORT`.

Account history and aggregate queries always include the authenticated owner. Prisma and Better Auth initialize lazily so account-storage failure produces controlled account/persistence errors without preventing guest landing or gameplay.

## Phase 4B privacy and progression

Protected privacy, security, and progress routes revalidate the Better Auth session on the server. Personal export queries only the session owner and omits accounts, password hashes, session tokens, verification values, cookies, secrets, and logs. Better Auth's supported server API performs password reauthentication. A narrow Prisma transaction then removes detached verification records and deletes the user; reviewed cascades remove sessions/accounts, game data, imports, ledger entries, and achievement unlocks. Authentication cookies are expired only after commit, so a failed transaction neither reports success nor partially signs the user out.

`ProgressionLedgerEntry` is the XP source of truth. A unique `(userId, sourceType, sourceId)` constraint makes trusted completion processing idempotent and concurrency-safe. Classic and Quick Rush writes persist their server-reverified result and progression in one transaction. Official Daily uses the signed server play record in the same transaction. `GUEST_IMPORT`, Practice, local guest, incomplete, and foreign-owned records are rejected by the server-side source lookup.

XP is integer-only and bounded: Classic `100 + 10 × correct` (maximum 200), Quick Rush `80 + 5 × correct` (maximum 180), and official Daily `120 + 12 × correct + 5 × ending streak`, with correct counts and streak capped at 5 and 7. Level `L` starts at `100 × L × (L−1) / 2` XP, begins at level 1, and caps at level 100. Typed achievement definitions are evaluated from trusted persisted aggregates. Reconciliation reports missing XP, missing achievements, and orphan ledger references; rebuild adds only missing data and is safe to repeat.

## Quality and security

Strict TypeScript, ESLint, Vitest, Testing Library, Playwright, axe-core, Prisma validation, PostgreSQL integration, rebuild smoke checks, and production builds form the quality gates. No configured production sender, monitoring vendor, legal certification, or deployed infrastructure is claimed.
# Phase 3 Daily boundaries

Daily Challenge uses `WordContentRepository` and `DailyProgressRepository` ports. The running app reads the validated `daily-v1` pack through a server adapter and writes completed official progress through a versioned, bounded browser adapter. In-memory adapters keep domain tests independent of browser and database APIs. The Prisma models are a future persistence target only; no runtime route imports Prisma.

The UTC selector sorts canonical IDs, shuffles them with a locale/content/rules/cycle seed, and consumes five-word windows. With the current 60-word locale packs, a 12-day cycle exhausts the pool before the next permutation. A content or rules version change deliberately creates a new deterministic sequence.

Daily answers remain in server-only content. The API cookie contains signed identifiers, timing, score, reveal, and result state but no answer text. HMAC verification occurs before every mutation; cookie options are HttpOnly, SameSite=Lax, path-wide, age-bounded, and Secure in production. `WORDX_SESSION_SECRET` is mandatory in production, deterministic in isolated tests, and has a documented local-only development fallback.
