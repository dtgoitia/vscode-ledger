// Tests of the Ledger language configuration (F-0004): the file VS Code reads
// for comment toggling and for auto-closing and surrounding pairs.
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");

interface Language {
  id: string;
  configuration?: string;
}

interface LanguageConfiguration {
  comments?: { lineComment?: unknown; blockComment?: unknown };
  autoClosingPairs?: { open: string; close: string }[];
  surroundingPairs?: [string, string][];
}

function configurationPath(): string {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  ) as { contributes?: { languages?: Language[] } };
  const ledger = (manifest.contributes?.languages ?? []).filter(
    (language) => language.id === "ledger",
  );
  assert.equal(ledger.length, 1, "exactly one `ledger` language");
  const file = ledger[0]!.configuration;
  assert.ok(file, "the `ledger` language has a configuration");
  return path.join(root, file);
}

function readConfiguration(): LanguageConfiguration {
  return JSON.parse(
    fs.readFileSync(configurationPath(), "utf8"),
  ) as LanguageConfiguration;
}

const pairs: [string, string][] = [
  ['"', '"'],
  ["(", ")"],
  ["[", "]"],
];

function sorted(list: [string, string][]): [string, string][] {
  return [...list].sort((a, b) => a[0].localeCompare(b[0]));
}

test("F-0004-1: the ledger language's configuration comments lines with `;`", () => {
  assert.equal(
    configurationPath(),
    path.join(root, "language-configuration.json"),
  );
  assert.equal(readConfiguration().comments?.lineComment, ";");
});

test("F-0004-2: toggling removes the same `;` line comment", () => {
  assert.equal(readConfiguration().comments?.lineComment, ";");
});

test("F-0004-3: the line comment is a single marker, applied to every selected line", () => {
  assert.equal(typeof readConfiguration().comments?.lineComment, "string");
});

test("F-0004-4: there is no block comment, so Toggle Block Comment does nothing", () => {
  const comments = readConfiguration().comments ?? {};
  assert.ok(!("blockComment" in comments), "no `blockComment`");
});

test('F-0004-5: `"`, `(` and `[` are auto-closed', () => {
  const autoClosing = (readConfiguration().autoClosingPairs ?? []).map(
    (pair): [string, string] => [pair.open, pair.close],
  );
  assert.deepEqual(sorted(autoClosing), sorted(pairs));
});

test('F-0004-6: `"`, `(` and `[` surround a selection', () => {
  assert.deepEqual(
    sorted(readConfiguration().surroundingPairs ?? []),
    sorted(pairs),
  );
});
