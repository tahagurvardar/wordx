# Editorial review log: daily-v2 / practice-v2 candidates

**Reviewer type: AI-assisted (Claude), 2026-12-22. This is not native human editorial approval.**
No Turkish or English editor has signed these rows off. The packs stay `pending-human-review` and
unscheduled until a person completes [human-review-checklist-v2.md](human-review-checklist-v2.md).

Scope: all 150 bilingual rows of `src/content/word-packs/arena-draft.ts` (stable ids 101-130, 201-230,
301-330, 401-430, 501-530), and a read-only pass over the 120 inherited `daily-v1` entries.

## Method

Each row was read in both locales for: single-word answer, Turkish TDK spelling, dotted/dotless I,
English grammar and spelling variant, answer/clue agreement across locales, synonym and homonym
ambiguity, clue leakage, and category fit. Mechanical checks (Zod schema, NFC, duplicate answers and
clues, clue-stem leakage, 5 categories x 3 difficulties x 10 rows) run in `npm run content:validate`
and `npm test`. Automated checks cannot judge register, cultural fit or true difficulty.

## Corrections (32 rows)

| Row | Before (EN / TR) | After (EN / TR) | Reason |
| --- | --- | --- | --- |
| 109 | rabbit / tavşan | same | TR clue called a rabbit "kemirgen benzeri"; rabbits are lagomorphs. New clue on ears, tail and burrow. |
| 110 | elephant / fil | same | EN clue was ungrammatical ("mammal uses its nose as a hose"). |
| 114 | dolphin / yunus | same | TR clue ("sürü hâlinde, ıslık") also fit other cetaceans; now stresses play and bow-riding. |
| 116 | peacock / tavus | butterfly / kelebek | "tavus" is incomplete and TDK writes "tavus kuşu" as two words, so there is no single-word answer. Concept replaced. |
| 118, 121, 520, 523, 120 | British spellings and "above its back" | US spellings (mollusk, swiveling, artifacts, travelers) | Match inherited daily-v1 US English; fixed camel clue wording. |
| 127 | mantis / peygamberdevesi | stork / leylek | TDK writes "peygamber devesi" and "deve kuşu" (the first replacement tried) as two words. Concept replaced. |
| 128 | cuckoo / guguk | lobster / ıstakoz | TDK gives the bird sense of "guguk" only as a pointer to "guguk kuşu". Concept replaced. |
| 130 | sturgeon / mersin | salmon / somon | "mersin" is also a city; the old clue mixed the two. Concept replaced. |
| 206 | bed / yatak | same | TR clue mixed in the riverbed sense; one meaning only. |
| 213 | kettle / çaydanlık | same | TR clue now describes the kettle, not the tea set. |
| 216 | pencil / kalem | same | "kalem" also means pen; clue now stresses sharpening and erasing. |
| 227 | pestle / tokmak | pestle / havaneli | "tokmak" mostly means mallet or knocker. |
| 228 | saucer / nihale | tray / tepsi | "nihale" is a trivet, not a saucer; "fincan tabağı" is two words. |
| 229 | doormat / paspas | mop / paspas | "paspas" most often means a mop in Turkish. |
| 305 | sugar / şeker | same | TR clue was circular ("küplerin ana maddesi"). |
| 319 | yogurt / yoğurt | same | TR clue overlapped the cheese clue ("süt mayalanarak"). |
| 321 | saffron / safran | same | Unnatural "tepecik"; now "teller". |
| 326 | molasses / pekmez | jam / reçel | Molasses and pekmez are different products. |
| 329 | nutmeg / muskat | cardamom / kakule | "muskat" also names the muscat grape; "hindistancevizi" means coconut. |
| 401 | sun / güneş | same | TR clue was ambiguous about what orbits what; EN "planetary system" now "solar system". |
| 415 | thunder / şimşek | lightning / şimşek | Answers did not match across locales. |
| 420 | eclipse / tutulma | same | Awkward TR clue grammar. |
| 505 | boat / kayık | rowboat / kayık | "boat" would also be answered "tekne". |
| 509 | school / okul | taxi / taksi | Category drift: a school is not Travel. |
| 514 | airport / havalimanı | helicopter / helikopter | TDK allows both "havalimanı" and "havaalanı"; no aliases are accepted. |
| 515 | harbor / liman | sail / yelken | US "harbor" against "harbour", and "port". |
| 517 | station / istasyon | same | Clue gave away neighbouring answers "platform" / "peron". |
| 527 | itinerary / rota | parachute / paraşüt | An itinerary is not a route; "güzergâh" is a synonym of "rota". |

## Dictionary check (second AI pass, 2026-12-22)

All 150 Turkish answers were looked up in the TDK dictionary (`sozluk.gov.tr/gts`). The first run found
`tavuskuşu` (116) and `devekuşu` (127), both introduced by the first pass, to have no headword. After the
replacements above every answer has one. `somon`, `tirbuşon`, `termostat`, `krater`, `gayzer`, `feribot` and
`viyadük` are headwords that TDK defines only by pointing to a synonym or longer form; an editor should
decide whether to keep them. A headword match does not prove that a clue fits.

## Remaining risks the AI review could not close

- Single-answer ambiguity remains for a few common words with accepted synonyms: `salatalık` (also
  `hıyar`), `kalem` (pen), `yatak` (bed or mattress), `çaydanlık` (kettle or teapot), `kayık`/`tekne`.
- Difficulty labels follow the id blocks (x01-x10 easy, x11-x20 medium, x21-x30 hard). Some replaced
  words ("tray", "mop", "jam") are not intrinsically hard. Rebalancing needs player data or an editor.
- Clues for rows that were not changed read as accurate but may sound stiff to a native speaker.
- Cross-answer hints exist (for example the cow clue mentions milk, the answer of row 302).

## Inherited daily-v1 (observations only, nothing modified)

`daily-v1` is immutable (sha256 pinned in `src/content/pack-registry.test.ts` and `npm run content:validate`).

- TR `rüzgar` is written without the circumflex; TDK form is `rüzgâr`. Guesses typed with `â` are judged by the
  existing normalisation; leave as is, because changing it would alter old results.
- Difficulty tiers are by list position (20/20/20), so short everyday words such as `denge` / `balance`
  sit in "hard". TR `sürdürülebilirlik` (17 letters) is long for the 25 second Daily timer.
- Category labels are lower-case and unpaired between locales. EN uses US spelling.
- No factual errors or answer-in-clue leaks found.

## Second review of bilingual clues

The 22 December 2026 Codex pass reviewed the candidate pairs. Rows 102, 109, 116 and 215
now use more natural wording, and 325 avoids an incorrect suffix. Row 424 describes the
moving snow itself. Rows 503 and 524 follow US spelling. Row 517 distinguishes a station
building from the platform in 523. Answer keys and daily-v1 remain unchanged.
Editors should also weigh valiz versus bavul (512), tram versus streetcar (518) and the
overlap between a lake and a pond (406). This pass is AI-assisted.

## Duplicates

Draft answers were checked against all 60 inherited entries per locale and against each other: no
duplicates by normalised answer or clue. `fixtures-v1` (the 12-word live practice list) overlaps with
`kalem` and `köprü`, which is harmless because practice-v2 replaces it as a whole.
