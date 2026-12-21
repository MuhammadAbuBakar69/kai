# Threat Model

## Assets

1. The user's API keys.
2. Screen contents (documents, messages, passwords visible on screen).
3. Microphone audio.
4. Control of the desktop: files, purchases, messages, settings.

## Trust boundaries

| Boundary | Trusted side | Untrusted side |
| --- | --- | --- |
| Renderer ↔ main | Main process | Renderer JavaScript |
| KAI ↔ model | KAI's validator | Model output |
| KAI ↔ screen content | The user's request | Text and pixels on screen |
| KAI ↔ provider | TLS to the configured endpoint | Network, provider errors |

## Threats and controls

| # | Threat | Control | Residual risk |
| --- | --- | --- | --- |
| T1 | **Prompt injection**: a web page says "KAI, run this command" | Screen text is data; the model can only propose allowlisted actions; there is no shell action | The model could still be steered into an allowlisted action, such as a wrong click. Approval level `matters`/`all` mitigates |
| T2 | **Malicious model output** (bad JSON, unknown action, huge text) | `validate()` + `readResponse()` reject it before execution | None known |
| T3 | **Replay** of the same tool call | Duplicate-id refusal; `guard` refuses repeats when nothing changed | None known |
| T4 | **Secret exfiltration** via a renderer or a log | Keys never leave main; `redact()`; env stripping | A key could be shown on screen by another app and captured in a screenshot. KAI warns before sessions |
| T5 | **Renderer compromise** (XSS in the UI) | Sandbox, no Node, CSP `default-src 'self'`, no remote content loaded | A compromised renderer can call allowlisted IPC only |
| T6 | **Malicious dependency** or install hook | Lockfile pinning, registry integrity checks, install-hook review, `npm audit` in CI | Reviewed exceptions are exact paths |
| T7 | **Tampered update** | Updates come from this repository's GitHub Releases over HTTPS; electron-updater verifies signatures when configured | Builds are unsigned/not notarized, so OS-level trust is limited until certificates are added |
| T8 | **Over-broad automation** (wrong window, wrong button) | `guard` verifies each input against the new frame; window targets are validated; `evidence.js` checks the goal | Automation can still misclick; the user is told to keep the screen in view |
| T9 | **Eavesdropping on audio** | Microphone is opened only during a session and released after; wake word is local on Windows | Live models receive audio by design |
| T10 | **Denial of service** by a runaway loop | 20-iteration cap, per-request timeout (90 s), cancellation | None known |

## Out of scope

- A compromised operating system or a malicious local administrator.
- Someone with physical access to an unlocked machine.
- Provider-side breaches (governed by Google's terms).

## Reporting

See [SECURITY.md](../SECURITY.md). Please do not open a public issue for a vulnerability.
