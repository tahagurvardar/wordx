# WordX Product Requirements

## Product intent

WordX is an original, guest-first Turkish and English word puzzle for people who enjoy short clue-solving sessions, tactical decisions, and readable scoring. The initial audience is mobile and desktop players aged 13+ who can comfortably read in either supported language. The working name and both taglines are centralized so the product can be renamed cleanly.

## Experience and modes

- **Language:** Complete server-rendered Turkish and English entry points; answer comparison follows the selected language rather than browser casing defaults.
- **Guest first:** Play must not require registration. Future accounts may sync progression, preferences, streaks, and history without removing guest play.
- **Classic:** Ten rounds, mixed lengths and non-linear difficulty, with Reveal, Freeze, and Risk Answer decisions.
- **Quick Rush:** A sixty-second session focused on throughput, with small bounded costs for wrong answers and skips.
- **Daily Challenge (future):** One seeded, published challenge per locale and date with comparable rules.
- **Admin content system (future):** Draft, review, publish, archive, report, and audit workflows for original clues.
- **Multiplayer (future):** Fair seeded sessions after the single-player rules and anti-abuse model are proven.

## Accessibility and responsive behavior

The interface must remain usable at 320 CSS pixels, reflow without horizontal scrolling, and support touch, pointer, and keyboard input. Text must meet WCAG AA contrast targets. Meaning cannot rely on color alone. Focus is visible; motion is subtle and removed when requested. Future timers and score changes use polite live regions, while urgent round-end changes are announced without repeatedly interrupting players.

### Accessibility checklist

- [ ] One descriptive `h1` per route and logical heading order
- [ ] Every control reachable and operable by keyboard
- [ ] Visible focus indicator with sufficient contrast
- [ ] Accessible names for icon-only actions
- [ ] Screen-reader status regions for timer, score, and result changes
- [ ] Reduced-motion preference respected
- [ ] Color contrast checked in dark and light modes
- [ ] Touch targets approximately 44×44 CSS pixels or larger
- [ ] Page and localized content language identified
- [ ] Errors explained in text and associated with their inputs

## MVP non-goals

Authentication, accounts, progression, Daily Challenge, multiplayer, admin UI, payments, ads, analytics, Redis, WebSockets, external AI APIs, production deployment, and a database requirement at render time are excluded from the MVP foundation.

## Success criteria

Phase 0 succeeds when all six localized routes render responsively, core rules are pure and tested, both locales normalize correctly, fixtures validate without a database, Prisma describes future persistence, CI needs no secret, and lint, type-check, tests, schema validation, and production build pass. The playable MVP succeeds later when a guest can complete a keyboard-accessible Classic session with deterministic words and explain every score component.
