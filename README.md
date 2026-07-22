# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original Turkish and English word puzzle built around concise clues, deterministic help, and bounded scoring. It does not copy the name, branding, presentation, sounds, scoring rules, question sequence, or complete flow of any television programme or commercial word game.

## Phase 4A status

Classic, Quick Rush, and Daily Challenge remain playable without an account. Optional email/password accounts use Better Auth and PostgreSQL to save verified completed games, enforce one signed-in Daily attempt per account/date/locale/challenge version, and provide private statistics and history across devices. Valid device-local Daily records can be imported only after explicit confirmation and remain marked as untrusted guest imports.

## Technology

- Next.js 16 App Router, React, strict TypeScript
- Tailwind CSS and custom design tokens/components
- Vitest, Testing Library, Playwright, and axe-core
- Better Auth with its Prisma adapter and PostgreSQL
- Zod fixture and versioned content-pack validation
- HMAC-signed, HttpOnly Daily session cookies; no answer pool is sent to the browser

## Local setup

Requirements: Node.js 22+ and npm.

```bash
npm ci
copy .env.example .env
npm run dev
```

Guest landing and gameplay remain available if account storage is unavailable. Account features require PostgreSQL, applied migrations, `BETTER_AUTH_SECRET`, and `BETTER_AUTH_URL`.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run test:browser
npm run content:validate
npm run prisma:validate
npm run build
```

## Routes

- `/` — language selection
- `/tr` and `/en` — localized landing pages
- `/tr/play` and `/en/play` — mode selection for all playable modes
- `/tr/daily` and `/en/daily` — localized Daily Challenge
- `/tr/how-to-play` and `/en/how-to-play` — localized rules

## Roadmap

Account routes include localized sign-in, sign-up, private overview, and private filtered history pages under `/tr` and `/en`. No global leaderboard, public profile, email delivery, password-reset delivery, admin interface, multiplayer, or deployment is included. ADMIN is reserved for a later content-management phase. See [docs/roadmap.md](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
