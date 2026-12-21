# WordX editorial candidates

The active Classic and Quick Rush fixture list still has 12 entries per locale. Daily v1 remains immutable at 60 entries per locale and five words per UTC day, a 12-day permutation cycle.

The MIT-licensed candidate in `src/content/word-packs/arena-draft.ts` has 150 original AI-authored entries in each language. Each of the five categories has ten entries per difficulty. The candidate practice pool combines those 150 entries with 60 existing WordX v1 entries in each language. The modes intentionally share vocabulary. All candidates are inactive. No human review or activation date has been recorded.

Run `npm run content:validate` and `npm test`. The simulation uses a separate configuration to check all 30 five-word days, input order independence, UTC midnight, replay and practice coverage. A cycle boundary may repeat a word from the prior cycle. The public corpus makes lookup possible.

Before release, a native editor for each language should resolve ambiguous clues, category drift, regional spelling and difficulty. No aliases are accepted. Keep the NFC and locale-specific uppercase rules, including Turkish dotted and dotless I. Record any future aliases explicitly with tests for collisions.

Publish approved rows as a separate immutable version with a new UTC epoch. Resolve the pack by challenge date, keep old results and sessions bound to their original versions, and test the cutoff before switching live loaders. Never replace v1 data or derive old answers from a newly shuffled pool.
