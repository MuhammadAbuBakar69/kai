// KAI — Gemini provider tests. Original to KAI. All offline: the SDK client is faked.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const sdk = require("../app/gemini-sdk");
const { codes, ProviderError } = require("../app/ai-provider");

const KEY = "AIzaSyA-fake_key_value_0123456789abcdefg";
const instant = () => Promise.resolve();
const apiError = (status, message = "boom") => Object.assign(new Error(message), { status });
const reply = (parts, extra = {}) => ({
  candidates: [{ content: { parts }, finishReason: "STOP" }],
  usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 4, totalTokenCount: 14 },
  ...extra,
});
const make = (models, wait = instant) => sdk.createGemini({ client: () => ({ models }), wait });

test("validateKey accepts real key shapes and rejects junk", () => {
  const g = make({});
  assert.equal(g.validateKey(KEY).ok, true);
  assert.equal(g.validateKey("AQ.Ab8RN6IexampleExampleExample1234").ok, true);
  assert.equal(g.validateKey("").code, codes.NO_KEY);
  assert.equal(g.validateKey(undefined).code, codes.NO_KEY);
  assert.equal(g.validateKey("sk-proj-abc").code, codes.BAD_KEY);
  assert.equal(g.validateKey("AIza short").code, codes.BAD_KEY);
});

test("redact removes keys from URLs, headers and free text", () => {
  const dirty = `GET https://x/v1?key=${KEY}&a=1 x-goog-api-key: ${KEY} Bearer abcdefghijklmnopqrstuvwxyz0123 raw ${KEY}`;
  const clean = sdk.redact(dirty);
  assert.ok(!clean.includes(KEY));
  assert.ok(!clean.includes("abcdefghijklmnopqrstuvwxyz0123"));
  assert.match(clean, /\[redacted-key\]/);
  assert.equal(sdk.redact(undefined), "");
});

test("errors are classified into stable codes and never leak the raw message", () => {
  const cases = [
    [apiError(400, "API key not valid. Please pass a valid API key."), codes.BAD_KEY],
    [apiError(401), codes.BAD_KEY],
    [apiError(403), codes.BAD_KEY],
    [apiError(404), codes.BAD_MODEL],
    [apiError(429, "Resource has been exhausted (e.g. check quota). retry in 3s"), codes.RATE_LIMITED],
    [apiError(429, "You exceeded your current quota, please check your plan and billing"), codes.QUOTA],
    [apiError(500), codes.SERVER],
    [apiError(503), codes.SERVER],
    [Object.assign(new Error("fetch failed"), { cause: { code: "ENOTFOUND" } }), codes.NETWORK],
    [Object.assign(new Error("x"), { name: "TimeoutError" }), codes.TIMEOUT],
    [Object.assign(new Error("x"), { name: "AbortError" }), codes.CANCELLED],
    [new Error("something odd " + KEY), codes.UNKNOWN],
  ];
  for (const [error, code] of cases) {
    const result = sdk.classify(error);
    assert.equal(result.code, code, String(error.message));
    assert.ok(!result.message.includes(KEY), "leaked key");
  }
});

test("the retry delay in a 429 is honoured", () => {
  const e = sdk.classify(apiError(429, '{"retryDelay":"7s"}'));
  assert.equal(e.retryAfterMs, 7000);
  assert.equal(sdk.classify(apiError(429, "retry in 12.5s")).retryAfterMs, 12500);
  assert.equal(sdk.classify(apiError(429, '{"retryDelay":"9999s"}')).retryAfterMs, 20000);
});

test("withRetry backs off on rate limits then succeeds", async () => {
  const waits = [];
  let n = 0;
  const result = await sdk.withRetry(
    async () => { if (++n < 3) throw apiError(429, "retry in 2s"); return "ok"; },
    { wait: async (ms) => waits.push(ms) },
  );
  assert.equal(result, "ok");
  assert.equal(n, 3);
  assert.deepEqual(waits, [2000, 2000]); // server hint beats 800/1600ms backoff
});

test("withRetry gives up after the attempt limit", async () => {
  let n = 0;
  await assert.rejects(
    sdk.withRetry(async () => { n++; throw apiError(503); }, { wait: instant, attempts: 3 }),
    (e) => e.code === codes.SERVER,
  );
  assert.equal(n, 3);
});

