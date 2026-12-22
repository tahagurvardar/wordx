# Lexical Arena — WordX v2 design system

Lexical Arena pairs editorial typography (serif clues and headlines) with precise, arcade-style game instruments (a mono HUD, letter tiles, mode accents). It is original to WordX. The study of other products was limited to principles: a daily hub with honest status, personal statistics that are never invented, distinct modes, and native-language ergonomics. No layouts, assets, names or clues were copied.

## Tokens

Tokens live in `src/app/globals.css` on `:root`. Arena dark is the default. Paper light is used when the player selects it, or follows the device in "Match my device" mode. Preferences are stored in `localStorage` (`wordx:preferences:v1`) and applied before first paint by `PREFERENCES_BOOT_SCRIPT` (`src/lib/preferences.ts`).

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#10151D` midnight ink | `#F4EFE4` warm off-white | Page |
| `--surface` / `--surface-raised` | `#1A222E` / `#222C3A` | `#FFFDF8` / `#ECE5D7` | Cards, HUD, fields |
| `--text` / `--muted` | `#F4EFE4` / `#A9B1BD` | `#10151D` / `#4F5866` | Body and secondary text |
| `--lime-text` (Classic, brand) | `#B6F54A` | `#3B6100` | Accent used as text |
| `--violet-text` (Quick Rush) | `#A38AFF` | `#5A3FD1` | Accent used as text |
| `--coral-text` (Daily, warnings) | `#FF8B76` | `#A8361F` | Accent used as text |

Bright accent fills (`#B6F54A`, `#A38AFF`, `#FF8B76`) always carry ink text (`#10151D`). Accents are never used as text on white: lime on white measures 1.30:1, so light mode uses the darkened `*-text` values instead.

Measured contrast (WCAG 2.x relative luminance, `.wordx-autopilot/p5-contrast.log`):

| Pair | Ratio |
| --- | ---: |
| Dark text / bg · surface | 15.97 · 13.96 |
| Dark muted / surface · raised | 7.40 · 6.52 |
| Lime · violet · coral text on dark surface | 12.31 · 5.82 · 7.02 |
| Ink on lime · violet · coral buttons | 14.08 · 6.66 · 8.03 |
| Light text / bg | 15.97 |
| Light muted / surface · raised | 7.07 · 5.74 |
| Light lime · violet · coral text | 6.32 · 6.74 · 6.43 |
| White on danger button | 5.14 |

**Type.** Display and clues use a locally available serif stack (Iowan Old Style, Palatino Linotype, Palatino, Book Antiqua, Georgia). The UI uses the platform sans (Segoe UI Variable, system-ui). Numbers use a mono stack with tabular figures. No web fonts are downloaded, which keeps the CSP (`font-src 'self'`) intact and avoids license and cost questions. All of these stacks cover Turkish ı/İ/ş/ğ.

**Scale.** The type steps are `--step--1` to `--step-5`, fluid at the top. Spacing uses a 4 px grid (`--space-1` to `--space-20`), radii are 8/14/22 px, and `--tap` is 48 px. The minimum interactive height is 44 px; the capture script reported no element under 44 px on any screen.

## Mode identity

`[data-mode="classic" | "rush" | "daily"]` sets `--mode`, `--mode-text`, `--mode-soft`, `--mode-line` and the focus ring. Components stay shared, and only the accent and pace copy change:

- **Classic**: lime, calm and tactical. Ten rounds with a progress bar and the Reveal, Freeze and Risk tools.
- **Quick Rush**: violet, continuous pressure. A single countdown, a thin draining meter and a live tally. No progress bar, because the word pool is dynamic.
- **Daily**: coral, one shared challenge per UTC day. It shows official or practice status and the next reset as local time, derived from 00:00 UTC and labelled as such.

Urgency is never shown by color alone. At 10 seconds or less, the timer switches to a warning icon and a "Low time" / "Süre azalıyor" text flag. Freeze shows a snowflake icon and the "Frozen" label. Round outcomes use check and cross icons plus text.

## Components (`src/components/ui`)

| Component | Role |
| --- | --- |
| `Wordmark`, `WordmarkX` | Original "WORD" plus an X built from two strokes (lime over violet) with a coral notch |
| `Icon` | Small original stroke icon set, decorative unless labelled |
| `ModeCard`, `DailyStatus` | Hub and mode-select cards. `DailyStatus` reads real availability (`/api/daily` GET is read-only) and the UTC reset |
| `GameHud`, `Countdown` | Mode, progress, timer and score bar. Sticky on wide screens, static on phones so it never covers the clue when the keyboard opens |
| `LetterTiles` | Tile width adapts to word length (`--n`); hidden letters are empty, never placeholders that hint at the answer |
| `FirstGameTip` | One dismissible inline hint per mode. No modal |
| `ResultHero`, `StatGrid`, `RoundReview` | Results: score, local-best comparison, breakdown and round review |
| `PracticePanel` | Guest practice summary from local history only, labelled unverified |

## Honesty rules enforced in the UI

- Guest statistics come only from `wordx:practice-history:v1` (max 50 records, schema-validated) and the existing local Daily streak. Both are labelled "Local practice · unverified" and can be cleared from Progress, with an explicit two-step confirmation.
- Empty devices show an empty state. The UI never shows invented scores, streaks or activity.
- "New local best" and "Your local best" compare only against earlier local results for the same mode and language. Signed-in games show "Server-verified" and do not write to local history.
- Durations on mode cards come from `GAME_CONFIG`, not estimates.

## Motion and accessibility

Tile float, tile reveal and timer pulse are disabled under `prefers-reduced-motion` (when Motion is "Match my device") or when the player chooses "Reduce motion". Focus rings are 3 px in the mode accent. Answer fields are 56 px high, set `lang`, `autocapitalize=none`, `autocorrect=off` and `enterkeyhint=send` for Turkish mobile keyboards, and the viewport uses `interactive-widget=resizes-content`.

## Scoped out of v2

- **Focus Practice** (untimed, category-selectable guest mode): deferred. It would add a fourth rule set on the 12-word guest fixture pool, and the expanded pools in Phase 3 are not yet activated. It remains a follow-up, not a shipped feature.
- **PWA/offline**: not added. Server modes (Daily, signed-in play) cannot honestly work offline, and caching them risks serving stale Daily content.
- **Share text, leaderboards, public profiles**: not part of v2.
