# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original Turkish and English word puzzle built around concise clues, deterministic help, and bounded scoring. It does not copy the name, branding, presentation, sounds, scoring rules, question sequence, or complete flow of any television programme or commercial word game.

## Phase 1 status

Classic is playable in Turkish and English as a deterministic ten-round guest session. It includes localized clues, a deadline-based timer, masked answers, normal guesses, Reveal, one-use Freeze, confirmed Risk Answers, bounded scoring and combos, per-round breakdowns, a final summary, same-seed replay, new seeds, and validated same-tab recovery. Quick Rush remains clearly unavailable.

## Screenshots

Screenshots will be added after the playable Classic loop is implemented.

## Technology

- Next.js 16 App Router, React, strict TypeScript
- Tailwind CSS and custom design tokens/components
- Vitest, Testing Library, Playwright, and axe-core
- Prisma with a PostgreSQL-compatible schema
- Zod fixture validation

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
npm run prisma:validate
npm run build
```

## Routes

- `/` — language selection
- `/tr` and `/en` — localized landing pages
- `/tr/play` and `/en/play` — mode selection and playable Classic
- `/tr/how-to-play` and `/en/how-to-play` — localized rules

## Roadmap

Phase 2 adds Quick Rush. Database persistence, Daily Challenge, accounts, editorial tools, and multiplayer remain future work. See [docs/roadmap.md](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
