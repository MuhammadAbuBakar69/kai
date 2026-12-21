// KAI wake-phrase prefix handling. Original KAI test (not from upstream).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { local, spoken } = require("../app/commands");

test("every accepted KAI greeting resolves to the same command", () => {
  for (const greeting of [
    "Hey KAI,", "hey kai", "Hi KAI,", "Hello KAI,", "OK KAI,", "Okay, KAI,",
    "KAI,", "kai", "Hey K A I,", "hey k.a.i.", "Hey kay,", "Hey ky,",
  ]) {
    assert.deepEqual(
      local(greeting + " open Chrome"),
      { action: "open", text: "chrome" },
      greeting,
    );
  }
});

test("the greeting is only stripped at the start of a command", () => {
  assert.equal(spoken("scroll down"), "scroll down");
  // A word that merely begins with the letters must not be treated as the wake word.
  assert.equal(spoken("kayak rentals near me"), "kayak rentals near me");
  assert.equal(spoken("kaiser permanente"), "kaiser permanente");
  assert.equal(spoken("sky blue"), "sky blue");
});

test("the retired product names are no longer wake words", () => {
  assert.notEqual(spoken("hey opensky open chrome"), "open chrome");
  assert.notEqual(spoken("hey jiwa open chrome"), "open chrome");
});
