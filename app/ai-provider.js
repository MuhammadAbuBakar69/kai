// KAI — provider abstraction. Original to KAI.
//
// Every AI backend implements the same small contract so KAI can add providers
// without touching the automation layer. A provider never executes anything:
// it returns text or a *proposed* structured tool call, and the orchestrator
// validates that proposal before any operating-system action happens.
//
//   id            stable identifier, e.g. "gemini"
//   label         name shown to people
//   capabilities  { text, vision, tools, streaming, usage }
//   validateKey(key)                      -> { ok, code, message }
//   listModels(key)                       -> [{ id, name, inputTokenLimit, ... }]
//   testConnection({key, model})          -> { ok, code, message, latencyMs }
//   generate(request)                     -> { text, toolCalls, usage, finishReason }
//   stream(request)                       -> async iterable of { text } then a final result
//
// request = { key, model, system, messages, images, tools, signal, onChunk }

const registry = new Map();

const requiredMethods = [
  "validateKey",
  "listModels",
  "testConnection",
  "generate",
];

function register(provider) {
  if (!provider || typeof provider.id !== "string" || !provider.id)
    throw new TypeError("A provider needs an id.");
  for (const name of requiredMethods)
    if (typeof provider[name] !== "function")
      throw new TypeError(`Provider ${provider.id} must implement ${name}().`);
  if (!provider.capabilities || typeof provider.capabilities !== "object")
    throw new TypeError(`Provider ${provider.id} must declare capabilities.`);
  if (registry.has(provider.id))
    throw new Error(`Provider ${provider.id} is already registered.`);
  registry.set(provider.id, Object.freeze(provider));
  return provider;
}

function get(id) {
  const provider = registry.get(id);
  if (!provider) throw new Error(`Unknown AI provider: ${id}`);
  return provider;
}

const list = () =>
  [...registry.values()].map(({ id, label, capabilities }) => ({
    id,
    label,
    capabilities,
  }));

// Stable machine-readable failure codes. The UI maps these to plain language;
// raw provider errors, which can echo request details, are never shown.
const codes = Object.freeze({
  NO_KEY: "no_key",
  BAD_KEY: "bad_key",
  BAD_MODEL: "bad_model",
  RATE_LIMITED: "rate_limited",
  QUOTA: "quota_exhausted",
  NETWORK: "network",
  TIMEOUT: "timeout",
  CANCELLED: "cancelled",
  BLOCKED: "blocked",
  BAD_RESPONSE: "bad_response",
  SERVER: "server",
  UNKNOWN: "unknown",
});

class ProviderError extends Error {
  constructor(code, message, { retryAfterMs, status } = {}) {
    super(message);
    this.name = "ProviderError";
    this.code = code;
    if (retryAfterMs !== undefined) this.retryAfterMs = retryAfterMs;
    if (status !== undefined) this.status = status;
  }
}

module.exports = { register, get, list, codes, ProviderError, _registry: registry };
