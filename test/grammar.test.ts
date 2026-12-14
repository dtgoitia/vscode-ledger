// Tests of the Ledger TextMate grammar (F-0001), run with the same engine
// VS Code uses (vscode-textmate with the Oniguruma regex library).
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.
// The tokenize helper lives here: any .ts file under test/ is run as a test
// file by `node --test`.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import oniguruma from "vscode-oniguruma";
import textmate from "vscode-textmate";
import type { IGrammar, StateStack } from "vscode-textmate";

const root = path.join(import.meta.dirname, "..");
const require = createRequire(import.meta.url);

interface GrammarContribution {
  language?: string;
  scopeName?: string;
  path?: string;
}

interface Manifest {
  main?: string;
  browser?: string;
  activationEvents?: string[];
  contributes?: { grammars?: GrammarContribution[] };
}

function readManifest(): Manifest {
  return JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  ) as Manifest;
}

function ledgerGrammarContribution(): GrammarContribution {
  const matches = (readManifest().contributes?.grammars ?? []).filter(
    (grammar) => grammar.language === "ledger",
  );
  assert.equal(matches.length, 1, "exactly one grammar for `ledger`");
  return matches[0]!;
}

/** The grammar file the manifest contributes for `ledger`. */
export function grammarPath(): string {
  const contributed = ledgerGrammarContribution().path;
  assert.ok(contributed, "the grammar contribution has a path");
  return path.join(root, contributed);
}

let grammarPromise: Promise<IGrammar> | undefined;

async function loadGrammar(): Promise<IGrammar> {
  const wasm = fs.readFileSync(
    require.resolve("vscode-oniguruma/release/onig.wasm"),
  );
  await oniguruma.loadWASM(wasm.buffer as ArrayBuffer);
  const file = grammarPath();
  const registry = new textmate.Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (patterns: string[]) =>
        new oniguruma.OnigScanner(patterns),
      createOnigString: (text: string) => new oniguruma.OnigString(text),
    }),
    loadGrammar: async (scopeName: string) =>
      scopeName === "source.ledger"
        ? textmate.parseRawGrammar(fs.readFileSync(file, "utf8"), file)
        : null,
  });
  const grammar = await registry.loadGrammar("source.ledger");
  assert.ok(grammar, "the source.ledger grammar loads");
  return grammar;
}

function grammar(): Promise<IGrammar> {
  grammarPromise ??= loadGrammar();
  return grammarPromise;
}

export interface Token {
  text: string;
  scopes: string[];
}

/** Tokenizes one line from the initial state. */
export async function tokenize(line: string): Promise<Token[]> {
  return tokenizeFrom(await grammar(), line, textmate.INITIAL).tokens;
}

function tokenizeFrom(
  loaded: IGrammar,
  line: string,
  state: StateStack,
): { tokens: Token[]; state: StateStack } {
  const result = loaded.tokenizeLine(line, state);
  return {
    tokens: result.tokens.map((token) => ({
      text: line.slice(token.startIndex, token.endIndex),
      scopes: token.scopes,
    })),
    state: result.ruleStack,
  };
}

/** Tokenizes lines in sequence, carrying the rule stack from line to line. */
export async function tokenizeLines(lines: string[]): Promise<Token[][]> {
  const loaded = await grammar();
  let state = textmate.INITIAL;
  return lines.map((line) => {
    const result = tokenizeFrom(loaded, line, state);
    state = result.state;
    return result.tokens;
  });
}

/** The innermost scope of a token. */
export function innermost(token: Token): string {
  return token.scopes[token.scopes.length - 1]!;
}

/**
 * The text of the tokens whose scopes include `scope`, as the contiguous runs
 * they form on the line.
 */
export async function extents(line: string, scope: string): Promise<string[]> {
  const runs: string[] = [];
  let current: string | undefined;
  for (const token of await tokenize(line)) {
    if (token.scopes.includes(scope)) {
      current = (current ?? "") + token.text;
    } else if (current !== undefined) {
      runs.push(current);
      current = undefined;
    }
  }
  if (current !== undefined) runs.push(current);
  return runs;
}

