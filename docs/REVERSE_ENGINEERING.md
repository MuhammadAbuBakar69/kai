# Reverse Engineering — Jiwa v0.9.3

Phase 1 audit of the reference repository, performed before any KAI code was written.
Everything below was read from the source, not from its README.

- Reference: `https://github.com/AryaBandhu/jiwa.git`
- Audited commit: `f5d6ffb` ("Release Jiwa v0.9.3 …"), version 0.9.3
- Licence: MIT. Copyright (c) 2026 Aryabandhu and Yashu Developer (Jiwa) and
  (c) 2026 Saad Kamal and Opensky contributors. Jiwa is itself a fork of Opensky.
- Size: 349 tracked files, 9.0 MB working tree, 152 files under `app/`, 36,315 lines of JS,
  93 test files, 979 tests.

## 1. Repository layout

| Path | Contents |
| --- | --- |
| `app/main.js` | 4,620 lines. Entry point: windows, IPC, agent orchestration, settings, permissions, updates |
| `app/controls/` | Platform control readers: `windows.js` (730), `mac.js` (549), `linux.js`, `guard.js` (674) verification of every input, `map.js` control matching, `review.js` approval UI |
| `app/headless/` | CLI runner used by the desktop checks (`cli.js`, `runner.js`, `capture.js`, `approve.js`) |
| `app/*.js` | Feature modules: `gemini.js` (1,410), `gemini-wire.js` (Live protocol), `commands.js` (633, the action vocabulary and `validate()`), `window-control.js` (655), `native.js` (koffi FFI key/mouse), `speech.js`, `wake.js`, `settings.js`, `updates.js`, `permissions.js` |
| `app/*.html` | 9 renderer windows with matching `-preload.js` bridges and CSS |
| `scripts/` | ~70 development and verification scripts (`check-*.js`, `start.js`, `smoke.js`, `verify-package.js`, `verify-update.js`) |
| `test/` | 93 `node:test` files |
| `.github/workflows/release.yml` | Windows + macOS build, upload, verify and publish |
| `packaging/` | macOS entitlements |

## 2. Process architecture

Three processes, strictly separated:

1. **Main** (`app/main.js`) owns every privileged capability: screen capture, input,
   window management, the AI clients, storage and permissions. It creates 9 `BrowserWindow`s.
2. **Renderer** (9 HTML pages) draws UI only. Every window is created with
   `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`,
   `setWindowOpenHandler(() => ({action:"deny"}))` and `will-navigate` prevented.
3. **Preload** bridges expose a *named allowlist* on `window.sky`, for example
   `invoke` accepts only `voice, settings, set, connect, models, permissions, testAccess,
   shortcut, startAtLogin, checkUpdates, openLink, openSetup`. Anything else is dropped
   silently.

macOS control runs in a `node:worker_threads` worker (`app/controls/worker.js`) so a slow
Accessibility call cannot block the UI; it is terminated on abort.

## 3. IPC surface (audited)

Invoke channels in `main.js`: `settings, set, connect, forgetKey, models, account, connector,
onDevice, inspectServer, permissions, testAccess, shortcut, startAtLogin, checkUpdates,
openLink, openSetup, setup, voice, getKey`.
Send channels: `resize, stop, hide, result, audio, command, next, warm, quit`.
Separate namespaces exist for the island (`island:*`), the setup window (`setup:*`) and the
menu (`menu:size`, `menu:choose`). Handlers check `event.sender` before acting on
window-affecting messages (for example `resize` ignores anything not from the bar).

## 4. The agent loop

`app/chat-completions.js` (292 lines) is the core. Per request:

1. Audio → local transcription (Whisper) if the provider does not hear audio itself.
2. Local command match first (`commands.js`), so "open chrome" never costs a model call.
3. Otherwise: capture a frame (`frame()`), send the screenshot plus the request, ask for
   **one** `desktop` tool call, `validate()` the steps, `act()`, then loop with a fresh
   screenshot. Maximum 20 iterations, 8 actions per call.
4. Duplicate tool-call ids are refused (`Paused · Duplicate tool request`), which stops a
   model replaying the same click.

