# WordX Product Requirements

## Phase 4C operational policy

Accounts remain optional. Email verification is encouraged but does not gate sign-in, private gameplay persistence, export, or deletion. Password-reset responses are generic, successful resets revoke existing sessions, and users sign in again. Transactional email is single-purpose and bilingual; marketing, tracking pixels, contact lists, and behavioral analytics remain out of scope.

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

- [x] One descriptive `h1` per route/state and logical heading order
- [x] Every Classic control reachable and operable by keyboard
- [x] Visible focus indicator with sufficient contrast
- [x] Accessible names for controls and progress
- [x] Controlled screen-reader status regions for timer thresholds, score, combo, and results
- [x] Reduced-motion preference respected
- [x] Serious/critical automated accessibility scan passes in the tested flow
- [x] Touch targets approximately 44×44 CSS pixels or larger
- [x] Page and localized content language identified
- [x] Errors explained in text and associated with the answer input
- [x] Destructive account confirmation uses a keyboard-contained modal and restores focus on cancellation
- [x] Password reauthentication errors are associated with the confirmation input
- [x] Level progress exposes native progress semantics and achievement status is textual as well as visual

Classic announces 10 seconds, 5 seconds, and expiry. Quick Rush announces 30 seconds, 10 seconds, 5 seconds, and expiry. Neither timer announces every visual tick. Escape cancels only pending Risk confirmation. Masked-answer status never exposes unresolved answers. Quick Rush announces correct and skipped answers during its controlled transition and moves focus to the final heading on completion.

## MVP non-goals

Authentication, accounts, progression, Daily Challenge, multiplayer, admin UI, payments, ads, analytics, Redis, WebSockets, external AI APIs, production deployment, and a database requirement at render time are excluded from the MVP foundation.

## Phase 2 result and limitations

A guest can complete and replay deterministic, keyboard-accessible Classic and Quick Rush sessions in either locale. Quick Rush supports deadline expiry and finite fixture-pool completion, with statistics derived only from local results. Recovery is same-tab only and intentionally mode-specific and versioned. Database persistence, accounts, progression, Daily Challenge, admin tools, multiplayer, analytics, payments, and deployment remain outside Phase 2.

## Phase 4A account requirements

Accounts are optional: all three modes remain guest-playable. Signed-in players receive private cross-device completed-game history, real aggregates, preferred locale, and PostgreSQL-authoritative Daily completion/streaks. Authentication is email/password without social providers, verification delivery, reset delivery, or public profiles. Guest Daily import requires explicit confirmation, preserves server attempts and local records, and remains labeled as untrusted. Account controls and filters must be keyboard accessible, localized, and responsive at 320px.

## Phase 4B privacy and progression requirements

The authenticated owner can download a versioned JSON export that excludes every password, credential, token, cookie, secret, and internal log. Permanent deletion requires a valid session, current-password reauthentication, explicit confirmation, and one deliberate final action; database cascades remove all owned authentication, gameplay, import, XP, and achievement data without retaining a hidden copy. Security shows only safe stored session metadata and supports owned-session, all-other-session, and current-session revocation.

Progression is private, optional, and has no gameplay, access, ranking, or difficulty effect. XP and achievements derive only from server-verified authenticated Classic/Quick Rush completions and official Daily `SERVER_PLAY`; `GUEST_IMPORT`, Practice, local-only, incomplete, client-claimed, and foreign-owned sources are excluded. The ledger is authoritative and rebuildable. This phase does not claim GDPR certification or other legal certification.
