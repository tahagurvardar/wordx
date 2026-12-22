# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

![WordX v2 cover: a frame around real captures of the hub and the Turkish phone game](docs/assets/cover.png)

WordX is an original, guest-first word game in Turkish and English. You read a short original clue and type the one word it describes. v2, **Lexical Arena**, rebuilds the interface around editorial serif clues, a precise game HUD and three distinct modes:

- **Classic** (lime): ten rounds of 75 seconds with Reveal, a one-use Freeze and an optional Risk Answer.
- **Quick Rush** (violet): one 60-second clock, words keep coming, wrong answers cost 2 seconds and skips cost 1.
- **Daily Challenge** (coral): the same five words for everyone on each UTC day. There is one official attempt per language, then Practice.

Every mode is playable immediately without an account. Guest practice history stays in the browser, is labelled unverified, and can be cleared. Optional accounts add private, server-verified history, XP, achievements, export and deletion. They are disabled in the public guest configuration until production prerequisites are met (see below).

## Screenshots

Unedited captures of the local production build. Provenance, seeds and hashes are in [capture-manifest.json](docs/assets/screenshots/capture-manifest.json) and [how they were made](docs/assets/screenshots/README.md).

| Hub | Classic round |
| --- | --- |
| ![Hub with live Daily status](docs/assets/screenshots/hub-en-desktop.png) | ![Classic round 3 after one Reveal](docs/assets/screenshots/classic-en-desktop.png) |
| **Quick Rush** | **Daily Challenge** |
| ![Quick Rush after three answers](docs/assets/screenshots/quick-rush-en-desktop.png) | ![Official Daily, round 1](docs/assets/screenshots/daily-en-desktop.png) |
| **Turkish Daily result** | **Paper light theme** |
| ![Completed Turkish Daily](docs/assets/screenshots/daily-result-tr-desktop.png) | ![Hub in the light theme](docs/assets/screenshots/hub-en-light.png) |

| Turkish Classic on a phone | Turkish hub on a phone |
| --- | --- |
| <img src="docs/assets/screenshots/classic-tr-mobile.png" alt="Turkish Classic on a 390 px phone" width="300"> | <img src="docs/assets/screenshots/hub-tr-mobile.png" alt="Turkish hub on a 390 px phone" width="300"> |

## Release status

- **Code:** v2.0.0 is a release candidate on `rebuild/wordx-v2`. It is not merged to `main` or deployed.
- **Public demo:** the earlier v1 staging demo is paused. The [staging site](https://wordx-staging.vercel.app) returned `503 DEPLOYMENT_PAUSED` at recovery.
- **Accounts in production:** not ready. They need a verified email sender and domain, isolated production database and backups, trusted ingress and monitoring. These are external and may cost money, so they are intentionally not configured. The guest configuration keeps `WORDX_PUBLIC_ACCOUNTS_ENABLED=false`.
- **Content:** the active packs are the v1 sets (12 practice words and 60 Daily words per language). Larger original candidate packs (`daily-v2`, 150 per language; `practice-v2`, 210 per language) are integrated and versioned but not scheduled. They were reviewed with AI assistance only and need a [human editorial review](docs/human-review-checklist-v2.md) before activation. See [content packs](docs/content-v2.md).

## Architecture and trust model

Next.js 16 (App Router), React 19, strict TypeScript, Tailwind CSS 4, Better Auth, Prisma and PostgreSQL, Zod, Vitest, Playwright and axe-core. It is one application backed by one database, with no extra services.

- **Pure game engines** (`src/domain`) own scoring, selection, timing and normalization (including Turkish İ/ı/I/i).
- **Guest play** uses browser fixtures by default. The gated 210-word pool runs through the server practice endpoint. Only resolved answers are returned in reviews. Guest scores stay local and earn no XP.
- **Signed-in Classic and Rush** run on server-owned play sessions. The client sends actions; the server keeps the seed, deadline and answers, applies compare-and-set revisions, and finalizes once into a verified result and an XP ledger.
- **Daily** guest state is an HMAC-signed cookie with no answers. Official signed-in attempts are unique per user, language and UTC date.
- **Quotas** for signed-in users use a dedicated table with one atomic upsert per decision and fail closed on storage errors. Guest Daily uses the same table on account deployments and bounded memory per instance in guest-only mode. Better Auth protects the auth routes.
- **Script CSP** uses a per-request nonce with `strict-dynamic`, so every page renders dynamically.

Diagrams: [architecture](docs/architecture.md). Design system and measured contrast: [Lexical Arena](docs/design/lexical-arena.md). Security: [security review](docs/security-review.md).

## Local setup

Requirements: Node.js 22.x and npm. No database is needed for guest play.

```bash
npm ci
# Guest-only production build on loopback (PowerShell: set the variables with $env:NAME="value")
WORDX_ENVIRONMENT=local WORDX_PUBLIC_ACCOUNTS_ENABLED=false WORDX_PUBLIC_URL=http://127.0.0.1:3100 BETTER_AUTH_URL=http://127.0.0.1:3100 npm run build
npm run start -- --hostname 127.0.0.1 --port 3100
# open http://127.0.0.1:3100/en or /tr
```

For account development, copy `.env.example` to `.env`, point `DATABASE_URL` at a disposable local PostgreSQL database and run `npx prisma migrate deploy`. Email defaults to local capture; no provider is ever called locally.

## Commands

```bash
npm run lint && npm run typecheck && npm test   # static checks + unit/component
npm run test:integration                        # isolated PostgreSQL (auto-created under .wordx-postgres)
npm run test:browser                            # Chromium E2E against a test build
npm run test:browser:guest-staging              # guest-only configuration
npm run test:browser:verification               # email-verification-required signup
npx playwright test --config playwright.cross-browser.config.ts   # Firefox, WebKit, mobile Chromium smoke
npm run restore:drill                           # synthetic backup/restore drill
npm run release:check                           # all required gates (Node 22 only)
npx tsx scripts/capture-portfolio.ts            # regenerate portfolio screenshots
```

Browser and integration tests create a throwaway PostgreSQL cluster on loopback port 55432 and use synthetic users with captured email only.

## Verification summary

Earlier local results and the checks for the expanded pool are in the [v2 verification report](docs/verification-v2.md). It includes the unit, integration, browser, cross-browser, accessibility, Lighthouse lab, dependency-audit and restore-drill results, plus known limitations.

## Not included

There is no multiplayer, global leaderboard, public profile, daily archive, ads, payments, analytics or offline/PWA mode. Focus Practice (an untimed, category mode) is a documented follow-up and does not ship in v2.

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
