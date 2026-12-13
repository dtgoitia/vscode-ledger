// Tests of reading ledger's error output (F-0003).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.
// The fixtures are ledger 3.4 output, with the journals' directory replaced
// by /journals.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { parseLedgerErrors } from "../src/ledgerOutput.ts";

function fixture(name: string): string {
  return fs.readFileSync(
    path.join(import.meta.dirname, "fixtures", "ledger-output", name),
    "utf8",
  );
}

const unbalanced = [
  "Transaction does not balance",
  "Unbalanced remainder is:",
  "15 EUR",
  "Amount to balance against:",
  "15 EUR",
].join("\n");

test("F-0003-1: an unbalanced transaction is reported at the line ledger names, with its message", () => {
  assert.deepEqual(parseLedgerErrors(fixture("unbalanced.txt")), [
    { file: "/journals/unbalanced.ledger", line: 3, message: unbalanced },
  ]);
});

test("F-0003-1: an invalid date leaves out the quoted source", () => {
  assert.deepEqual(parseLedgerErrors(fixture("invalid-date.txt")), [
    {
      file: "/journals/baddate.ledger",
      line: 1,
      message: "Invalid date: 2026/13/45",
    },
  ]);
});

test("F-0003-1: errors in an included file are reported in that file, not at the include", () => {
  const errors = parseLedgerErrors(fixture("included.txt"));
  assert.deepEqual(
    errors?.map(({ file, line }) => ({ file, line })),
    [
      { file: "/journals/sub.ledger", line: 3 },
      { file: "/journals/sub.ledger", line: 4 },
    ],
  );
});

test("F-0003-1: every error of the output is reported, in order", () => {
  assert.deepEqual(parseLedgerErrors(fixture("several.txt")), [
    {
      file: "/journals/sub.ledger",
      line: 3,
      message: [
        "Transaction does not balance",
        "Unbalanced remainder is:",
        "7 EUR",
        "Amount to balance against:",
        "10 EUR",
      ].join("\n"),
    },
    {
      file: "/journals/sub.ledger",
      line: 4,
      message: "Invalid date: 2026/13/45",
    },
    { file: "/journals/main.ledger", line: 5, message: unbalanced },
  ]);
});

test("F-0003-7: output the extension can't read gives undefined", () => {
  assert.equal(
    parseLedgerErrors('Error: Cannot read journal file "/journals/x.ledger"\n'),
    undefined,
    "an error without a location",
  );
  assert.equal(
    parseLedgerErrors("Segmentation fault\n"),
    undefined,
    "no error block",
  );
  assert.equal(
    parseLedgerErrors(
      'While parsing file "/journals/a.ledger", line 2:\nsomething odd\n',
    ),
    undefined,
    "a location with no error",
  );
});

test("F-0003-7: blank output has no errors to read", () => {
  assert.deepEqual(parseLedgerErrors(""), []);
});
