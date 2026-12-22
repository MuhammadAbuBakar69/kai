// KAI — Google Gemini provider built on the official Google Gen AI SDK
// (@google/genai). Original to KAI.
//
// Design rules:
//  * The model never executes anything. It returns text or a proposed tool call.
//  * The API key is only ever passed in from the main process. Errors are
//    mapped to stable codes and scrubbed, so a key can never reach a log or UI.
//  * The SDK client is injectable, so everything here is testable offline.
const { register, codes, ProviderError } = require("./ai-provider");

// Google API keys look like AIza… (39 chars) or the newer AQ.… form.
const keyShape = /^(?:AIza[0-9A-Za-z_\-]{30,}|AQ\.[0-9A-Za-z_\-.]{20,})$/;

// Documented at https://ai.google.dev/gemini-api/docs/models. Only a default: the model
// is user-selectable and discovered live through listModels(), never fixed in code.
const defaultModel = "gemini-4-neon";
const maxAttempts = 4;
const baseDelayMs = 800;
const maxDelayMs = 20000;
const requestTimeoutMs = 90000;

// Remove anything that looks like a credential from text before it is kept.
function redact(text) {
  return String(text ?? "")
    .replace(/AIza[0-9A-Za-z_\-]{20,}/g, "[redacted-key]")
    .replace(/AQ\.[0-9A-Za-z_\-.]{16,}/g, "[redacted-key]")
    .replace(/([?&]key=)[^&\s"']+/gi, "$1[redacted-key]")
    .replace(/(x-goog-api-key["']?\s*[:=]\s*["']?)[^\s"',}]+/gi, "$1[redacted-key]")
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]{16,}/g, "$1[redacted-key]");
}

function loadSdk() {
  return require("@google/genai");
}

function makeClient(key, sdk = loadSdk(), httpOptions) {
  return new sdk.GoogleGenAI({
    apiKey: key,
    httpOptions: { timeout: requestTimeoutMs, ...httpOptions },
  });
}

// "retry in 12.5s" / "retryDelay":"7s" appear in Google's rate-limit errors.
function retryDelayFrom(error) {
  const text = String(error?.message ?? "");
  const match =
    /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(text) ||
    /retry in (\d+(?:\.\d+)?)\s*s/i.exec(text);
  return match ? Math.min(Math.ceil(Number(match[1]) * 1000), maxDelayMs) : undefined;
}

// Convert anything the SDK or network throws into a ProviderError. The raw
// message is never forwarded; it can quote the request, including the key.
function classify(error, signal) {
  if (error instanceof ProviderError) return error;
  if (signal?.aborted && !(error?.name === "TimeoutError"))
    return new ProviderError(codes.CANCELLED, "The request was cancelled.");
  if (error?.name === "AbortError")
    return new ProviderError(codes.CANCELLED, "The request was cancelled.");
  if (error?.name === "TimeoutError" || /timed? ?out/i.test(error?.message ?? ""))
    return new ProviderError(codes.TIMEOUT, "Google took too long to answer. Try again.");
  const status = Number(error?.status ?? error?.code ?? error?.error?.code);
  const text = String(error?.message ?? "");
  if (status === 400 && /API key not valid|API_KEY_INVALID|invalid api key/i.test(text))
    return new ProviderError(codes.BAD_KEY, "Google did not accept this API key. Copy the whole key and try again.", { status });
  if (status === 401 || status === 403)
    return new ProviderError(codes.BAD_KEY, "Google did not accept this API key, or it cannot use this model.", { status });
  if (status === 404)
    return new ProviderError(codes.BAD_MODEL, "This key cannot use that model. Choose another model.", { status });
  if (status === 429) {
    const quota = /quota|billing|exceeded your current/i.test(text) && !/retry/i.test(text);
    return new ProviderError(
      quota ? codes.QUOTA : codes.RATE_LIMITED,
      quota
        ? "This Google account is out of quota. Check your plan and billing."
        : "Google rate limit reached. KAI will wait and try again.",
      { status, retryAfterMs: retryDelayFrom(error) },
    );
  }
  if (status >= 500 && status < 600)
    return new ProviderError(codes.SERVER, "Google is having trouble. Try again soon.", { status });
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH|ETIMEDOUT|fetch failed|network/i.test(text + String(error?.cause?.code ?? "")))
    return new ProviderError(codes.NETWORK, "Could not reach Google. Check your internet connection.");
  return new ProviderError(codes.UNKNOWN, "The Google request failed.", { status: Number.isFinite(status) ? status : undefined });
}

