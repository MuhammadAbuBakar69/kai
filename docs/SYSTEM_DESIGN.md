# System Design

## Runtime topology

| Process | Count | Privilege | Responsibility |
| --- | --- | --- | --- |
| Main | 1 | Full desktop access | Screens, input, windows, AI clients, storage |
| Renderer | up to 9 | None (sandboxed) | UI only |
| Preload | per window | Bridge only | Named allowlists |
| macOS control worker | 0-1 | Accessibility | Keeps slow AX calls off the main thread |
| OCR worker | 0-1 | None | Label recognition |
| Helper processes | transient | Spawned, then exited | PowerShell speech/dictation, browsers |

## Concurrency model

- One active agent turn at a time. `ask()` aborts the previous turn before starting.
- Every long operation takes an `AbortSignal`: the SDK request, the capture, the platform
  adapter. `Esc`, **Stop**, or a new request aborts the chain and unregisters the emergency
  shortcut.
- Aborted turns produce no answer and no error, so a cancelled request never looks like a
  failure.
- `safeStorage` decryption happens in the main process at the moment of use.

## Lifecycle

- **Start** — single-instance lock; `app.whenReady()` builds the windows lazily. Expensive
  services (Live voice, Whisper, OCR, local vision) are created on first use.
- **Idle** — microphone and screen capture are released when a session ends; timers are
  cleared; the floating bar is the only resident window.
- **Stop** — `cleanup()` closes studio, workers, live session, auth, whisper and the setup
  window, then bumps the epoch so late callbacks are ignored.
- **Quit** — `globalShortcut.unregisterAll()`.

## Failure handling

| Failure | Behaviour |
| --- | --- |
| Network down | `classify()` → `NETWORK` → "Could not reach Google…", retry with backoff |
| Rate limit | `RATE_LIMITED`, honours `retryDelay`, exponential backoff, 4 attempts |
| Bad key / model | `BAD_KEY` / `BAD_MODEL`, never retried, plain message |
| Empty or malformed response | `BAD_RESPONSE`, refused rather than passed to the OS |
| Blocked by safety | `BLOCKED`, reported, no action |
| Cancelled | `CANCELLED`, silent |
| Automation failed | `guard` reports "could not verify"; the model is told not to assume success |

## Performance targets

Development target is an ordinary laptop (i7, 16 GB RAM, integrated graphics, SSD).

- No local LLM and no model download are required; Gemini is remote.
- Lazy service creation keeps idle memory low.
- One screenshot per iteration, captured at the moment of need.
- `desktop-state` reads window metadata only, not pixels, unless a frame is needed.
