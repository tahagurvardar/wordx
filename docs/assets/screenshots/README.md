# Portfolio screenshots (v2 · Lexical Arena)

Every PNG here is an unedited capture of the real guest interface from a local production build, with accounts disabled and no database:

| File | State |
| --- | --- |
| `hub-en-desktop.png` / `hub-tr-desktop.png` | Hub on an empty guest device, with live Daily status and UTC-derived reset |
| `classic-en-desktop.png` | Classic round 3 after one Reveal (`portfolio-v2` seed) |
| `quick-rush-en-desktop.png` | Quick Rush after three correct answers |
| `daily-en-desktop.png` | Official Daily for the server's UTC date, round 1 |
| `classic-result-en-desktop.png` | Completed Classic (full page) |
| `daily-result-tr-desktop.png` | Completed official Daily in Turkish |
| `classic-tr-mobile.png` / `hub-tr-mobile.png` | Phone (390×844 @2x) in Turkish |
| `hub-en-light.png` | Hub in the Paper light theme |

`../cover.png` is a composed cover. It frames `hub-en-desktop.png` and `classic-tr-mobile.png` next to a title and is not an app screen.

## How the states were reached

Gameplay is typed through the UI with correct answers from the seeded selection. For guest Classic and Quick Rush, a fake browser clock advances a few seconds between answers so that timing statistics are plausible. Daily runs in real time because its deadlines are server-clocked, and the capture never advances them. Scoring, timers, API responses and the DOM are the product's own. First-game tips are dismissed, and the theme is set through the normal preference key.

## Reproduce

Use Node 22 and `npm ci`. Build with `WORDX_ENVIRONMENT=local` and `WORDX_PUBLIC_ACCOUNTS_ENABLED=false` (`npm run build`), then run `npx tsx scripts/capture-portfolio.ts`. The tool starts its own loopback server on port 3142, refuses an occupied port, and fails on console errors, horizontal overflow or any email/path-like text. It writes `capture-manifest.json` with the commit, viewport, scale, theme, seed, state and SHA-256 for each image.

Daily captures use the real UTC date, so their puzzle changes between captures. No account, email, private history or synthetic user appears in any image.
