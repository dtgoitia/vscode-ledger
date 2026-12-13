// Tests of the extension manifest (package.json).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

interface Language {
  id: string;
  aliases?: string[];
  extensions?: string[];
  filenames?: string[];
  filenamePatterns?: string[];
  firstLine?: string;
}

interface Manifest {
  main?: string;
  browser?: string;
  activationEvents?: string[];
  contributes?: { languages?: Language[] };
}

function readManifest(): Manifest {
  const file = path.join(import.meta.dirname, "..", "package.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as Manifest;
}

function contributedLanguages(manifest: Manifest): Language[] {
  return manifest.contributes?.languages ?? [];
}

function ledgerLanguage(manifest: Manifest): Language {
  const matches = contributedLanguages(manifest).filter(
    (language) => language.id === "ledger",
  );
  assert.equal(matches.length, 1, "exactly one contributed `ledger` language");
  return matches[0]!;
}

test("F-0002-1: contributes the ledger language, named Ledger, for .ledger files", () => {
  const language = ledgerLanguage(readManifest());
  assert.equal(
    language.aliases?.[0],
    "Ledger",
    "first alias is the mode name `Ledger`",
  );
  assert.ok(
    language.extensions?.includes(".ledger"),
    "`.ledger` files are recognised",
  );
});

test("F-0002-2: the language ID snippets are keyed by is exactly `ledger`", () => {
  const ids = contributedLanguages(readManifest()).map(
    (language) => language.id,
  );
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
