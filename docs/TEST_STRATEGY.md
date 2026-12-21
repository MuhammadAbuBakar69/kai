# Test Strategy

## Levels

| Level | How | Where |
| --- | --- | --- |
| Unit | `node:test`, no network, no Electron | `test/*.test.js` (94 files) |
| Provider integration | Faked SDK client that mimics `@google/genai`; asserts the exact request shape | `test/gemini-sdk.test.js`, `test/gemini-agent.test.js` |
| Agent safety | Drives the real loop with hostile model output | `test/gemini-agent.test.js` |
| Security | Renderer isolation in real Electron, secret handling, lockfile policy | `scripts/kai-launch-check.js`, `test/kai-secret-isolation.test.js`, `test/lockfile.test.js` |
| Desktop integration | Real Windows/macOS automation against a real desktop | `scripts/check-*.js` (see `TESTING.md`) |
| Release | Installer/zip/dmg produced and verified by CI | `.github/workflows/release.yml` |

## Commands

```bash
npm test                                  # everything (node --test)
node --test test/gemini-sdk.test.js       # one file
npm run test:fixtures                     # refresh the pinned upstream snapshot first
xvfb-run -a node scripts/start.js scripts/kai-launch-check.js --no-sandbox
```

## Mutation checks

Security tests are only worth having if they fail when the guard is removed. Each was
verified by breaking the code deliberately:

| Mutation | Tests that failed |
| --- | --- |
| Remove the action allowlist from `validate()` | 2 (allowlist, prompt injection) |
| Remove the duplicate-id guard | 1 (replay) |
| Return the raw provider error text | 2 (key leakage) |

All three were restored, and the suite returned to green.

## Rules

- A feature is not "done" because its UI exists.
- No test may depend on a real API key or the network.
- A passing build is not proof of production readiness; each claim in the
  [QA report](QA_REPORT.md) names what was actually executed.
