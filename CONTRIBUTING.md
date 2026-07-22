# Contributing to WordX

## Development workflow

1. Create a focused branch from `main`.
2. Install with `npm ci`.
3. Keep gameplay rules and numeric values in the domain and configuration layers, not React components.
4. Add both Turkish and English dictionary entries for user-facing copy.
5. Add or update deterministic tests with every behavior change.
6. Run the full local checks before opening a pull request.

```bash
npm run lint
npm run typecheck
npm test
npm run prisma:validate
npm run build
```

## Content standards

Submit only original, unambiguous clues and appropriate single-word answers. Do not copy commercial question banks. Turkish text must preserve dotted and dotless I correctly. See [docs/content-guidelines.md](docs/content-guidelines.md).

## Commit and pull request scope

Use concise imperative commit messages and keep unrelated changes separate. Pull requests should explain the user-visible result, rule/config changes, and validation performed.
