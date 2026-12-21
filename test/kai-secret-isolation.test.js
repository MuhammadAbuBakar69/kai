// KAI — secrets must never reach a renderer or a log. Original to KAI.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const providers = require("../app/providers");
const { redact } = require("../app/gemini-sdk");

const KEY = "AIzaSyA-fake_key_value_0123456789abcdefg";
const OPENAI = "sk-proj-abcdefghijklmnopqrstuvwxyz0123456789";
// A storage double that behaves like Electron safeStorage: ciphertext on disk.
const storage = {
  encryptString: (s) => Buffer.from("ENC:" + Buffer.from(s).toString("hex")),
  decryptString: (b) => Buffer.from(b.toString().slice(4), "hex").toString(),
  isEncryptionAvailable: () => true,
};

test("credentials() sent to renderers contains presence flags only, never a key", () => {
  const config = providers.saveConfig(
    {},
    { provider: "google", model: "gemini-4-neon", key: KEY, preferences: "" },
    storage,
    {},
  );
  const payload = providers.credentials(config, {});
  const wire = JSON.stringify(payload);
  assert.ok(!wire.includes(KEY), "plaintext key in renderer payload");
  assert.ok(!wire.includes(Buffer.from(KEY).toString("hex")), "key hex in renderer payload");
  assert.equal(payload.google.saved, true);
  assert.deepEqual(Object.keys(payload.google).sort(), ["env", "saved"]);
  for (const v of Object.values(payload))
    for (const field of Object.values(v))
      assert.ok(typeof field === "boolean" || field === null || typeof field === "string");
});

test("the key is stored encrypted, never as plaintext in the saved config", () => {
  const config = providers.saveConfig(
    {},
    { provider: "google", model: "gemini-4-neon", key: KEY, preferences: "" },
    storage,
    {},
  );
  const onDisk = JSON.stringify(config);
  assert.ok(!onDisk.includes(KEY), "plaintext key written to config");
  assert.ok(config.geminiSecret && config.geminiSecret.length > 10);
  assert.equal(providers.readKey("google", config, storage, {}), KEY);
});

test("saving a key without OS encryption is refused, not stored in the clear", () => {
  const unavailable = { ...storage, isEncryptionAvailable: () => false, encryptString: () => { throw new Error("no keychain"); } };
  let result;
  try {
    result = providers.saveConfig({}, { provider: "google", model: "gemini-4-neon", key: KEY, preferences: "" }, unavailable, {});
  } catch {
    return; // refusing is correct
  }
  assert.ok(!JSON.stringify(result).includes(KEY), "key stored in plaintext without encryption");
});

test("provider environment is stripped so helper processes cannot inherit keys", () => {
  const env = { GEMINI_API_KEY: KEY, OPENAI_API_KEY: OPENAI, MY_SERVICE_API_KEY: "x", PATH: "/bin" };
  const taken = providers.takeProviderEnvironment(env);
  assert.equal(taken.GEMINI_API_KEY, KEY);
  assert.equal(env.GEMINI_API_KEY, undefined);
  assert.equal(env.OPENAI_API_KEY, undefined);
  assert.equal(env.MY_SERVICE_API_KEY, undefined, "any *_API_KEY is removed");
  assert.equal(env.PATH, "/bin");
});

test("redaction removes keys of every supported provider shape from log text", () => {
  const log = `request failed key=${KEY} header Authorization: Bearer ${OPENAI}xx url ?key=${KEY}&x=1`;
  const clean = redact(log);
  assert.ok(!clean.includes(KEY));
  assert.ok(!clean.includes(OPENAI.slice(8)), "openai-style bearer token leaked");
});