test("withRetry never retries a bad key, bad model or block", async () => {
  for (const status of [400, 401, 403, 404]) {
    let n = 0;
    await assert.rejects(sdk.withRetry(async () => { n++; throw apiError(status, "API key not valid"); }, { wait: instant }));
    assert.equal(n, 1, "status " + status);
  }
});

test("withRetry stops waiting when cancelled", async () => {
  const controller = new AbortController();
  let n = 0;
  const run = sdk.withRetry(async () => { n++; throw apiError(503); }, {
    signal: controller.signal,
    wait: (ms, signal) => new Promise((_, reject) => signal.addEventListener("abort", () => reject(new ProviderError(codes.CANCELLED, "x")))),
  });
  setTimeout(() => controller.abort(), 5);
  await assert.rejects(run, (e) => e.code === codes.CANCELLED);
  assert.equal(n, 1);
});

test("generate returns text, usage and sends system, contents and the abort signal", async () => {
  let seen;
  const g = make({ generateContent: async (p) => { seen = p; return reply([{ text: "Hello" }]); } });
  const controller = new AbortController();
  const out = await g.generate({
    key: KEY, model: "gemini-test", system: "be brief",
    messages: [{ role: "user", content: "hi" }, { role: "assistant", content: "yo" }, { role: "user", content: "again" }],
    signal: controller.signal,
  });
  assert.equal(out.text, "Hello");
  assert.deepEqual(out.usage, { promptTokens: 10, outputTokens: 4, totalTokens: 14 });
  assert.equal(seen.model, "gemini-test");
  assert.equal(seen.config.systemInstruction, "be brief");
  assert.equal(seen.config.abortSignal, controller.signal);
  assert.deepEqual(seen.contents.map((c) => c.role), ["user", "model", "user"]);
});

test("generate refuses to call the network with an invalid key", async () => {
  let called = false;
  const g = make({ generateContent: async () => { called = true; return reply([{ text: "x" }]); } });
  await assert.rejects(g.generate({ key: "nope", messages: [{ role: "user", content: "hi" }] }), (e) => e.code === codes.BAD_KEY);
  assert.equal(called, false);
});

test("vision: a screenshot becomes an inlineData part", async () => {
  let seen;
  const g = make({ generateContent: async (p) => { seen = p; return reply([{ text: "A desktop" }]); } });
  const png = "data:image/png;base64,iVBORw0KGgo=";
  await g.generate({ key: KEY, messages: [{ role: "user", content: "what is on screen?", images: [png] }] });
  const parts = seen.contents[0].parts;
  assert.equal(parts[0].text, "what is on screen?");
  assert.deepEqual(parts[1], { inlineData: { mimeType: "image/png", data: "iVBORw0KGgo=" } });
});

test("vision: rejects non-image, malformed and oversized data URLs", () => {
  for (const bad of ["data:text/html;base64,PGI+", "javascript:alert(1)", "data:image/png;base64,@@@", "", undefined, "data:image/svg+xml;base64,PHN2Zz4="])
    assert.throws(() => sdk.imagePart(bad), (e) => e.code === codes.BAD_RESPONSE, String(bad));
  const huge = "data:image/png;base64," + "A".repeat(12 * 1024 * 1024);
  assert.throws(() => sdk.imagePart(huge), /too large/);
});

test("tool calling: a valid functionCall is returned as a proposal, with the schema sent to Google", async () => {
  let seen;
  const g = make({ generateContent: async (p) => { seen = p; return reply([{ functionCall: { id: "c1", name: "desktop", args: { steps: [{ action: "scroll" }] } } }]); } });
  const tools = [{ name: "desktop", description: "d", parameters: { type: "object", properties: { steps: { type: "array" } } } }];
  const out = await g.generate({ key: KEY, messages: [{ role: "user", content: "scroll" }], tools });
  assert.deepEqual(out.toolCalls, [{ id: "c1", name: "desktop", args: { steps: [{ action: "scroll" }] } }]);
  assert.equal(seen.config.tools[0].functionDeclarations[0].name, "desktop");
  assert.deepEqual(seen.config.tools[0].functionDeclarations[0].parametersJsonSchema, tools[0].parameters);
  assert.equal(seen.config.toolConfig.functionCallingConfig.mode, "AUTO");
});

