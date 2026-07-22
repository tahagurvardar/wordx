# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original Turkish and English word puzzle built around concise clues, deterministic help, and bounded scoring. It does not copy the name, branding, presentation, sounds, scoring rules, question sequence, or complete flow of any television programme or commercial word game.

## Phase 3 status

Classic, Quick Rush, and Daily Challenge are playable in Turkish and English. Daily Challenge serves the same deterministic five-word set per locale and UTC date, with five 25-second rounds, one Reveal across the challenge, server-authoritative answer checking, signed HttpOnly recovery state, one local official completion per browser, Practice play, summaries, and locale-specific streaks.

## Screenshots

Screenshots will be added after the playable Classic loop is implemented.

## Technology

- Next.js 16 App Router, React, strict TypeScript
- Tailwind CSS and custom design tokens/components
- Vitest, Testing Library, Playwright, and axe-core
- Prisma with a PostgreSQL-compatible schema
- Zod fixture and versioned content-pack validation
- HMAC-signed, HttpOnly Daily session cookies; no answer pool is sent to the browser

## Local setup

Requirements: Node.js 22+ and npm.

```bash
npm ci
copy .env.example .env
npm run dev
```

The Phase 0 application renders without a database. A database URL is only needed to validate or use Prisma.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm test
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

Repository ports now isolate word content and Daily progress from their content-pack, browser, and in-memory adapters. Prisma describes a future database-backed Daily model but is not used at runtime. Accounts, editorial tools, and multiplayer remain later work. See [docs/roadmap.md](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