const retryable = (e) =>
  e.code === codes.RATE_LIMITED || e.code === codes.SERVER || e.code === codes.NETWORK;

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ProviderError(codes.CANCELLED, "The request was cancelled."));
    const t = setTimeout(done, ms);
    const abort = () => { clearTimeout(t); reject(new ProviderError(codes.CANCELLED, "The request was cancelled.")); };
    function done() { signal?.removeEventListener("abort", abort); resolve(); }
    signal?.addEventListener("abort", abort, { once: true });
  });

// Run `fn` with exponential backoff on rate limits, 5xx and network faults.
// Never retries a bad key, bad model, block or cancellation.
async function withRetry(fn, { signal, attempts = maxAttempts, wait = sleep, onRetry } = {}) {
  let last;
  for (let n = 1; n <= attempts; n++) {
    try {
      return await fn();
    } catch (raw) {
      last = classify(raw, signal);
      if (!retryable(last) || n === attempts) throw last;
      const backoff = Math.min(baseDelayMs * 2 ** (n - 1), maxDelayMs);
      const delay = Math.max(last.retryAfterMs ?? 0, backoff);
      onRetry?.({ attempt: n, delayMs: delay, code: last.code });
      await wait(delay, signal);
    }
  }
  throw last;
}

// ---- request/response shaping -------------------------------------------

const imagePattern = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;
const maxImageBytes = 8 * 1024 * 1024;

function imagePart(dataUrl) {
  const match = imagePattern.exec(dataUrl ?? "");
  if (!match) throw new ProviderError(codes.BAD_RESPONSE, "That image could not be read.");
  if (match[2].length * 0.75 > maxImageBytes)
    throw new ProviderError(codes.BAD_RESPONSE, "That image is too large to analyze.");
  return { inlineData: { mimeType: match[1], data: match[2] } };
}

// messages: [{ role: "user"|"assistant", content: string, images?: [dataUrl] }]
function toContents(messages = []) {
  return messages
    .filter((m) => m && (m.content || m.images?.length || m.parts))
    .map((m) => ({
      role: m.role === "assistant" || m.role === "model" ? "model" : "user",
      parts: m.parts ?? [
        ...(m.content ? [{ text: String(m.content) }] : []),
        ...(m.images ?? []).map(imagePart),
      ],
    }));
}

// tools: [{ name, description, parameters (JSON Schema) }]
function toTools(tools) {
  if (!tools?.length) return undefined;
  return [
    {
      functionDeclarations: tools.map(({ name, description, parameters }) => ({
        name,
        description,
        parametersJsonSchema: parameters,
      })),
    },
  ];
}

function usageOf(response) {
  const u = response?.usageMetadata;
  if (!u) return undefined;
  return {
    promptTokens: u.promptTokenCount ?? 0,
    outputTokens: u.candidatesTokenCount ?? 0,
    totalTokens: u.totalTokenCount ?? 0,
    ...(u.cachedContentTokenCount ? { cachedTokens: u.cachedContentTokenCount } : {}),
    ...(u.thoughtsTokenCount ? { thoughtTokens: u.thoughtsTokenCount } : {}),
  };
}

