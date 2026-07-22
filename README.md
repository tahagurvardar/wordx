# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original Turkish and English word puzzle built around concise clues, deterministic help, and bounded scoring. It does not copy the name, branding, presentation, sounds, scoring rules, question sequence, or complete flow of any television programme or commercial word game.

## Phase 0 status

The product foundation is complete: localized routes, a responsive accessible interface shell, original rules, pure domain logic, validated development words, a PostgreSQL-ready Prisma schema, tests, and CI. Gameplay is intentionally not active until Phase 1.

## Screenshots

Screenshots will be added after the playable Classic loop is implemented.

## Technology

- Next.js 16 App Router, React, strict TypeScript
- Tailwind CSS and custom design tokens/components
- Vitest and Testing Library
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
npm run prisma:validate
npm run build
```

## Routes

- `/` — language selection
- `/tr` and `/en` — localized landing pages
- `/tr/play` and `/en/play` — mode preview
- `/tr/how-to-play` and `/en/how-to-play` — localized rules

## Roadmap

Phase 1 adds the playable Classic session loop. Later phases cover Quick Rush, Daily Challenge, accounts and progression, editorial tools, and multiplayer. See [docs/roadmap.md](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
