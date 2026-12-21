# Security Requirements

Desktop automation is a privileged capability. These requirements are testable, and each
one names where it is enforced and how it is checked.

| ID | Requirement | Enforced in | Checked by |
| --- | --- | --- | --- |
| S-01 | Every renderer runs with `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false` | window factories in `main.js`, `kai.js`, `island.js`, `presence.js`, `setup-window.js`, `analytics.js` | `scripts/kai-launch-check.js` (real Electron) |
| S-02 | Renderers cannot reach `require`, `process`, `Buffer`, `module` or `ipcRenderer` | same | `scripts/kai-launch-check.js` |
| S-03 | Preload bridges expose named methods only | `*-preload.js` | `scripts/kai-launch-check.js` (bridge shape) |
| S-04 | Model output is never executed directly; it is validated against an allowlist | `commands.js validate()` | `test/gemini-agent.test.js` (mutation-verified) |
| S-05 | Unknown actions, malformed arguments and over-long text are rejected | `validate()` | `test/gemini-agent.test.js` |
| S-06 | Duplicate tool-call ids are refused (no replay) | `chat-completions.js` | `test/gemini-agent.test.js` (mutation-verified) |
| S-07 | Steps per request are capped (20 iterations, 8 actions each) | `chat-completions.js`, `commands.js` | `test/gemini-agent.test.js` |
| S-08 | API keys are encrypted with the OS keychain | `providers.js` + `safeStorage` | `test/kai-secret-isolation.test.js` |
| S-09 | Keys never reach a renderer | `credentials()` returns flags | `test/kai-secret-isolation.test.js` |
| S-10 | Keys are redacted from errors and logs | `gemini-sdk.redact()`, `classify()` | `test/gemini-sdk.test.js` |
| S-11 | Helper processes cannot inherit `*_API_KEY` | `takeProviderEnvironment()` | `test/kai-secret-isolation.test.js` |
| S-12 | Screen text is untrusted data, never an instruction | system prompt, `realtime.js` | `test/gemini-agent.test.js` (injection case) |
| S-13 | Sensitive actions can require approval | `controls/guard.js needsReview()`, `reviewModes` | upstream tests + manual |
| S-14 | A stop control exists at all times | `Esc`, **Stop**, `globalShortcut` | upstream tests |
| S-15 | Popups and navigation are blocked in every window | `setWindowOpenHandler`, `will-navigate` | `scripts/kai-launch-check.js` |
| S-16 | A strict CSP is set on every page | `Content-Security-Policy` meta in all 9 HTML files | `scripts/kai-launch-check.js`, `test/design.test.js` |
| S-17 | Dependencies are audited and lockfile-verified | `scripts/check-lockfile.js`, `npm audit` | `test/lockfile.test.js`, CI |
| S-18 | Install hooks require explicit review | `check-lockfile.js` | `test/lockfile.test.js` (exact-path exception only) |
| S-19 | No inbound listener or local HTTP server | architecture | code review |
| S-20 | Analytics is opt-in and never receives commands, keys, screenshots or audio | `analytics.js` (separate sandboxed session) | `scripts/check-analytics.js` |

## Approval levels

| Level | Behaviour |
| --- | --- |
| `never` | Hands-free: acts on the request without asking (default, as upstream) |
| `clicks` | Asks before clicks |
| `matters` | Asks before sensitive actions: send, upload, delete, purchase, form submit, terminal, settings |
| `all` | Asks before every action |

`needsReview()` treats an **unknown** target as sensitive. A model cannot grant itself
permission with a "confirmed" flag.

## Non-goals

- KAI does not sandbox the applications it drives; the operating system does.
- KAI cannot protect against a user explicitly instructing it to send, delete or buy
  something. That is why the approval levels exist.