test("malformed model output is rejected, never passed through", () => {
  const bad = [
    [{ candidates: [] }, codes.BAD_RESPONSE],
    [{}, codes.BAD_RESPONSE],
    [null, codes.BAD_RESPONSE],
    [{ candidates: [{ content: {} }] }, codes.BAD_RESPONSE],
    [{ candidates: [{ content: { parts: [{ functionCall: { args: {} } }] } }] }, codes.BAD_RESPONSE],
    [{ candidates: [{ content: { parts: [{ functionCall: { name: "desktop", args: "rm -rf /" } }] } }] }, codes.BAD_RESPONSE],
    [{ candidates: [{ content: { parts: [{ functionCall: { name: "desktop", args: [1] } }] } }] }, codes.BAD_RESPONSE],
    [{ promptFeedback: { blockReason: "SAFETY" }, candidates: [] }, codes.BLOCKED],
    [{ candidates: [{ finishReason: "SAFETY" }] }, codes.BLOCKED],
  ];
  for (const [response, code] of bad)
    assert.throws(() => sdk.readResponse(response), (e) => e.code === code, JSON.stringify(response));
});

test("model reasoning ('thought' parts) is never surfaced as text", () => {
  const out = sdk.readResponse(reply([{ thought: true, text: "secret plan" }, { text: "Answer" }]));
  assert.equal(out.text, "Answer");
});

test("a tool call with no args is normalised to an empty object", () => {
  const out = sdk.readResponse(reply([{ functionCall: { name: "desktop" } }]));
  assert.deepEqual(out.toolCalls[0].args, {});
});

test("stream emits chunks in order and returns the joined result with usage", async () => {
  async function* chunks() {
    yield reply([{ text: "Hel" }], { usageMetadata: undefined });
    yield reply([{ text: "lo" }]);
  }
  const g = make({ generateContentStream: async () => chunks() });
  const seen = [];
  const out = await g.stream({ key: KEY, messages: [{ role: "user", content: "hi" }], onChunk: (c, all) => seen.push([c, all]) });
  assert.deepEqual(seen, [["Hel", "Hel"], ["lo", "Hello"]]);
  assert.equal(out.text, "Hello");
  assert.equal(out.usage.totalTokens, 14);
});

test("stream stops mid-way when cancelled", async () => {
  const controller = new AbortController();
  async function* chunks() { yield reply([{ text: "a" }]); controller.abort(); yield reply([{ text: "b" }]); }
  const g = make({ generateContentStream: async () => chunks() });
  const seen = [];
  await assert.rejects(
    g.stream({ key: KEY, messages: [{ role: "user", content: "hi" }], signal: controller.signal, onChunk: (c) => seen.push(c) }),
    (e) => e.code === codes.CANCELLED,
  );
  assert.deepEqual(seen, ["a"]);
});

test("stream does not restart after text has been delivered", async () => {
  let opens = 0;
  async function* broken() { yield reply([{ text: "partial" }]); throw apiError(503); }
  const g = make({ generateContentStream: async () => { opens++; return broken(); } });
  await assert.rejects(g.stream({ key: KEY, messages: [{ role: "user", content: "hi" }] }), (e) => e.code === codes.SERVER);
  assert.equal(opens, 1);
});

test("stream rejects an empty result", async () => {
  async function* empty() { yield { candidates: [{ content: { parts: [] }, finishReason: "STOP" }] }; }
  const g = make({ generateContentStream: async () => empty() });
  await assert.rejects(g.stream({ key: KEY, messages: [{ role: "user", content: "hi" }] }), (e) => e.code === codes.BAD_RESPONSE);
});

test("listModels keeps only Gemini models that can generate, sorted, without the models/ prefix", async () => {
  async function* pages() {
    yield { name: "models/gemini-4-carbon", displayName: "Gemini Carbon", supportedActions: ["generateContent"], inputTokenLimit: 1000 };
    yield { name: "models/embedding-001", supportedActions: ["embedContent"] };
    yield { name: "models/gemini-4-neon", supportedActions: ["generateContent", "countTokens"] };
    yield { name: "models/imagen-4", supportedActions: ["predict"] };
    yield { name: "models/gemini-embedding", supportedActions: ["embedContent"] };
  }
  const g = make({ list: async () => pages() });
  const models = await g.listModels(KEY);
  assert.deepEqual(models.map((m) => m.id), ["gemini-4-carbon", "gemini-4-neon"]);
  assert.equal(models[0].name, "Gemini Carbon");
});