// Read text and function calls without trusting the response shape.
function readResponse(response) {
  const candidate = response?.candidates?.[0];
  const blocked = response?.promptFeedback?.blockReason;
  if (blocked)
    throw new ProviderError(codes.BLOCKED, "Google declined to answer this request.");
  const parts = candidate?.content?.parts;
  if (!Array.isArray(parts)) {
    if (candidate?.finishReason && !["STOP", "MAX_TOKENS"].includes(candidate.finishReason))
      throw new ProviderError(codes.BLOCKED, "Google stopped before answering (" + candidate.finishReason + ").");
    throw new ProviderError(codes.BAD_RESPONSE, "Google sent an empty response.");
  }
  let text = "";
  const toolCalls = [];
  for (const part of parts) {
    if (part?.thought) continue; // never surface or act on model reasoning
    if (typeof part?.text === "string") text += part.text;
    if (part?.functionCall) {
      const { name, args, id } = part.functionCall;
      if (typeof name !== "string" || !name)
        throw new ProviderError(codes.BAD_RESPONSE, "Google sent an invalid tool request.");
      if (args !== undefined && (args === null || typeof args !== "object" || Array.isArray(args)))
        throw new ProviderError(codes.BAD_RESPONSE, "Google sent invalid tool arguments.");
      toolCalls.push({ id: id ?? `call_${toolCalls.length + 1}`, name, args: args ?? {} });
    }
  }
  return { text, toolCalls, finishReason: candidate.finishReason ?? "STOP", usage: usageOf(response) };
}

// ---- the provider ---------------------------------------------------------

