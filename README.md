# WordX

**Think Fast. Find the Word.** · **Hızlı düşün, kelimeyi bul.**

WordX is an original Turkish and English word puzzle built around concise clues, deterministic help, and bounded scoring. It does not copy the name, branding, presentation, sounds, scoring rules, question sequence, or complete flow of any television programme or commercial word game.

## Phase 4B status

Classic, Quick Rush, and Daily Challenge remain playable without an account. Signed-in players additionally receive private, server-derived XP, levels, achievements, recent XP history, versioned personal-data export, permanent password-confirmed deletion, and active-session controls. Valid device-local Daily records remain marked `GUEST_IMPORT` and never earn progression.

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
npm run progression:rebuild -- --user=USER_ID --dry-run
npm run build
```

## Routes

- `/` — language selection
- `/tr` and `/en` — localized landing pages
- `/tr/play` and `/en/play` — mode selection for all playable modes
- `/tr/daily` and `/en/daily` — localized Daily Challenge
- `/tr/how-to-play` and `/en/how-to-play` — localized rules
- `/tr/account` and `/en/account` — protected overview and history
- `/tr/account/progress` and `/en/account/progress` — private XP and achievements
- `/tr/account/security` and `/en/account/security` — active-session review and revocation
- `/tr/account/privacy` and `/en/account/privacy` — export and permanent deletion

## Roadmap

No global leaderboard, public profile, production email delivery, admin interface, multiplayer, monitoring, or deployment is included. Phase 4C remains operational hardening rather than public/social progression. See [docs/roadmap.md](docs/roadmap.md).

## License

MIT © 2026 Taha Gürvardar. See [LICENSE](LICENSE).
