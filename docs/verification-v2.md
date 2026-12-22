# WordX v2 verification report

## Expanded practice follow-up

During development, 36 PostgreSQL tests passed, including both locales crossing the
practice activation boundary, original pack persistence and one-time XP. The guest endpoint
tests cover both modes, out-of-window sessions, tampered state and masked answers.
Use `npm run content:validate`, `npm test` and the full release gate below on the checkout.
See [content-v2.md](content-v2.md) for loopback preview settings. Public approval is pending.

## Historical baseline

All results below come from local runs on Windows 11 with **Node 22.24.0 / npm 10.9.9**, using disposable loopback PostgreSQL 18.4 clusters, synthetic users and captured email only. Nothing was deployed, pushed or sent to an external service.

The code under test is commit `64efd28` on `rebuild/wordx-v2`, verified 2026-12-22. This section predates the expanded practice integration.

## Release gate

`npm run release:check` with `WORDX_RELEASE_POSTGRES=1 WORDX_RELEASE_BROWSER=1 WORDX_RELEASE_RESTORE=1` exited **0** after passing 18 of 18 steps:

| Step | Result |
| --- | --- |
| Lockfile integrity (`npm ci --dry-run`), environment template, content validation | pass |
| Prisma format and validate, migration preflight (6 migrations) | pass |
| ESLint (`--max-warnings=0`), TypeScript (`tsc --noEmit`) | pass |
| Unit/component (Vitest) | **258 / 258** tests in 45 files |
| PostgreSQL integration | **34 / 34** tests in 5 files |
| Production build | pass |
| Chromium E2E (`playwright.config.ts`) | **37 / 37** |
| Verification-required signup E2E | **2 / 2** |
| Secret scan | 275 files, no high-confidence pattern |
| Generated-artifact check, `git diff --check` | pass |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| Restore drill | pass: backup 358 ms, restore 568 ms, all synthetic row counts verified |

Additional runs on the same commit:

| Command | Result |
| --- | --- |
| `npm run test:browser:guest-staging` (accounts disabled) | **5 / 5** |
| `npx playwright test --config playwright.cross-browser.config.ts` | **71 passed, 1 skipped** (Firefox, WebKit, Pixel 7 Chromium) |
| `npm run test:migration-upgrade` | pass, no destructive loss |
| `npm audit --omit=dev` | 0 vulnerabilities |
| Content preview smoke (local production build, `daily-v2`) | pass, see below |

The restore drill needs `initdb`, `pg_ctl`, `pg_dump` and `pg_restore` on `PATH` or in `WORDX_POSTGRES_BIN`. A run without that setting fails with `spawn initdb ENOENT`; that is a missing toolchain path, not an application fault.

The one skip is the keyboard test that tabs to a link in WebKit. A probe confirmed that the Windows WebKit build never moves focus to links on Tab or Alt+Tab, which is Safari's default keyboard mode. The same test passes in Chromium and Firefox.

## Content preview smoke

A scripted Chromium run served the guest production build with `WORDX_CONTENT_PREVIEW=daily-v2` on loopback:

- A five-round Daily completed in English and in Turkish using candidate entries. No round's API response contained its active answer.
- None of the 300 candidate clues appeared in the 28 client files under `.next/static`.
- 16 routes (8 per language, including the 404) returned the expected status, logged no CSP or other console error (apart from the intended 404), and every script element carried the request nonce.

## Accessibility and responsive layout

A scripted inspection at commit `928b6ac` drove the guest production build through 14 screens: hub, mode select, Classic (active, resolved, result), Quick Rush (active, result), Daily (start, active, result), How to Play, Progress, Settings and 404. It ran in both languages at 320×700, 390×844, 768×1024, 1024×768, 1440×960 and 844×390 landscape. That gives 168 dark-theme screens, plus 56 light-theme screens at 390 and 1440.

| Check | Result |
| --- | --- |
| Horizontal overflow | 0 screens |
| Elements outside the viewport | 0 |
| Clipped buttons or headings | 0 |
| Interactive targets under 44 px | 0 |
| axe-core serious/critical (WCAG 2.0/2.1 A+AA) | 0 |
| Console errors (excluding the intended 404 response) | 0 |

