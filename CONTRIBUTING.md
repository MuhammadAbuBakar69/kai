# Contributing to KAI

Thanks for helping. KAI drives real desktops, so a careless change can click the wrong
button on someone's machine. These rules exist for that reason.

## Getting started

```bash
git clone https://github.com/MuhammadAbuBakar69/kai.git
cd kai
npm ci
npm test          # must be green before you push
npm start
```

Node.js 22.13+ is required. `npm test` needs no network and no API key: the pinned upstream
fixture is fetched once (`npm run test:fixtures`).

## Ground rules

1. **Never widen the action allowlist without a security review.** `actions` in
   `app/commands.js` is the boundary between a model and the operating system.
2. **Never execute model output directly.** It is a proposal; `validate()` decides.
3. **No secrets in code, tests, logs or fixtures.** Keys come from `safeStorage` or the
   environment.
4. **No fake implementations.** A button that does nothing is worse than a missing feature.
5. **Do not delete upstream attribution.** `LICENSE`, `LICENSE_AND_ATTRIBUTION.md` and the
   upstream URLs in `scripts/reference-data.js` stay as they are.
6. **No cosmetic-only commits.** Each commit should leave the project genuinely better.

## Tests

- New behaviour needs a test that fails without the change.
- Security-relevant tests should be mutation-checked: break the guard, watch the test fail,
  then restore.
- Never assert against the live network or a real key.

## Code style

- CommonJS, two-space indent, `const` by default.
- Comments explain *why*, not *what*.
- Errors shown to people are plain sentences; raw provider text never reaches the UI.
- Keep modules small and single-purpose, matching the existing layout.

## Commits

```
type(scope): short imperative summary

Why the change was needed and what it does. Mention the test count if it changes.
```

Types: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `chore`, `security`.

## Pull requests

Include: what changed, why, how it was verified, and anything left unverified. If you could
not test on Windows or macOS, say so plainly; that is normal and useful.

## Reporting security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).