/** Asserts that `text` on `line` is exactly one run with scope `scope`. */
export async function assertScoped(
  line: string,
  text: string,
  scope: string,
): Promise<void> {
  assert.ok(
    (await extents(line, scope)).includes(text),
    `in ${JSON.stringify(line)}, ${JSON.stringify(text)} has scope ${scope} (runs: ${JSON.stringify(await extents(line, scope))})`,
  );
}

/** Asserts that no token of `line` has any scope but `source.ledger`. */
export async function assertUnscoped(line: string): Promise<void> {
  for (const token of await tokenize(line)) {
    assert.deepEqual(
      token.scopes,
      ["source.ledger"],
      `in ${JSON.stringify(line)}, ${JSON.stringify(token.text)} has no Ledger scope`,
    );
  }
}

test("F-0001-8: highlighting starts nothing but the extension's save listener", () => {
  // F-0003 adds extension code, activated by Ledger documents; activating it
  // starts no process (F-0003-10, test/extension.test.ts).
  const manifest = readManifest();
  assert.equal(manifest.browser, undefined, "no `browser` entry point");
  assert.deepEqual(manifest.activationEvents, ["onLanguage:ledger"]);
});

test("F-0001-8: the grammar is a packaged JSON file", () => {
  const contribution = ledgerGrammarContribution();
  assert.equal(contribution.scopeName, "source.ledger");
  assert.equal(contribution.path, "./syntaxes/ledger.tmLanguage.json");
  const file = grammarPath();
  assert.ok(fs.existsSync(file), "the grammar file exists");
  JSON.parse(fs.readFileSync(file, "utf8"));
  // .vscodeignore is an allowlist (T-0002): it ignores everything, then
  // re-includes what the extension needs at runtime, the grammar among it.
  const patterns = fs
    .readFileSync(path.join(root, ".vscodeignore"), "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
  assert.equal(patterns[0], "**", "everything is left out first");
  const grammarIncluded = patterns.lastIndexOf(
    "!syntaxes/ledger.tmLanguage.json",
  );
  assert.ok(grammarIncluded > 0, "the grammar is re-included");
  for (const pattern of patterns.slice(grammarIncluded + 1)) {
    assert.ok(
      pattern.startsWith("!") ||
        (!pattern.startsWith("syntaxes") && !pattern.startsWith("**")),
      `.vscodeignore pattern ${pattern} does not leave out the grammar again`,
    );
  }
});

test("F-0001-8: the grammar loads in the TextMate engine", async () => {
  await grammar();
});

const COMMENT = "comment.line.semicolon.ledger";

test("F-0001-4: a full-line comment is highlighted", async () => {
  await assertScoped("; a journal comment", "; a journal comment", COMMENT);
  await assertScoped(
    "; a journal comment",
    ";",
    "punctuation.definition.comment.ledger",
  );
});

test("F-0001-4: an indented comment is highlighted", async () => {
  await assertScoped("    ; a posting note", "; a posting note", COMMENT);
  await assertScoped("\t; a posting note", "; a posting note", COMMENT);
});

const DATE = "constant.numeric.date.ledger";
const EFFECTIVE_DATE = "constant.other.date.effective.ledger";
const CLEARED = "keyword.operator.status.cleared.ledger";
const PENDING = "keyword.operator.status.pending.ledger";
const CODE = "string.other.code.ledger";
const PAYEE = "entity.name.function.payee.ledger";

test("F-0001-1: the parts of a transaction's first line have distinct scopes", () => {
  assert.equal(
    new Set([DATE, EFFECTIVE_DATE, CLEARED, PENDING, CODE, PAYEE]).size,
    6,
  );
});

test("F-0001-1: a cleared transaction with effective date and code", async () => {
  const line = "2024-01-05=2024-01-07 * (42) Grocer Corner Shop";
  await assertScoped(line, "2024-01-05", DATE);
  await assertScoped(line, "2024-01-07", EFFECTIVE_DATE);
  await assertScoped(line, "*", CLEARED);
  await assertScoped(line, "(42)", CODE);
  await assertScoped(line, "Grocer Corner Shop", PAYEE);
});

test("F-0001-1: a pending transaction", async () => {
  const line = "2024/01/05 ! (#7) Landlord";
  await assertScoped(line, "2024/01/05", DATE);
  await assertScoped(line, "!", PENDING);
  await assertScoped(line, "(#7)", CODE);
  await assertScoped(line, "Landlord", PAYEE);
});

test("F-0001-1: an uncleared transaction, with and without a code", async () => {
  await assertScoped("2024-01-05 Grocer", "2024-01-05", DATE);
  await assertScoped("2024-01-05 Grocer", "Grocer", PAYEE);
  await assertScoped("01/05 (42) Grocer", "01/05", DATE);
  await assertScoped("01/05 (42) Grocer", "(42)", CODE);
  await assertScoped("01/05 (42) Grocer", "Grocer", PAYEE);
  assert.deepEqual(await extents("2024-01-05 Grocer", CLEARED), []);
  assert.deepEqual(await extents("2024-01-05 Grocer", PENDING), []);
});

test("F-0001-1: a cleared transaction without effective date or code", async () => {
  await assertScoped("2024.01.05 * Grocer", "2024.01.05", DATE);
  await assertScoped("2024.01.05 * Grocer", "*", CLEARED);
  await assertScoped("2024.01.05 * Grocer", "Grocer", PAYEE);
});

test("F-0001-4: a comment after a transaction's payee is highlighted", async () => {
  const line = "2024-01-05 * Grocer  ; weekly shop";
  await assertScoped(line, "Grocer", PAYEE);
  await assertScoped(line, "; weekly shop", COMMENT);
});

const ACCOUNT = "entity.name.type.account.ledger";
const VIRTUAL = "variable.other.account.virtual.ledger";
const BALANCED_VIRTUAL = "variable.other.account.virtual.balanced.ledger";

test("F-0001-2: a real account on a posting line is highlighted", async () => {
  await assertScoped("    Expenses:Food", "Expenses:Food", ACCOUNT);
  await assertScoped("  * Assets:Bank  -10 EUR", "Assets:Bank", ACCOUNT);
  await assertScoped("  * Assets:Bank  -10 EUR", "*", CLEARED);
  await assertScoped("  ! Assets:Bank  -10 EUR", "!", PENDING);
});

test("F-0001-2: virtual accounts look different from real ones", async () => {
  assert.equal(new Set([ACCOUNT, VIRTUAL, BALANCED_VIRTUAL]).size, 3);
  assert.deepEqual(await extents("    (Budget:Food)  -10 EUR", VIRTUAL), [
    "(Budget:Food)",
  ]);
  assert.deepEqual(
    await extents("    [Budget:Food]  -10 EUR", BALANCED_VIRTUAL),
    ["[Budget:Food]"],
  );
  assert.deepEqual(await extents("    (Budget:Food)  -10 EUR", ACCOUNT), []);
  assert.deepEqual(await extents("    [Budget:Food]  -10 EUR", ACCOUNT), []);
});

test("F-0001-2: an account name ends at two spaces or a tab", async () => {
  const spaces = "    Assets:Checking Account  10 EUR";
  assert.deepEqual(await extents(spaces, ACCOUNT), ["Assets:Checking Account"]);
  const tab = "    Assets:Checking\t10 EUR";
  assert.deepEqual(await extents(tab, ACCOUNT), ["Assets:Checking"]);
});

test("F-0001-2: a sub-directive keyword starts no posting", async () => {
  assert.deepEqual(await extents("    note Checking account", ACCOUNT), []);
});

test("F-0001-4: a comment after a posting is highlighted", async () => {
  const line = "    Expenses:Food  10 EUR  ; lunch";
  await assertScoped(line, "Expenses:Food", ACCOUNT);
  await assertScoped(line, "; lunch", COMMENT);
  await assertScoped("    Expenses:Food ; lunch", "; lunch", COMMENT);
});

const AMOUNT = "constant.numeric.amount.ledger";
const COMMODITY = "support.type.commodity.ledger";

async function assertAmount(
  amount: string,
  numbers: string[],
  commodities: string[],
): Promise<void> {
  const line = `    Expenses:Food  ${amount}`;
  assert.deepEqual(
    await extents(line, AMOUNT),
    numbers,
    `amounts in ${amount}`,
  );
  assert.deepEqual(
    await extents(line, COMMODITY),
    commodities,
    `commodities in ${amount}`,
  );
}

test("F-0001-3: plain, negative and decimal amounts are highlighted", async () => {
  await assertAmount("10", ["10"], []);
  await assertAmount("-10", ["-10"], []);
  await assertAmount("10.50", ["10.50"], []);
  await assertAmount("-0,5", ["-0,5"], []);
});

test("F-0001-3: amounts with thousands separators are highlighted", async () => {
  await assertAmount("1,000.00", ["1,000.00"], []);
  await assertAmount("1.000,00", ["1.000,00"], []);
  await assertAmount("-1,234,567", ["-1,234,567"], []);
});

test("F-0001-3: symbol, code and quoted commodities are highlighted", async () => {
  await assertAmount("$10", ["10"], ["$"]);
  await assertAmount("-$10", ["-", "10"], ["$"]);
  await assertAmount("$-10", ["-10"], ["$"]);
  await assertAmount("10 EUR", ["10"], ["EUR"]);
  await assertAmount("10€", ["10"], ["€"]);
  await assertAmount('10 "ACME Co"', ["10"], ['"ACME Co"']);
  await assertAmount(
    "5 AAPL @ 1,200.50 USD",
    ["5", "1,200.50"],
    ["AAPL", "USD"],
  );
});

const DIRECTIVE = "keyword.other.directive.ledger";

test("F-0001-5: account, payee, tag, include and commodity directives", async () => {
  const cases: [string, string, string][] = [
    ["account Assets:Checking Account", "Assets:Checking Account", ACCOUNT],
    ["payee Grocer Corner Shop", "Grocer Corner Shop", PAYEE],
    ["tag Receipt", "Receipt", "entity.name.tag.ledger"],
    [
      "include 2024/january.ledger",
      "2024/january.ledger",
      "string.unquoted.path.ledger",
    ],
    ["commodity EUR", "EUR", COMMODITY],
    ['commodity "ACME Co"', '"ACME Co"', COMMODITY],
  ];
  for (const [line, argument, scope] of cases) {
    const keyword = line.split(" ")[0]!;
    await assertScoped(line, keyword, DIRECTIVE);
    await assertScoped(line, argument, scope);
  }
});

test("F-0001-5: a directive's argument stops before a comment", async () => {
  const line = "account Assets:Bank  ; main account";
  assert.deepEqual(await extents(line, ACCOUNT), ["Assets:Bank"]);
  await assertScoped(line, "; main account", COMMENT);
});

test("F-0001-5: alias directives", async () => {
  const line = "alias Checking=Assets:Bank:Checking";
  await assertScoped(line, "alias", DIRECTIVE);
  await assertScoped(line, "Checking", "variable.other.alias.ledger");
  await assertScoped(line, "=", "keyword.operator.assignment.ledger");
  await assertScoped(line, "Assets:Bank:Checking", ACCOUNT);
  await assertScoped(
    "alias Food = Expenses:Food",
    "Food",
    "variable.other.alias.ledger",
  );
  await assertScoped("alias Food = Expenses:Food", "Expenses:Food", ACCOUNT);
});

test("F-0001-5: price lines", async () => {
  const line = "P 2024-01-05 12:30:00 AAPL $185.50";
  await assertScoped(line, "P", DIRECTIVE);
  await assertScoped(line, "2024-01-05", DATE);
  await assertScoped(line, "12:30:00", "constant.numeric.time.ledger");
  assert.deepEqual(await extents(line, COMMODITY), ["AAPL", "$"]);
  assert.deepEqual(await extents(line, AMOUNT), ["185.50"]);
  const plain = 'P 2024/01/05 "ACME Co" 1.000,50 EUR';
  await assertScoped(plain, "P", DIRECTIVE);
  assert.deepEqual(await extents(plain, COMMODITY), ['"ACME Co"', "EUR"]);
  assert.deepEqual(await extents(plain, AMOUNT), ["1.000,50"]);
});

test("F-0001-6: automated and periodic transactions are not highlighted", async () => {
  await assertUnscoped("= expr account =~ /^Expenses:Food/");
  await assertUnscoped("= /^Income/");
  await assertUnscoped("~ Monthly");
  await assertUnscoped("~ Every 2 weeks from 2024/01/01 to 2024/06/30");
});

test("F-0001-6: lines starting with #, %, | or * are not highlighted", async () => {
  for (const line of [
    "# hash comment ; with a semicolon",
    "% percent comment",
    "| pipe comment",
    "* star comment 2024-01-05 $10",
  ]) {
    await assertUnscoped(line);
  }
});

test("F-0001-6: indented sub-directives are not highlighted", async () => {
  for (const keyword of [
    "note Checking account",
    "alias Checking",
    "payee ^Grocer",
    'check commodity == "$"',
    'assert commodity == "$"',
    "eval 1 + 1",
    "default",
    "format $1,000.00",
    "nomarket",
  ]) {
    await assertUnscoped(`    ${keyword}`);
  }
});

test("F-0001-6: other directives are not highlighted", async () => {
  for (const line of [
    "comment",
    "This is inside a comment block",
    "end comment",
    "test",
    "end test",
    "apply account Personal",
    "end apply account",
    "year 2024",
    "Y 2024",
    "D $1,000.00",
    "N EUR",
    "bucket Assets:Checking",
    "define var=10",
  ]) {
    await assertUnscoped(line);
  }
});

test("F-0001-6: tags and metadata in comments are only comments", async () => {
  for (const line of [
    "    ; :food:groceries:",
    "    ; Receipt: 1234",
    "2024-01-05 * Grocer  ; :food:",
  ]) {
    const comment = (await tokenize(line)).filter((token) =>
      token.scopes.includes(COMMENT),
    );
    assert.ok(comment.length > 0, `${line} has a comment`);
    for (const token of comment) {
      assert.ok(
        [COMMENT, "punctuation.definition.comment.ledger"].includes(
          innermost(token),
        ),
        `in ${JSON.stringify(line)}, ${JSON.stringify(token.text)} is only a comment (scopes: ${token.scopes.join(" ")})`,
      );
    }
  }
});

function keysAtAnyDepth(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keysAtAnyDepth);
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => [
      key,
      ...keysAtAnyDepth(child),
    ]);
  }
  return [];
}

test("F-0001-7: the grammar has no rule spanning lines", () => {
  const keys = keysAtAnyDepth(
    JSON.parse(fs.readFileSync(grammarPath(), "utf8")),
  );
  assert.ok(!keys.includes("begin"), "no `begin` rule");
  assert.ok(!keys.includes("while"), "no `while` rule");
  assert.ok(!keys.includes("end"), "no `end` rule");
});

test("F-0001-7: a malformed line never changes how other lines look", async () => {
  const lines = [
    "2024-01-05 * (42 Grocer",
    "    [Budget:Food  10 EUR",
    "    (Budget:Food  10 EUR",
    '    Expenses:Food  10 "ACME',
    "2024-01-05",
    "2024-13-45x Grocer",
    "=",
    "~",
    "alias =",
    "P 2024-01-05",
    "comment",
    "2024-01-06 Landlord",
    "    Expenses:Rent  $1,000.00",
    "    Assets:Bank",
    "end comment",
    "; done",
  ];
  const carried = await tokenizeLines(lines);
  for (const [index, line] of lines.entries()) {
    assert.deepEqual(
      carried[index],
      await tokenize(line),
      `${JSON.stringify(line)} tokenizes the same on its own`,
    );
  }
});
