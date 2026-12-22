# WordX v2 verification report

All results below come from local runs on Windows 11 with **Node 22.24.0 / npm 10.9.9**, using disposable loopback PostgreSQL 18.4 clusters, synthetic users and captured email only. Nothing was deployed, pushed or sent to an external service.

The code under test is commit `928b6ac` on `rebuild/wordx-v2`. Commits after it change only this report.

## Release gate

`npm run release:check` with `WORDX_RELEASE_POSTGRES=1 WORDX_RELEASE_BROWSER=1 WORDX_RELEASE_RESTORE=1` exited **0** after passing 18 of 18 steps:

| Step | Result |
| --- | --- |
| Lockfile integrity (`npm ci --dry-run`), environment template, content validation | pass |
| Prisma format and validate, migration preflight (6 migrations) | pass |
| ESLint (`--max-warnings=0`), TypeScript (`tsc --noEmit`) | pass |
| Unit/component (Vitest) | **238 / 238** tests in 43 files |
| PostgreSQL integration | **34 / 34** tests in 5 files |
| Production build | pass |
| Chromium E2E (`playwright.config.ts`) | **37 / 37** |
| Verification-required signup E2E | **2 / 2** |
| Secret scan | 267 files, no high-confidence pattern |
| Generated-artifact check, `git diff --check` | pass |
| `npm audit --audit-level=high` | 0 vulnerabilities |
| Restore drill | pass: backup 215 ms, restore 404 ms, all synthetic row counts verified |

Additional runs on the same commit:

| Command | Result |
| --- | --- |
| `npm run test:browser:guest-staging` (accounts disabled) | **5 / 5** |
| `npx playwright test --config playwright.cross-browser.config.ts` | **71 passed, 1 skipped** (Firefox, WebKit, Pixel 7 Chromium) |
| `npm run test:migration-upgrade` | pass, no destructive loss |
| `npm audit --omit=dev` | 0 vulnerabilities |

The one skip is the keyboard test that tabs to a link in WebKit. A probe confirmed that the Windows WebKit build never moves focus to links on Tab or Alt+Tab, which is Safari's default keyboard mode. The same test passes in Chromium and Firefox.

## Accessibility and responsive layout

A scripted inspection drove the real guest production build through 14 screens: hub, mode select, Classic (active, resolved, result), Quick Rush (active, result), Daily (start, active, result), How to Play, Progress, Settings and 404. It ran in both languages at 320×700, 390×844, 768×1024, 1024×768, 1440×960 and 844×390 landscape. That gives 168 dark-theme screens, plus 56 light-theme screens at 390 and 1440.

| Check | Result |
| --- | --- |
| Horizontal overflow | 0 screens |
| Elements outside the viewport | 0 |
| Clipped buttons or headings | 0 |
| Interactive targets under 44 px | 0 |
| axe-core serious/critical (WCAG 2.0/2.1 A+AA) | 0 |
| Console errors (excluding the intended 404 response) | 0 |

Measured text contrast for every design token pair is 5.14:1 or higher ([design system](design/lexical-arena.md)). Earlier inspection runs found clipped hero tiles at 1024 px, a sticky phone HUD that covered the clue, a heading-order skip and a layout shift on Progress. All were fixed, and the matrix was re-run afterwards.

## Lighthouse 12.8.2 (lab, single runs)

These are lab runs of the guest production build on loopback, using Playwright Chromium 149. "Mobile" is Lighthouse's default simulated throttling (Moto G Power, slow 4G); "desktop" is the desktop preset.

| Route | Mobile perf | Desktop perf | A11y | Best practices | SEO | Mobile LCP | Mobile TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/en` | 94 | 100 | 100 | 100 | 100 | 2.8 s | 136 ms | 0 |
| `/tr/play` | 93 | 100 | 100 | 100 | 100 | 2.9 s | 156 ms | 0 |
| `/en/daily` | 91 | 100 | 100 | 100 | 100 | 2.9 s | 237 ms | 0 / 0.021 desktop |
| `/en/how-to-play` | 96 | 100 | 100 | 100 | 100 | 2.6 s | 129 ms | 0 |
| `/tr/progress` | 91 | 100 | 100 | 100 | 100 | 3.3 s | 145 ms | 0 / 0.004 desktop |

Single lab runs vary. Mobile `/en/daily` measured 87, 88 and 91 across three runs as fixes landed. These are lab numbers, not field data. JavaScript transfer per route is 238–251 KiB.

Budgets, based on these measurements, for future regressions: route JS ≤ 260 KiB transferred, CLS ≤ 0.05, desktop LCP ≤ 1.0 s, mobile performance ≥ 85 on a single run (≥ 90 as a median of runs).

## Security fixes in v2 (closed)

- Signed-in Classic and Quick Rush are server-authoritative. Client outcomes no longer earn XP, and legacy snapshots are kept as unverified.
- Official Daily attempts are bound to one owner, language and UTC date, with compare-and-set revisions.
- Request bodies are bounded before parsing. Preview environments reject inherited credentials. HTTPS cookie attributes are shared across issue and expiry.
- Cron routes validate input, default to dry run, use opaque pagination, and re-check retention at deletion time.
- WordX quotas use dedicated storage with one atomic upsert per decision. A concurrency test on PostgreSQL admits exactly the remaining quota. Storage errors fail closed. Daily charges the quota before parsing the body.
- The CSP stays eval-free; Zod runs jitless, so no violation is reported. Dependency advisories are cleared (`parse5` was dev-only, via jsdom).

## Not verified here

These items are outside what local evidence can show:

- **Remote CI on GitHub Actions** for this branch: nothing was pushed.
- **Any deployment.** The public demo is paused.
- **Production prerequisites:** a production database, backups/PITR, TLS/ingress, a verified email sender and domain, monitoring.
- **Real email delivery and field performance.**
- **Accounts:** they remain disabled in the guest configuration.
- **Content:** candidate pools await human editorial review before activation.
