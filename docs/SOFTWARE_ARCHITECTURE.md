# Software Architecture

## Layers

```
┌──────────────────────────────────────────────────────────────┐
│ Renderers (9 windows, sandboxed, no Node)                    │
│  bar · dashboard(kai) · setup · island · pulse · menu        │
│  coach · helper · overlay                                    │
└───────────────▲──────────────────────────┬───────────────────┘
                │ named preload bridge      │ contextBridge
┌───────────────┴──────────────────────────▼───────────────────┐
│ Preload allowlists (*-preload.js)                            │
└───────────────▲──────────────────────────────────────────────┘
                │ ipcMain.handle / ipcMain.on (allowlisted)
┌───────────────┴──────────────────────────────────────────────┐
│ Main process (app/main.js)                                   │
│  windows · IPC · settings · permissions · approvals · updates │
└───┬──────────┬───────────┬────────────┬──────────┬───────────┘
    │          │           │            │          │
┌───▼────┐ ┌───▼─────┐ ┌───▼──────┐ ┌───▼─────┐ ┌──▼─────────┐
│ AI     │ │ Agent   │ │ Voice    │ │ Capture │ │ Automation │
│ provider│ │ loop    │ │ pipeline │ │ /vision │ │ orchestrator│
│ layer  │ │         │ │          │ │         │ │            │
└───┬────┘ └────┬────┘ └────┬─────┘ └────┬────┘ └──┬─────────┘
    │           │           │            │         │
┌───▼───────────▼───────────▼────────────▼─────────▼─────────┐
│ Gemini SDK · speech · OCR · Windows adapter · macOS adapter  │
└──────────────────────────────────────────────────────────────┘
```

## Modules

| Concern | Modules |
| --- | --- |
| AI provider abstraction | `ai-provider.js` (registry, capability contract, error codes) |
| Gemini | `gemini-sdk.js` (SDK, retries, redaction), `gemini-agent.js` (loop adapter), `gemini.js` + `gemini-wire.js` (Live voice) |
| Agent loop | `chat-completions.js`, `chat-stream.js`, `conversation.js`, `realtime.js` |
| Action vocabulary | `commands.js` (`actions`, `tool`, `validate()`), `shortcuts.js`, `browser-tabs.js`, `task-files.js`, `window-control.js` |
| Verification | `controls/guard.js`, `evidence.js`, `pointing.js`, `visual-target.js`, `controls/map.js` |
| Platform adapters | `controls/windows.js`, `controls/mac.js` + `controls/worker.js`, `controls/linux.js`, `native.js`, `input-guard.js` |
| Voice | `speech.js`, `wake.js`, `audio.js`, `mic-input.js`, `mic-check.js`, `desktop-voice.js`, `browser-voice.js`, `wave.js` |
| Vision | `headless/capture.js`, `local-vision.js`, `label-worker.js` |
| Security | `permissions.js`, `controls/review.js`, `input-guard.js`, `providers.js` (key storage) |
| Settings/storage | `settings.js`, `providers.js`, `journal.js`, `workspace.js`, `task-plan.js` |
| Updates | `updates.js` (electron-updater + GitHub release catalog) |
| Diagnostics | `analytics.js` (opt-in), `trouble.js`, `journal.js` |

## Data flow of one request

1. **Input** — bar, hotkey, wake phrase, or floating island → `voice`/`command` IPC.
2. **Local first** — `commands.js` tries an exact local match. A match skips the model
   entirely and calls `act()`.
3. **Context** — `frame()` captures the active screen; `desktop-state.js` adds window and
   application context.
4. **Reasoning** — the provider proposes one `desktop` tool call.
5. **Validation** — `validate()` enforces the allowlist, text limits, step count and window
   targets. Invalid proposals never reach the OS.
6. **Approval** — `guard.needsReview()` decides whether to ask, per the user's level.
7. **Execution** — the platform adapter performs the action; `guard` re-reads the screen and
   verifies the effect.
8. **Loop** — a fresh frame goes back to the model (max 20 iterations, 8 actions each).
9. **Speech** — the answer is spoken and shown; history is trimmed to 8 turns.

## Design decisions

- **Allowlist over sandboxing alone.** The model cannot name an action that is not in
  `actions`, and cannot pass a step count above 8 or text above 5,000 characters.
- **Verify every input.** A click is not assumed to work; `guard` compares frames and
  refuses to repeat an input whose effect is unknown.
- **Local before cloud.** Exact commands never cost a token, which keeps ordinary use fast
  and cheap on a laptop without a GPU.
- **Provider isolation.** `ai-provider.js` means a second provider is a new file, not a
  change to the automation layer.
- **Secrets never cross processes.** Keys live in the main process only; the renderer
  receives `{saved: boolean}` flags (`credentials()`).