function createGemini({ sdk, client = (key) => makeClient(key, sdk), wait } = {}) {
  const config = ({ system, tools, signal, temperature, maxOutputTokens, toolMode }) => ({
    ...(system ? { systemInstruction: system } : {}),
    ...(tools?.length
      ? {
          tools: toTools(tools),
          toolConfig: { functionCallingConfig: { mode: toolMode ?? "AUTO" } },
        }
      : {}),
    ...(temperature !== undefined ? { temperature } : {}),
    ...(maxOutputTokens ? { maxOutputTokens } : {}),
    abortSignal: signal,
  });

  return {
    id: "gemini",
    label: "Google Gemini",
    capabilities: { text: true, vision: true, tools: true, streaming: true, usage: true },
    defaultModel,
    keyShape,
    redact,
    classify,

    validateKey(key) {
      const value = String(key ?? "").trim();
      if (!value) return { ok: false, code: codes.NO_KEY, message: "Paste your Google AI Studio API key." };
      if (!keyShape.test(value))
        return { ok: false, code: codes.BAD_KEY, message: "That does not look like a Google AI Studio key. It starts with AIza." };
      return { ok: true };
    },

    // Models that can generate content, newest naming first. Nothing hardcoded.
    async listModels(key, { signal } = {}) {
      const shape = this.validateKey(key);
      if (!shape.ok) throw new ProviderError(shape.code, shape.message);
      return withRetry(
        async () => {
          const pager = await client(key).models.list({ config: { pageSize: 100, abortSignal: signal } });
          const found = [];
          for await (const m of pager) {
            if (!m?.name) continue;
            const methods = m.supportedActions ?? m.supportedGenerationMethods ?? [];
            if (methods.length && !methods.includes("generateContent")) continue;
            const id = m.name.replace(/^models\//, "");
            if (!/^gemini/i.test(id)) continue;
            found.push({
              id,
              name: m.displayName ?? id,
              description: m.description ?? "",
              inputTokenLimit: m.inputTokenLimit,
              outputTokenLimit: m.outputTokenLimit,
            });
          }
          return found.sort((a, b) => a.id.localeCompare(b.id));
        },
        { signal, wait },
      );
    },

    // Proves key + model work with a one-token request.
    async testConnection({ key, model = defaultModel, signal } = {}) {
      const shape = this.validateKey(key);
      if (!shape.ok) return shape;
      const started = Date.now();
      try {
        await withRetry(
          () =>
            client(key).models.generateContent({
              model,
              contents: [{ role: "user", parts: [{ text: "Reply with the single word: ready" }] }],
              config: { maxOutputTokens: 16, temperature: 0, abortSignal: signal },
            }),
          { signal, attempts: 2, wait },
        );
        return { ok: true, model, latencyMs: Date.now() - started };
      } catch (error) {
        const e = classify(error, signal);
        return { ok: false, code: e.code, message: e.message };
      }
    },

    async generate({ key, model = defaultModel, messages, system, tools, signal, onRetry, ...rest }) {
      const shape = this.validateKey(key);
      if (!shape.ok) throw new ProviderError(shape.code, shape.message);
      const response = await withRetry(
        () =>
          client(key).models.generateContent({
            model,
            contents: toContents(messages),
            config: config({ system, tools, signal, ...rest }),
          }),
        { signal, wait, onRetry },
      );
      return readResponse(response);
    },

    // Streams text as it arrives and resolves with the final result. A tool
    // call is only returned once complete; partial calls are never exposed.
    async stream({ key, model = defaultModel, messages, system, tools, signal, onChunk, onRetry, ...rest }) {
      const shape = this.validateKey(key);
      if (!shape.ok) throw new ProviderError(shape.code, shape.message);
      // Only the connection phase is retried. After the first chunk we never
      // restart, because that would repeat text the person has already seen.
      const iterator = await withRetry(
        () =>
          client(key).models.generateContentStream({
            model,
            contents: toContents(messages),
            config: config({ system, tools, signal, ...rest }),
          }),
        { signal, wait, onRetry },
      );
      let text = "";
      const toolCalls = [];
      let finishReason = "STOP";
      let usage;
      try {
        for await (const chunk of iterator) {
          if (signal?.aborted) throw new ProviderError(codes.CANCELLED, "The request was cancelled.");
          const part = readResponse(chunk);
          if (part.text) {
            text += part.text;
            onChunk?.(part.text, text);
          }
          for (const call of part.toolCalls) toolCalls.push({ ...call, id: call.id || `call_${toolCalls.length + 1}` });
          finishReason = part.finishReason ?? finishReason;
          usage = part.usage ?? usage;
        }
      } catch (error) {
        throw classify(error, signal);
      }
      if (!text && !toolCalls.length)
        throw new ProviderError(codes.BAD_RESPONSE, "Google sent an empty response.");
      return { text, toolCalls, finishReason, usage };
    },

    async countTokens({ key, model = defaultModel, messages, signal }) {
      const shape = this.validateKey(key);
      if (!shape.ok) throw new ProviderError(shape.code, shape.message);
      const r = await withRetry(
        () => client(key).models.countTokens({ model, contents: toContents(messages), config: { abortSignal: signal } }),
        { signal, wait },
      );
      return { totalTokens: r.totalTokens ?? 0 };
    },
  };
}

const gemini = createGemini();
function registerDefault() {
  try { return register(gemini); } catch { return gemini; }
}

// Model discovery must never break Settings. A missing key, a rejected key or a
// network blip falls back to the catalogue KAI ships with, so the picker always
// has something usable. `options.listModels` exists so tests can inject one.
async function listModelsOrFallback(key, fallback, options = {}) {
  const list = options.listModels || ((k, o) => gemini.listModels(k, o));
  try {
    const models = await list(key, options);
    if (Array.isArray(models) && models.length) return models;
  } catch {
    // Deliberately silent: the caller only needs a usable list.
  }
  return typeof fallback === "function" ? fallback() : fallback || [];
}

module.exports = {
  createGemini,
  listModelsOrFallback,
  gemini,
  registerDefault,
  redact,
  classify,
  withRetry,
  toContents,
  toTools,
  readResponse,
  usageOf,
  keyShape,
  defaultModel,
  imagePart,
};
