// KAI — a reply must use the script the person typed. Original to KAI.
// The reported bug: Roman Urdu or Hinglish input answered in Devanagari, which
// reads as a different language to the person who typed it.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { languageInstructions } = require("../app/languages");
const { romanize } = require("../app/hinglish");

const languages = ["hi", "auto", "ur", "hi-Latn", "en", "zh", "ar", "bn", "fa"];

test("every language setting carries the script-mirroring rule", () => {
  for (const language of languages) {
    const text = languageInstructions(language);
    assert.match(text, /Match the script of the latest request/, language);
    assert.match(text, /Latin-letter reply only/, language);
  }
});

test("the rule forbids Devanagari and Arabic script for Latin input", () => {
  const text = languageInstructions("hi");
  assert.match(text, /never Devanagari or Arabic script/);
  // A Devanagari reply is still allowed when the person typed Devanagari.
  assert.match(text, /Devanagari input may be answered in Devanagari/);
});

test("Hindi and Urdu no longer read as an unconditional Devanagari/Arabic order", () => {
  for (const language of ["hi", "ur"]) {
    const text = languageInstructions(language);
    // The script rule must follow the language rule, so it can correct it.
    assert.ok(
      text.indexOf("Match the script") > text.indexOf("reply in"),
      language,
    );
  }
});

test("Hinglish keeps its Latin-only instruction", () => {
  const text = languageInstructions("hi-Latn");
  assert.match(text, /written only in Latin/);
});

test("the rule reaches the model: the prompt builder uses it", () => {
  const main = readFileSync(join(__dirname, "..", "app", "main.js"), "utf8");
  // The composed prompt must actually include the language rule.
  assert.match(main, /languageInstructions\(config\.language\)/);
});

test("spoken Devanagari is transliterated so a Latin reader can read it", () => {
  const text = romanize("ठीक है, YouTube खोल दिया");
  assert.ok(!/[\u0900-\u097F]/.test(text), text);
  assert.match(text, /YouTube/);
});
