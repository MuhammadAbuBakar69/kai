# Gemini Integration

KAI's primary provider is Google Gemini, through the official
[`@google/genai`](https://www.npmjs.com/package/@google/genai) SDK (Apache-2.0).

## Files

| File | Role |
| --- | --- |
| `app/ai-provider.js` | Provider contract, registry, stable error codes |
| `app/gemini-sdk.js` | Key validation, model discovery, connection test, generate, stream, countTokens, retries, redaction, response parsing |
| `app/gemini-agent.js` | Adapter that plugs the SDK into the existing agent loop without changing it |
| `app/gemini.js`, `app/gemini-wire.js` | Gemini **Live** voice (WebSocket `BidiGenerateContent`), unchanged from upstream |
| `app/connections.js` | `checkGoogleKey()` proves a key through the SDK before it replaces a working one |

## Configuration

| Setting | Where | Notes |
| --- | --- | --- |
| API key | `Connections → Add API key` | Encrypted with `safeStorage`; never in the renderer |
| `GEMINI_API_KEY` | Environment (development only) | Used if present; `saveConfig` refuses to store a key while an env key is active |
| Model | Chosen in the UI, stored in preferences | Default `gemini-4-neon`; the real list comes from `models.list` |

The model ID is never hardcoded into behaviour. `defaultModel` is only the initial value.

## Capabilities

| Requirement | Implementation |
| --- | --- |
| Key validation | Shape check (`AIza…` / `AQ.…`) before any network call |
| Connection test | One-token request, returns latency or a stable code |
| Model discovery | `models.list`, filtered to `generateContent` Gemini models, sorted |
| Text | `generate()` |
| Vision | `inlineData` parts from `data:image/...` URLs, 8 MB cap, image MIME allowlist |
| Tool calling | `functionDeclarations` from JSON Schema, `functionCallingConfig` |
| Streaming | `generateContentStream`, chunk callbacks, no restart after first chunk |
| Cancellation | `abortSignal` on every request; abort yields `CANCELLED` |
| Errors | `classify()` → `NO_KEY, BAD_KEY, BAD_MODEL, RATE_LIMITED, QUOTA, NETWORK, TIMEOUT, CANCELLED, BLOCKED, BAD_RESPONSE, SERVER, UNKNOWN` |
| Rate limits | `retryDelay`/`retry in Ns` parsed; backoff 0.8s → 20s; 4 attempts; only retryable codes |
| Usage | `usageMetadata` → prompt/output/total/cached/thought tokens, accumulated per request |

## Safety properties enforced in this layer

- Model **reasoning** parts (`thought: true`) are dropped, never shown or acted on.
- A `functionCall` with a non-object `args` is rejected (`BAD_RESPONSE`).
- The key is never written into a request payload, a log line or an error message;
  `redact()` scrubs `AIza…`, `AQ.…`, `?key=`, `x-goog-api-key` and `Bearer` tokens.
- The SDK layer executes nothing. It returns a proposal; `validate()` decides.

## Example

```js
const { gemini } = require("./app/gemini-sdk");
const out = await gemini.generate({
  key, model: "gemini-4-neon",
  system: "You are KAI.",
  messages: [{ role: "user", content: "What is on my screen?", images: [pngDataUrl] }],
  signal,
});
// out.text, out.toolCalls (proposals), out.usage
```

## Adding another provider

Implement `validateKey`, `listModels`, `testConnection` and `generate` (plus optional
`stream`), then `register()` it from `ai-provider.js`. The automation layer is untouched.
