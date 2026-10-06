# Portfolio screenshots

These four PNGs show actual guest pages from a local production build, without
accounts or a database:

| File                     | State                                                  |
| ------------------------ | ------------------------------------------------------ |
| `landing-en.png`         | English landing page                                   |
| `classic-en.png`         | Classic gameplay, `portfolio-v1` seed, revealed letter |
| `quick-rush-en.png`      | Quick Rush gameplay, `portfolio-v1` seed               |
| `daily-challenge-en.png` | Official Daily Challenge for the server's UTC date     |

All images use a 1440×900 viewport. The gameplay clock is paused after loading
for stable screenshots; game rules, DOM, and API responses are not replaced.
The Daily Challenge uses actual date-based content, so its puzzle changes across
UTC dates. No synthetic account is presented as a real user.

## Reproduce

Use the supported Node 22 runtime, npm, and installed Chrome. Run `npm ci`, then
build with `WORDX_ENVIRONMENT=local` and `WORDX_PUBLIC_ACCOUNTS_ENABLED=false` using
`npm run build`. Run `node scripts/capture-portfolio.mjs`.

The tool uses the installed Playwright package, or an external package supplied
through `PORTFOLIO_PLAYWRIGHT_MODULE`. It starts its own loopback production
server on port 3142, refuses an occupied port, and closes the server and browser
after capture. It checks console errors, overflow, and visible privacy markers.

`capture-manifest.json` records provenance, dimensions, and SHA-256 hashes.
No trace, video, browser profile, or account data belongs in this directory.
Account/history/achievement captures are omitted because accounts are disabled
on the current public staging deployment.
