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

interface Setting {
  type?: string;
  default?: unknown;
  minimum?: number;
  description?: string;
  markdownDescription?: string;
}

interface Manifest {
  main?: string;
  browser?: string;
  activationEvents?: string[];
  contributes?: {
    languages?: Language[];
    configuration?: { properties?: Record<string, Setting> };
  };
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

test("F-0002-4: recognising Ledger files starts nothing but the extension's save listener", () => {
  // F-0003 adds extension code, activated by Ledger documents; activating it
  // starts no process (F-0003-10, test/extension.test.ts).
  const manifest = readManifest();
  assert.equal(manifest.browser, undefined, "no `browser` entry point");
  assert.deepEqual(manifest.activationEvents, ["onLanguage:ledger"]);
});

function setting(name: string): Setting {
  const found = readManifest().contributes?.configuration?.properties?.[name];
  assert.ok(found, `the \`${name}\` setting is contributed`);
  return found;
}

test("F-0003-6: the check's time limit is a setting, 30 s by default", () => {
  const timeout = setting("ledger.checkTimeoutSeconds");
  assert.equal(timeout.type, "number");
  assert.equal(timeout.default, 30);
  assert.equal(timeout.minimum, 1);
});

test("F-0003-8: the path to ledger is a setting, found on the PATH by default", () => {
  const executable = setting("ledger.executablePath");
  assert.equal(executable.type, "string");
  assert.equal(executable.default, "ledger", "a bare name, looked up on PATH");
});

test("F-0003-10: the extension activates only for Ledger documents", () => {
  const manifest = readManifest();
  assert.deepEqual(manifest.activationEvents, ["onLanguage:ledger"]);
  assert.equal(manifest.main, "./dist/extension.cjs");
});