test("listModels fails clearly on a bad key without calling Google", async () => {
  const g = make({ list: async () => { throw new Error("should not be called"); } });
  await assert.rejects(g.listModels("bad"), (e) => e.code === codes.BAD_KEY);
});

test("testConnection reports success with latency, and failure with a code", async () => {
  const ok = make({ generateContent: async () => reply([{ text: "ready" }]) });
  const good = await ok.testConnection({ key: KEY, model: "m" });
  assert.equal(good.ok, true);
  assert.equal(good.model, "m");
  assert.ok(Number.isInteger(good.latencyMs));

  const badKey = make({ generateContent: async () => { throw apiError(400, "API key not valid"); } });
  const r1 = await badKey.testConnection({ key: KEY });
  assert.deepEqual([r1.ok, r1.code], [false, codes.BAD_KEY]);

  const badModel = make({ generateContent: async () => { throw apiError(404); } });
  assert.equal((await badModel.testConnection({ key: KEY, model: "nope" })).code, codes.BAD_MODEL);

  assert.equal((await ok.testConnection({ key: "" })).code, codes.NO_KEY);
});

test("testConnection never returns the key in its message", async () => {
  const g = make({ generateContent: async () => { throw new Error("denied for " + KEY); } });
  const r = await g.testConnection({ key: KEY });
  assert.equal(r.ok, false);
  assert.ok(!JSON.stringify(r).includes(KEY));
});

test("countTokens returns the total", async () => {
  const g = make({ countTokens: async () => ({ totalTokens: 42 }) });
  assert.deepEqual(await g.countTokens({ key: KEY, messages: [{ role: "user", content: "hi" }] }), { totalTokens: 42 });
});

test("the provider registry enforces the contract and rejects duplicates", () => {
  const reg = require("../app/ai-provider");
  assert.throws(() => reg.register({}), /id/);
  assert.throws(() => reg.register({ id: "x", capabilities: {} }), /validateKey/);
  assert.throws(() => reg.register({ id: "x", validateKey() {}, listModels() {}, testConnection() {}, generate() {} }), /capabilities/);
  const a = sdk.registerDefault();
  assert.equal(reg.get("gemini"), a);
  assert.equal(reg.get("gemini").capabilities.vision, true);
  assert.throws(() => reg.get("nope"), /Unknown AI provider/);
  assert.ok(reg.list().some((p) => p.id === "gemini"));
});

test("the real @google/genai package loads and exposes the methods KAI depends on", () => {
  const real = require("@google/genai");
  const ai = new real.GoogleGenAI({ apiKey: KEY });
  for (const m of ["generateContent", "generateContentStream", "list", "countTokens"])
    assert.equal(typeof ai.models[m], "function", m);
});

// KAI: model discovery must never leave the picker empty. A missing or rejected
// key used to throw and break Settings; it now falls back to the shipped list.
test("model discovery falls back instead of breaking the model picker", async () => {
  const shipped = [{ id: "gemini-4-neon", name: "Gemini Neon" }];
  const live = [{ id: "gemini-4-carbon", name: "Gemini Carbon" }];

  // No key at all.
  assert.deepEqual(
    await sdk.listModelsOrFallback("", () => shipped, {
      listModels: async () => { throw new Error("Add a Google AI Studio API key first."); },
    }),
    shipped,
  );

  // A rejected key.
  assert.deepEqual(
    await sdk.listModelsOrFallback("bad", () => shipped, {
      listModels: async () => { throw Object.assign(new Error("API key not valid"), { status: 400 }); },
    }),
    shipped,
  );

  // The service answered, but with nothing usable.
  assert.deepEqual(
    await sdk.listModelsOrFallback("k", () => shipped, { listModels: async () => [] }),
    shipped,
  );

  // A real list wins.
  assert.deepEqual(
    await sdk.listModelsOrFallback("k", () => shipped, { listModels: async () => live }),
    live,
  );

  // A static fallback array works too, and a missing one never returns undefined.
  assert.deepEqual(
    await sdk.listModelsOrFallback("k", shipped, { listModels: async () => { throw new Error("x"); } }),
    shipped,
  );
  assert.deepEqual(
    await sdk.listModelsOrFallback("k", undefined, { listModels: async () => { throw new Error("x"); } }),
    [],
  );
});
