// Tests of the VS Code glue (F-0003): src/extension.ts runs against a fake
// `vscode` module (test/support/fake-vscode.ts), with `child_process.spawn`
// spied on.
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { register, syncBuiltinESMExports } from "node:module";
import { fake } from "./support/fake-vscode.ts";

register("./support/vscode-hook.ts", import.meta.url);
const spawn = mock.method(childProcess, "spawn");
syncBuiltinESMExports();

const extension = await import("../src/extension.ts");
type Context = Parameters<typeof extension.activate>[0];

const journals = path.join(import.meta.dirname, "fixtures", "journals");
const cleanJournal =
  "2026/01/01 Salary\n    Assets:Bank   1000 EUR\n    Income\n";

let context: { subscriptions: { dispose(): unknown }[] };

function activate(): void {
  context = { subscriptions: [] };
  extension.activate(context as unknown as Context);
}

async function waitFor(condition: () => boolean, timeoutMs = 5000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function journalCopy(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vscode-ledger-test-"));
  fs.cpSync(journals, dir, { recursive: true });
  return dir;
}

function collection() {
  assert.equal(fake.collections.length, 1, "one diagnostic collection");
  return fake.collections[0]!;
}

beforeEach(() => {
  fake.reset();
  spawn.mock.resetCalls();
});

afterEach(async () => {
  for (const disposable of context?.subscriptions ?? []) disposable.dispose();
  await extension.deactivate();
});

test("F-0003-1: saving a ledger document shows ledger's errors as diagnostics on the named lines", async () => {
  activate();
  assert.equal(collection().name, "ledger");
  const main = path.join(journals, "main.ledger");
  const sub = path.join(journals, "sub.ledger");
  fake.save(fake.document(main, "ledger"));
  await waitFor(() => collection().entries.size === 2);

  const [unbalanced, invalidDate] = collection().entries.get(sub)!;
  assert.equal(invalidDate!.range.start.line, 3, "line 4, 0-based");
  assert.equal(invalidDate!.range.start.character, 0);
  assert.equal(invalidDate!.range.end.line, 3);
  assert.ok(invalidDate!.range.end.character > 1000, "to the end of the line");
  assert.match(invalidDate!.message, /^Invalid date: 2026\/13\/45/);
  assert.equal(invalidDate!.severity, 0, "Error");
  assert.equal(invalidDate!.source, "ledger");
  assert.equal(unbalanced!.range.start.line, 2);
  assert.deepEqual(
    collection()
      .entries.get(main)!
      .map((diagnostic) => diagnostic.range.start.line),
    [4],
  );
});

test("F-0003-3: once a save checks clean, its diagnostics are cleared", async () => {
  activate();
  const dir = journalCopy();
  const main = path.join(dir, "main.ledger");
  fake.save(fake.document(main, "ledger"));
  await waitFor(() => collection().entries.size === 2);

  fs.writeFileSync(main, `include sub.ledger\n\n${cleanJournal}`);
  fs.writeFileSync(path.join(dir, "sub.ledger"), cleanJournal);
  fake.save(fake.document(main, "ledger"));
  await waitFor(() => collection().entries.size === 0);
});

test("F-0003-9: journal errors show no pop-up", async () => {
  activate();
  fake.save(fake.document(path.join(journals, "main.ledger"), "ledger"));
  await waitFor(() => collection().entries.size === 2);
  assert.deepEqual(fake.errorMessages, []);
});

test("F-0003-10: activating the extension starts no process", () => {
  activate();
  assert.equal(spawn.mock.callCount(), 0);
});

test("F-0003-10: opening or changing a ledger document starts no process", async () => {
  activate();
  const document = fake.document(path.join(journals, "main.ledger"), "ledger");
  fake.open(document);
  fake.change(document);
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(spawn.mock.callCount(), 0);
});

test("F-0003-10: saving a document that isn't a ledger file starts no process", async () => {
  activate();
  fake.save(fake.document(path.join(journals, "notes.txt"), "plaintext"));
  fake.save(
    fake.document(path.join(journals, "main.ledger"), "ledger", "untitled"),
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(spawn.mock.callCount(), 0);
});

test("F-0003-10: saving a ledger file starts its check", async () => {
  activate();
  fake.save(fake.document(path.join(journals, "clean.ledger"), "ledger"));
  await waitFor(() => spawn.mock.callCount() === 1);
});
