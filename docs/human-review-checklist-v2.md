# Human review checklist: daily-v2 and practice-v2

Status: **not started.** No row has native human approval. Do not set an activation date before every
box below is checked by a named reviewer for each locale.

Reviewers (fill in): Turkish editor ______  English editor ______  Date ______

## Per row (all 150 ids, both locales; sheet = `arena-draft.ts`)

- [ ] The answer is one valid word in the standard dictionary (TDK for Turkish, a major dictionary for English).
- [ ] No common synonym or regional variant would be a fair correct guess (no aliases are accepted).
- [ ] The clue defines this answer only, is not circular and does not contain the answer or its stem.
- [ ] Turkish: spelling, circumflex use, ı/İ and i/I, case suffixes and apostrophes are correct.
- [ ] English: US spelling, grammar and punctuation are correct.
- [ ] The TR and EN rows describe the same concept at a comparable difficulty.
- [ ] The category label fits (Animals, Home, Food, Nature, Travel).
- [ ] The difficulty tier (easy x01-x10, medium x11-x20, hard x21-x30) feels right to a player.
- [ ] Nothing offensive, culturally narrow, medical or legal advice.

## Pack level

- [ ] Rows listed in `editorial-review-v2.md` as corrected were re-read in context.
- [ ] Remaining-risk words (`salatalık`, `kalem`, `yatak`, `çaydanlık`, `kayık`) were judged accept or replace.
- [ ] Inherited daily-v1 observations (rüzgâr spelling, long `sürdürülebilirlik`) were triaged for a future pack.
- [ ] Check rows 406, 512 and 518 for alternatives. Resolve the seven TDK cross-references listed in the review.
- [ ] Licence: all rows are original MIT-licensed text (no third-party word lists copied).
- [ ] Reviewer names and dates recorded in `docs/content-v2.md`.

## Activation (engineering, after approval)

1. In `src/content/pack-registry.ts` set `approval: "approved"` and `activationUTC` (00:00:00.000Z, a future date) for
   `daily-v2`, and independently for `practice-v2` once approved. Update the candidate-status assertions to pin each signed-off date and verify the preceding UTC instant.
2. `npm run content:validate`, `npm test`, `npm run test:integration`.
3. Local preview of the exact date boundary (see `docs/content-v2.md`).
4. Release through the normal gate. Never edit `daily-v1`.
