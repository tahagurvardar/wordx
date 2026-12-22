# Changelog

## [2.0.0] - Unreleased (release candidate on `rebuild/wordx-v2`)

### Release candidate updates

- Connected Classic and Quick Rush to the gated 210-word pool in both languages. Guest games use an opaque continuation, while verified results retain the session pack version.
- Preserved historical Daily and fixture sessions. Tightened UTC calendar validation and revised nine draft clues.
- Bounded guest quota storage and kept the Daily budget stable across cookie updates. Account deployments share Daily limits through PostgreSQL.
- Kept accounts off in the public guest configuration. Both larger packs require human editorial approval and an explicit UTC activation.

### Product: Lexical Arena

- Rebuilt the interface as the Lexical Arena design system: dark default plus a Paper light theme, serif clues, a mono HUD, and per-mode identities (Classic lime, Quick Rush violet, Daily coral). Text contrast is measured, and urgency and outcomes are shown by icon and text as well as color.
- Added a game-first hub with one primary play action, three mode cards whose facts come from the game configuration, a live Daily status, and the next reset shown in local time derived from 00:00 UTC.
- Added a shared HUD, letter tiles, an action bar, first-game tips, and result screens with breakdowns, round review and local-best comparison.
- Added guest Progress and Settings pages. Guest practice history stays in the browser, is labelled unverified, and can be cleared with confirmation. Theme and motion preferences apply before first paint.
- Added one-action mode entry from the hub, while still offering a genuine saved game first.
- Added a How to Play page that shows which tools each mode allows, plus bilingual 404 and error screens.
- Made the phone layout native: a static compact HUD that never covers the clue, 56 px answer fields with Turkish-keyboard hints, and 44 px minimum targets.

### Integrity, accounts and operations

- Signed-in Classic and Quick Rush run on server-owned, revisioned play sessions. Legacy client snapshots are kept as unverified history without trusted XP.
- Official Daily attempts are bound to one owner, language and UTC date, with compare-and-set revisions.
- Added versioned content packs with explicit approval and UTC activation. The `daily-v2` and `practice-v2` candidates are unscheduled until a human editorial review; `daily-v1` is unchanged. A local/test-only preview switch exercises them.
- Scripts now run under a per-request nonce CSP with `strict-dynamic` (no `'unsafe-inline'` for scripts), so every page renders dynamically. Added `X-Frame-Options`, COOP and CORP headers.
- Split the guest Daily limit into start, per-session and backstop budgets, so cookie-less flooding no longer locks out players who hold a session.
- Logout completes before navigation. Signups that require verification guide the user without resending passwords. Request bodies are bounded, preview credentials are isolated, and HTTPS cookie attributes are shared.
- Cron requests are validated, paginated with opaque cursors, and re-check retention at deletion time.
- WordX quotas moved to a dedicated `QuotaBucket` table with one atomic upsert per decision: they admit exactly the limit under concurrency and fail closed on storage errors. Daily charges the quota before parsing the body. The migration is additive.

### Tooling

- The isolated PostgreSQL harness supports elevated Windows shells and stops stale clusters left by hard-killed runs.
- Added Lexical Arena E2E coverage, a Firefox/WebKit/mobile Chromium smoke config, and a provenance-tracked portfolio capture tool (`scripts/capture-portfolio.ts`).

## [1.0.0] - 2026-07-23

### Product

- Added complete Turkish and English Classic, Quick Rush, and Daily Challenge modes.
- Added guest-first play with deterministic scoring, recovery, keyboard support, responsive layouts, and accessibility coverage.
- Added optional password accounts with private history, preferences, XP, levels, achievements, and trusted progression.
- Added personal-data export, permanent password-confirmed deletion, and active-session controls.

### Security and operations

- Added bilingual email verification, password reset, local capture, Resend delivery boundaries, and signed idempotent webhooks.
- Added database-backed rate limits, stale limiter retention, health/readiness checks, structured redacted logging, and a metrics adapter boundary.
- Added bounded maintenance and progression reconciliation, committed migrations, migration-upgrade tests, release checks, security headers, and operations runbooks.
- Added a synthetic isolated PostgreSQL backup/restore drill with measured local verification.

### Deployment requirements

- No production deployment, verified sender, managed backup/PITR, monitoring provider, or legal review is included.
- Staging infrastructure, secrets, sender/DNS verification, trusted ingress, provider backups, monitoring, and operational ownership remain manual prerequisites.
