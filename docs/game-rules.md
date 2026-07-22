# Original WordX Game Rules

These are original WordX rules. They are not derived from the question sequence, scoring system, presentation, or complete gameplay flow of an existing television programme or commercial word game. All numeric values live in `src/config/game.ts`; this document describes behavior, not scattered implementation constants.

## Classic

Classic contains 10 rounds. Each round presents one clue for one active word, and a word cannot repeat within the session. Word lengths vary, and difficulty increases non-linearly so the experience is not a simple easiest-to-hardest ladder. A configurable timer applies to each round.

The selected language and session seed deterministically choose the round order. The same language and seed reproduce the same game. A completed session can replay its seed or create a new one.

The base score is an integer derived from word length and difficulty. Revealed letters and incorrect guesses reduce the available score. Remaining time adds a bounded bonus, while consecutive correct answers build a bounded combo bonus. A round and session score can never be negative.

## Quick Rush

Quick Rush has one authoritative 60-second session deadline. Its seeded locale-specific fixture order never repeats a normalized answer. Correct answers award the bounded length/difficulty base plus a speed bonus capped at 200 points, then advance automatically. A valid wrong answer keeps the word active and subtracts two seconds. Skip resolves the word, reveals it during the controlled transition, subtracts one second, and advances. Invalid input has no gameplay penalty.

The timer continues through word transitions. If it expires, the active word is recorded as timed out and the session completes once. If all 12 currently available locale fixtures are resolved first, the session completes with “all available words completed” and never recycles a word. Quick Rush does not use Classic combo, Reveal, Freeze, or Risk Answer.

Quick Rush accuracy is correct answers divided by all valid answer submissions: correct answers plus valid incorrect attempts. Skips are recorded separately and are not answer submissions; a zero-submission session reports 0% safely.

## Strategic mechanics

1. **Reveal:** Reveals one deterministic hidden letter. The same seed and round state always reveal the same next letter. Every reveal reduces that round's maximum score, up to a cap.
2. **Freeze:** Pauses the Classic round timer for five seconds. It is available once per Classic game.
3. **Risk Answer:** Locks the round against further reveals and submits one guess for a score multiplier. A correct answer multiplies the bounded subtotal; a wrong Risk Answer ends the round immediately with zero round points.

Risk Answer requires explicit confirmation. Normal incorrect guesses apply their configured penalty but leave the round active while time remains. A timeout or failed Risk Answer resets the combo; a correct resolved round increases it up to the configured cap.

## Answer rules

MVP answers are single words. Surrounding whitespace is ignored; internal spaces and punctuation are rejected. Comparison uses NFC Unicode normalization and language-specific case handling. The player sees the authored display form, while comparison uses a separate normalized form.

## Scoring invariants

- Every score is an integer.
- Base scores, penalties, time bonus, combo bonus, and multiplier are centralized configuration.
- Penalties never take the subtotal below zero.
- Time, combo, reveal, and incorrect-guess effects are capped.
- A normal correct answer uses a 1× multiplier; a configured correct Risk Answer uses the risk multiplier; any incorrect answer earns zero for the round.

## Current availability

Classic and Quick Rush are playable for guests and signed-in players. A signed-in completed session is checked against its seeded word sequence and recomputed scoring inputs before persistence; interrupted sessions never enter history. Replaying a seed becomes a new result only after a genuinely new completion.
# Daily Challenge

- The server selects the same five words for each locale and UTC date.
- Each round lasts exactly 25 seconds according to the server clock.
- One Reveal is available across the entire five-round challenge.
- Wrong valid guesses keep the round active and reduce the available score through the normal incorrect-guess penalty.
- Correct rounds use the shared base, time, and combo scoring rules. Daily has no Freeze, Risk Answer, or Skip.
- A guest browser records at most one official completion per locale/day on a best-effort local basis. A signed-in account is constrained to one official completion per UTC date, locale, and challenge version across devices. Practice never changes official history or streaks.
- Answers appear only after a round resolves. Refreshing restores a valid same-day signed session.

Explicitly imported guest Daily results are marked `GUEST_IMPORT`; they support private history but are not tamper-proof. Existing server records always win a conflict.
