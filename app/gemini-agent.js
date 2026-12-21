// KAI — Gemini agent client on the official Google Gen AI SDK. Original to KAI.
//
// Plugs into the upstream agent loop in chat-completions.js without changing it:
//   screenshot -> model -> ONE proposed tool call -> validate() -> act -> repeat
//
// The loop calls `this.request(endpoint, init)` (fetch-shaped) and then
// `this.read(response, ...)`. `sdkRequest` below satisfies that contract by
// translating the loop's OpenAI-style messages to Gemini contents, calling the
// SDK, and returning the OpenAI-style assistant message the loop expects.
// Nothing returned by the model is executed here. The loop validates it.
const { WhisperGateway } = require("./vercel");
const { gemini, redact } = require("./gemini-sdk");
const { codes, ProviderError } = require("./ai-provider");

const dataUrl = /^data:image\/(?:png|jpeg|webp|gif);base64,/;

// OpenAI-style loop messages -> provider-neutral messages for gemini-sdk.
function translate(messages) {
  const system = [];
  const out = [];
  const names = new Map(); // tool_call_id -> function name
  for (const m of messages) {
    if (m.role === "system") {
      system.push(String(m.content ?? ""));
    } else if (m.role === "tool") {
      out.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              id: m.tool_call_id,
              name: names.get(m.tool_call_id) ?? "desktop",
              response: { result: String(m.content ?? "") },
            },
          },
        ],
      });
    } else if (m.role === "assistant" && m.tool_calls?.length) {
      for (const c of m.tool_calls) names.set(c.id, c.function?.name);
      out.push({
        role: "model",
        parts: [
          ...(typeof m.content === "string" && m.content ? [{ text: m.content }] : []),
          ...m.tool_calls.map((c) => ({
            functionCall: { id: c.id, name: c.function.name, args: safeJson(c.function.arguments) },
          })),
        ],
      });
    } else {
      const role = m.role === "assistant" ? "model" : "user";
      const parts = [];
      const content = Array.isArray(m.content) ? m.content : [{ type: "text", text: m.content }];
      for (const p of content) {
        if (p?.type === "text" && p.text) parts.push({ text: String(p.text) });
        else if (p?.type === "image_url" && dataUrl.test(p.image_url?.url ?? ""))
          parts.push(require("./gemini-sdk").imagePart(p.image_url.url));
        else if (p?.type === "input_audio" && p.input_audio?.data)
          parts.push({ inlineData: { mimeType: "audio/wav", data: p.input_audio.data } });
      }
      if (parts.length) out.push({ role, parts });
    }
  }
  return { system: system.join("\n\n") || undefined, messages: out };
}

function safeJson(text) {
  try {
    const v = JSON.parse(text);
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

// Gemini result -> the assistant message shape the upstream loop consumes.
function toAssistantMessage({ text, toolCalls }) {
  if (toolCalls?.length) {
    return {
      role: "assistant",
      content: text || null,
      tool_calls: toolCalls.map((c) => ({
        id: c.id,
        type: "function",
        function: { name: c.name, arguments: JSON.stringify(c.args ?? {}) },
      })),
    };
  }
  return { role: "assistant", content: text };
}

// Map a ProviderError to the plain-language failure the loop surfaces.
const failure = (e) =>
  ({
    [codes.BAD_KEY]: "Check your Google API key.",
    [codes.NO_KEY]: "Check your Google API key.",
    [codes.BAD_MODEL]: "Google returned 404. Check model availability.",
    [codes.RATE_LIMITED]: "Google rate limit reached. Try again shortly.",
    [codes.QUOTA]: "Google needs more quota. Check your plan and billing.",
    [codes.NETWORK]: "Could not reach Google. Check your network or proxy settings.",
    [codes.TIMEOUT]: "Google timed out. Try again.",
    [codes.BLOCKED]: "Google declined this request.",
    [codes.BAD_RESPONSE]: "The model sent an invalid response.",
    [codes.SERVER]: "Google is having trouble. Try again soon.",
  })[e.code] || "Google request failed. Check your network and API key.";

class GeminiAgent extends WhisperGateway {
  static label = "Google";
  static stream = false;
  // The loop never contacts this URL. It is only the label passed to request().
  static endpoint = "sdk://google-genai";
  static provider = gemini;

  constructor(key, callbacks, request) {
    super(key, callbacks, request);
    // Replace the HTTP transport with the SDK. Tests may inject their own.
    if (!request) this.request = (endpoint, init) => this.sdkRequest(init);
  }

  async sdkRequest(init) {
    const { signal, body } = init;
    const payload = JSON.parse(body);
    const { system, messages } = translate(payload.messages);
    const tools = payload.tools?.map((t) => t.function ?? t);
    let result;
    try {
      result = await this.constructor.provider.generate({
        key: this.key,
        model: this.model,
        system,
        contents: undefined,
        messages,
        tools,
        signal,
        // Force a tool call only when tools are offered.
        toolMode: tools?.length ? "AUTO" : undefined,
      });
    } catch (error) {
      const e = error instanceof ProviderError ? error : this.constructor.provider.classify(error, signal);
      if (e.code === codes.CANCELLED) throw Object.assign(new Error("cancelled"), { name: "AbortError" });
      this.lastError = e;
      throw Object.assign(new Error(failure(e)), { providerCode: e.code, status: e.status });
    }
    if (result.usage) this.usage = addUsage(this.usage, result.usage);
    this.onUsage?.(this.usage);
    const message = toAssistantMessage(result);
    // A fetch-shaped Response so `read()` below can hand it straight back.
    return { ok: true, status: 200, headers: new Headers(), message };
  }

  read(response) {
    return Promise.resolve(response.message);
  }

  // The loop's failure text is only used for transport errors thrown above.
  failure(error) {
    return error?.message?.startsWith?.("Google") ||
      error?.message?.startsWith?.("Check your Google") ||
      error?.message?.startsWith?.("Could not reach Google") ||
      error?.message?.startsWith?.("The model sent")
      ? redact(error.message)
      : super.failure(error);
  }

  options() {
    return {};
  }
}

function addUsage(total = { promptTokens: 0, outputTokens: 0, totalTokens: 0, requests: 0 }, u) {
  return {
    promptTokens: total.promptTokens + (u.promptTokens ?? 0),
    outputTokens: total.outputTokens + (u.outputTokens ?? 0),
    totalTokens: total.totalTokens + (u.totalTokens ?? 0),
    requests: (total.requests ?? 0) + 1,
  };
}

module.exports = { GeminiAgent, translate, toAssistantMessage, failure, addUsage };
