# API Integration

## Outbound services

| Service | Used for | Auth |
| --- | --- | --- |
| Google Gemini (`generativelanguage.googleapis.com`, SDK) | Text, vision, tools, streaming | API key from `safeStorage` |
| Gemini Live (WebSocket `BidiGenerateContent`) | Real-time voice | Same key |
| GitHub Releases API | Update catalog and downloads | Public, no key |
| Provider key pages | "Get a key" links | None (opens browser) |

Optional providers retained from upstream: OpenAI, OpenRouter, Vercel AI Gateway, DeepSeek,
TrustedRouter, ChatGPT subscription, and local models (Ollama / on-device). They use the same
agent loop and the same validation.

## Inbound surface

There is **no inbound network listener** and no local HTTP server. KAI is not remotely
reachable, which removes a whole class of attack surface. Control is only through the UI,
the global shortcut and IPC from KAI's own windows.

## IPC contract

`invoke` channels (request/response): `settings, set, connect, forgetKey, models, account,
connector, onDevice, inspectServer, permissions, testAccess, shortcut, startAtLogin,
checkUpdates, openLink, openSetup, setup, voice, getKey`.

`send` channels (fire-and-forget): `resize, stop, hide, result, audio, command, next, warm, quit`.

Rules:

- Preload bridges expose **names**, never `ipcRenderer` itself.
- Handlers that touch a window check `event.sender`.
- `resize` rejects non-finite sizes.
- `getKey` only opens an allowlisted documentation URL; it returns no secret.

## Error contract

Transport failures never surface raw provider text. `gemini-sdk.classify()` maps to a code,
`gemini-agent.failure()` maps the code to a sentence, and the loop displays that sentence.
Timeouts, early-ended responses and DNS/TLS failures are named explicitly
(`requestFailure()` in `chat-completions.js`).