This matrix was not repeated on `64efd28`. No component, style or interface-text file changed in between, and the axe and 320 px checks inside the browser suites above did run on it. Measured text contrast for every design token pair is 5.14:1 or higher ([design system](design/lexical-arena.md)).

## Lighthouse 12.8.2 (lab)

Guest production build on loopback, Playwright Chromium 149. "Mobile" is Lighthouse's default simulated throttling; "desktop" is the desktop preset. These are lab numbers, not field data.

Because the nonce CSP makes every page render dynamically, the mobile results compare the build before that change (`1025bc5`) with the current one. Both ran side by side and were measured alternately; each value is the median of 5 runs.

| Route | Mobile perf | Mobile LCP | Mobile TBT |
| --- | ---: | ---: | ---: |
| `/en` | 92 → 92 | 2965 → 2864 ms | 188 → 235 ms |
| `/tr/play` | 93 → 93 | 2842 → 2596 ms | 197 → 240 ms |
| `/en/daily` | 92 → 93 | 2879 → 2635 ms | 197 → 229 ms |

Performance scores did not regress; blocking time rose by 32–47 ms and largest contentful paint fell by 101–244 ms.

- Desktop, all five routes (`/en`, `/tr/play`, `/en/daily`, `/en/how-to-play`, `/tr/progress`): performance 100 in three runs each, CLS ≤ 0.021.
- Accessibility, best practices and SEO: 100 as the median on every route and device measured.
- Mobile `/en/how-to-play` scored 93 (median of 2) and `/tr/progress` 92 (1 run); these two had no before/after comparison.
- JavaScript transfer per route is 201–224 KiB.

**Measurement caveats.** Lighthouse intermittently fails to record a trace (`NO_NAVSTART`). Failed attempts were retried; low scores never were. In a first mobile pass on a heavily loaded machine most attempts failed and `/en/daily` produced a single score of 84, below the 85 single-run budget; the controlled comparison above did not reproduce it. The cause of the trace failures is not established. An experiment did not support `Cross-Origin-Opener-Policy` as the cause.

Budgets for future regressions: route JS ≤ 260 KiB transferred, CLS ≤ 0.05, desktop LCP ≤ 1.0 s, mobile performance ≥ 85 on a single run (≥ 90 as a median of runs).

## Security fixes in v2 (closed)

- Signed-in Classic and Quick Rush are server-authoritative. Client outcomes no longer earn XP, and legacy snapshots are kept as unverified.
- Official Daily attempts are bound to one owner, language and UTC date, with compare-and-set revisions.
- Request bodies are bounded before parsing. Preview environments reject inherited credentials. HTTPS cookie attributes are shared across issue and expiry.
- Cron routes validate input, default to dry run, use opaque pagination, and re-check retention at deletion time.
- WordX quotas use dedicated storage with one atomic upsert per decision. A concurrency test on PostgreSQL admits exactly the remaining quota. Storage errors fail closed. Daily charges the quota before parsing the body.
- Scripts run under a per-request nonce with `strict-dynamic`, without `'unsafe-inline'` or `'unsafe-eval'`; Zod runs jitless.
- Guest Daily limits are split so that one session, or cookie-less flooding, cannot use up the budget of other players.
- Dependency advisories are cleared (`parse5` was dev-only, via jsdom).

## Not verified here

These items are outside what local evidence can show:

- **Remote CI on GitHub Actions** for this branch: nothing was pushed.
- **Any deployment.** The public demo is paused.
- **Production prerequisites:** a production database, backups/PITR, TLS/ingress, a verified email sender and domain, monitoring.
- **Real email delivery and field performance.**
- **Accounts:** they remain disabled in the guest configuration.
- **Content:** candidate pools await human editorial review before activation; the checks so far were AI-assisted plus automated, and a dictionary headword lookup. The follow-up above adds Classic and Quick Rush integration.
- **Guest rate limits** are per server instance, and a client that collects many signed sessions can still exhaust the shared backstop ([security review](security-review.md)).