The tool schema is generated from the same constants the validator uses, so the model can
only name actions that exist.

## 5. Safety mechanisms found (and kept)

| Mechanism | Where | What it does |
| --- | --- | --- |
| `validate(steps)` | `commands.js:523` | Rejects unknown actions, bad text, over-long text, too many steps, unsupported window targets |
| Action allowlist | `commands.js:446` | 18 actions: `close_tab`, 6 window ops, 4 file actions, `open, focus, move, click, double_click, right_click, scroll, press, type, label, box, line, copy_region, record, wait` |
| `controls/guard.js` | 674 lines | Verifies each input against the new frame; refuses repeats when the screen did not change; `needsReview()` decides what needs approval |
| Approval levels | `reviewModes = ["matters","all","clicks","never"]` | User-chosen strictness |
| Untrusted content | system prompt in `realtime.js` | Screen text is data; the model is told to act only on the request |
| Secret handling | `providers.js` | `safeStorage` encryption, `takeProviderEnvironment()` strips `*_API_KEY` from the environment inherited by helpers and browsers |
| Redaction | `chat-completions.js:requestFailure()` | Maps errors to plain text; never echoes the raw error |

## 6. Voice pipeline

- Wake: `app/wake.json` grammar + `wake.ps1` uses Windows `System.Speech` for local
  recognition of "hey jiwa"-style phrases (Windows only). `app/wake.js` is the pure matcher.
- Speech in: 20 ms mono PCM16 blocks; `app/speech.js` handles endpointing, loudness and
  continuation heuristics.
- Speech out: `speak.ps1` on Windows, `say` on macOS.
- Live models: `app/gemini-wire.js` speaks the Gemini Live WebSocket protocol directly
  (`BidiGenerateContent`), 16 kHz up, 24 kHz down.

## 7. Platform automation

- **Windows**: `app/controls/windows.js` reads UI Automation through koffi FFI, plus
  PowerShell helpers (`dictate.ps1`, `speak.ps1`, `wake.ps1`) unpacked from the asar.
- **macOS**: `app/controls/mac.js` + worker use the Accessibility API and `CGEvent` through
  koffi; `app/native.js` binds mouse and key events directly (no shell on the input path).
- **Linux** (upstream extra): `linux.js`, `gnome.js`, `wayland.js`, `gnome-portal.py`.

## 8. Packaging and release

`electron-builder` targets NSIS + zip (Windows) and dmg + zip (macOS), with
`afterPack: scripts/verify-package.js`. The GitHub workflow builds on `windows-latest` and
`macos-15-intel`, runs `verify-update.js` against the artefacts, uploads them to a **draft**
release, then a `publish` job re-checks every asset name and size before undrafting. That
"verify before publish" pattern was kept for KAI.

## 9. Risks identified

| Risk | Finding | Decision for KAI |
| --- | --- | --- |
| Gemini used hand-rolled REST/WebSocket | No official SDK, so protocol drift is the project's problem | **Replaced** the text/vision path with `@google/genai` (KAI); Live voice kept on the existing wire |
| Model IDs hardcoded (`gemini-4-neon`, `gemini-4-live`) | A retired model breaks the app until a release | **Added** live discovery via `models.list`; the ID stays user-editable |
| Provider errors leak raw text | `requestFailure` covers fetch errors only | **Added** `classify()` + `redact()` in the SDK layer |
| Wake grammar Windows-only | `wake.ps1` needs `System.Speech` | Documented, not changed (see QA report) |
| Two brand layers in history | Jiwa over Opensky | Both notices preserved in `LICENSE`; pinned fixture paths excluded from the rename |
| 979 tests depend on a pinned upstream snapshot | `scripts/reference-data.js` fetches Opensky `8ffbe2c` | Kept; documented as a development-only dependency |

## 10. What KAI changed, in one line

Rebranded every user-visible surface, kept the proven architecture and its safety
mechanisms, and replaced the Gemini text/vision transport with the official SDK behind a
provider abstraction, adding key validation, model discovery, structured retries, usage
tracking and secret redaction.
