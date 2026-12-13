// Tests of the extension manifest (package.json).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

function readManifest() {
  const file = path.join(__dirname, "..", "package.json");
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function ledgerLanguages(manifest) {
  const languages =
    (manifest.contributes && manifest.contributes.languages) || [];
  return languages.filter((language) => language.id === "ledger");
}

function ledgerLanguage(manifest) {
  const matches = ledgerLanguages(manifest);
  assert.equal(matches.length, 1, "exactly one contributed `ledger` language");
  return matches[0];
}

test("F-0002-1: contributes the ledger language, named Ledger, for .ledger files", () => {
  const language = ledgerLanguage(readManifest());
  assert.equal(
    language.aliases && language.aliases[0],
    "Ledger",
    "first alias is the mode name `Ledger`",
  );
  assert.ok(
    language.extensions && language.extensions.includes(".ledger"),
    "`.ledger` files are recognised",
  );
});

test("F-0002-2: the language ID snippets are keyed by is exactly `ledger`", () => {
  const languages = (readManifest().contributes || {}).languages || [];
  const ids = languages.map((language) => language.id);
  assert.deepEqual(
    ids.filter((id) => id.toLowerCase() === "ledger"),
    ["ledger"],
    "one Ledger language, with the lowercase ID `ledger`",
  );
});

test("F-0002-3: only the .ledger extension is recognised", () => {
  const language = ledgerLanguage(readManifest());
  assert.deepEqual(language.extensions, [".ledger"]);
  assert.equal(language.filenames, undefined, "no `filenames`");
  assert.equal(language.filenamePatterns, undefined, "no `filenamePatterns`");
  assert.equal(language.firstLine, undefined, "no `firstLine`");
});

test("F-0002-4: the manifest declares no code to run", () => {
  const manifest = readManifest();
  assert.equal(manifest.main, undefined, "no `main` entry point");
  assert.equal(manifest.browser, undefined, "no `browser` entry point");
  assert.equal(manifest.activationEvents, undefined, "no `activationEvents`");
});
