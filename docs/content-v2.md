# WordX content packs

| Pack | Kind | Entries per locale | State |
| --- | --- | --- | --- |
| `daily-v1` | Daily | 60 | Live since 2026-01-01T00:00:00Z. Immutable, sha256 pinned. |
| `fixtures-v1` | Practice (Classic, Quick Rush) | 12 | Live. Bundled with the client. |
| `daily-v2` | Daily | 150 | Candidate. `pending-human-review`, no activation date. |
| `practice-v2` | Practice | 210 (150 + 60 inherited) | Candidate. `pending-human-review`, no activation date. |

Source of the candidates: `src/content/word-packs/arena-draft.ts` (150 original MIT rows, five categories,
ten entries per category and difficulty). Editorial status: [editorial-review-v2.md](editorial-review-v2.md)
(AI-assisted only) and [human-review-checklist-v2.md](human-review-checklist-v2.md) (open).

## How a pack becomes live

`src/content/pack-registry.ts` is the single policy. A pack serves production traffic only when
`approval === "approved"` and its `activationUTC` (00:00:00.000Z) has passed. The Daily pack for a day is the
approved pack with the latest activation at or before that day, so a past day never changes pack.

- Cycles: each pack permutes its own words per cycle starting at its activation date (`cycleEpoch`).
  daily-v2 has 150 words and 5 per day, so one 30-day cycle. Public challenge numbers keep counting from
  `2026-01-01` across packs.
- Sessions and results keep the `contentVersion` they were created with. Resuming a session is allowed only
  when its version equals the pack resolved for its UTC date. `DailyAttempt` rows, XP and history are not touched.
- `ContentPackWordRepository` returns no words for a pack that is not servable. The daily-v2 module is loaded
  lazily, so unapproved text is not even imported on the live path. Guest imports of a `daily-v2` record fail
  closed until the pack is live.
- Classic and Quick Rush resolve practice-v2 at the server. Guest actions use POST /api/practice
  with an authenticated, encrypted continuation in tab storage. The server returns the active
  clue and mask, then reveals answers in round results. Guest records stay local and earn no XP.
  Signed-in games use /api/play and persist the original contentVersion through completion.
  Open fixture games can finish across activation. A preview does not change the default build.
  Quick Rush shuffles without replacement. Classic draws three easy, four medium and three
  hard words without replacement per game. A new seed can repeat an earlier game's words.

## Isolated local preview

For verification only, and only with `WORDX_ENVIRONMENT=local` or `test`:

```
WORDX_CONTENT_PREVIEW=daily-v2,practice-v2
WORDX_CONTENT_PREVIEW_FROM=2026-06-01   # UTC date key from which the candidate replaces the live pack
```

`readServerEnvironment` throws in `preview`, `staging` and `production`, and accepts only unapproved versions.
Never set these variables in a deployment.

## Verification

`npm run content:validate` (schema, daily-v1 hash, unscheduled candidates) and `npm test` cover: 150 balanced
entries per locale, no collision with inherited answers, every word exactly once per 30-day cycle, independence
from input order, UTC midnight, difficulty mix (50/50/50 per cycle), the 25 second Daily timer limits, the
210-word practice coverage and Classic difficulty curve, v1 session compatibility across the pack boundary, and
the production gate. Text rules: NFC, Turkish dotted/dotless I, no aliases.

## Activating later

Follow the activation section of the human review checklist. Add a new pack version rather than editing an
existing one, and never derive old answers from a newly shuffled pool.
