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
import type { IGrammar, IRawTheme, StateStack } from "vscode-textmate";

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
// A cleared transaction's payee (F-0005); pending and uncleared ones get PAYEE.
const CLEARED_PAYEE = "entity.name.tag.payee.cleared.ledger";

test("F-0001-1: the parts of a transaction's first line have distinct scopes", () => {
  assert.equal(
    new Set([
      DATE,
      EFFECTIVE_DATE,
      CLEARED,
      PENDING,
      CODE,
      PAYEE,
      CLEARED_PAYEE,
    ]).size,
    7,
  );
});

test("F-0001-1: a cleared transaction with effective date and code", async () => {
  const line = "2024-01-05=2024-01-07 * (42) Grocer Corner Shop";
  await assertScoped(line, "2024-01-05", DATE);
  await assertScoped(line, "2024-01-07", EFFECTIVE_DATE);
  await assertScoped(line, "*", CLEARED);
  await assertScoped(line, "(42)", CODE);
  await assertScoped(line, "Grocer Corner Shop", CLEARED_PAYEE);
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
  await assertScoped("2024.01.05 * Grocer", "Grocer", CLEARED_PAYEE);
});

test("F-0001-4: a comment after a transaction's payee is highlighted", async () => {
  const line = "2024-01-05 * Grocer  ; weekly shop";
  await assertScoped(line, "Grocer", CLEARED_PAYEE);
  await assertScoped(line, "; weekly shop", COMMENT);
});

/** The scope lists of the tokens that make up `text` on `line`. */
async function scopesOf(line: string, text: string): Promise<string[][]> {
  const start = line.indexOf(text);
  assert.ok(
    start >= 0,
    `${JSON.stringify(text)} is on ${JSON.stringify(line)}`,
  );
  const end = start + text.length;
  const scopes: string[][] = [];
  let offset = 0;
  for (const token of await tokenize(line)) {
    const tokenEnd = offset + token.text.length;
    if (offset < end && tokenEnd > start) scopes.push(token.scopes);
    offset = tokenEnd;
  }
  return scopes;
}

const CLEARED_LINES: [string, string][] = [
  ["2024-01-05 * Grocer", "Grocer"],
  ["2024-01-05=2024-01-07 * Grocer Corner Shop", "Grocer Corner Shop"],
  ["2024/01/05 * (42) Grocer Corner Shop", "Grocer Corner Shop"],
  ["01/05 * Grocer  ; weekly shop", "Grocer"],
];

const NOT_CLEARED_LINES: [string, string][] = [
  ["2024-01-05 ! Grocer", "Grocer"],
  ["2024-01-05 Grocer", "Grocer"],
  ["2024-01-05=2024-01-07 ! Grocer Corner Shop", "Grocer Corner Shop"],
  ["2024/01/05 (42) Grocer Corner Shop", "Grocer Corner Shop"],
  ["01/05 ! Grocer  ; weekly shop", "Grocer"],
];

test("F-0005-1: a cleared transaction's payee has its own scope", async () => {
  assert.notEqual(CLEARED_PAYEE, PAYEE);
  for (const [line, payee] of CLEARED_LINES) {
    assert.deepEqual(await extents(line, CLEARED_PAYEE), [payee], line);
    assert.deepEqual(await extents(line, PAYEE), [], line);
  }
});

test("F-0005-1: pending and uncleared payees don't have the cleared scope", async () => {
  for (const [line, payee] of NOT_CLEARED_LINES) {
    assert.deepEqual(await extents(line, PAYEE), [payee], line);
    assert.deepEqual(await extents(line, CLEARED_PAYEE), [], line);
  }
});

test("F-0005-2: pending and uncleared payees are highlighted the same way", async () => {
  const pairs: [string, string, string][] = [
    ["2024-01-05 ! Grocer", "2024-01-05 Grocer", "Grocer"],
    ["2024-01-05 ! (42) Landlord", "2024-01-05 (42) Landlord", "Landlord"],
    [
      "2024-01-05 ! Grocer Corner Shop  ; weekly",
      "2024-01-05 Grocer Corner Shop  ; weekly",
      "Grocer Corner Shop",
    ],
  ];
  for (const [pending, uncleared, payee] of pairs) {
    const scopes = await scopesOf(pending, payee);
    assert.ok(scopes.length > 0, pending);
    assert.deepEqual(scopes, await scopesOf(uncleared, payee), pending);
  }
});

test("F-0005-4: each part of a cleared or pending first line has its own scope", async () => {
  const cases: [string, string, string, string][] = [
    ["2024-01-05=2024-01-07 * (42) Grocer", "*", CLEARED, CLEARED_PAYEE],
    ["2024-01-05=2024-01-07 ! (42) Grocer", "!", PENDING, PAYEE],
  ];
  for (const [line, marker, markerScope, payeeScope] of cases) {
    const parts: [string, string][] = [
      ["2024-01-05", DATE],
      ["2024-01-07", EFFECTIVE_DATE],
      [marker, markerScope],
      ["(42)", CODE],
      ["Grocer", payeeScope],
    ];
    for (const [text, scope] of parts) {
      assert.deepEqual(await extents(line, scope), [text], `${line}: ${text}`);
    }
  }
  assert.equal(
    new Set([
      DATE,
      EFFECTIVE_DATE,
      CLEARED,
      PENDING,
      CODE,
      PAYEE,
      CLEARED_PAYEE,
    ]).size,
    7,
  );
});

const themesDir = path.join(import.meta.dirname, "fixtures", "themes");

/** Parses JSON with comments and trailing commas, as VS Code themes are. */
function parseJsonc(text: string): unknown {
  let plain = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (char === '"') {
      const start = i;
      for (i++; text[i] !== '"'; i++) if (text[i] === "\\") i++;
      plain += text.slice(start, i + 1);
    } else if (text.startsWith("//", i)) {
      while (i < text.length && text[i] !== "\n") i++;
      plain += "\n";
    } else if (text.startsWith("/*", i)) {
      i = text.indexOf("*/", i + 2) + 1;
    } else {
      plain += char;
    }
  }
  return JSON.parse(plain.replace(/,(\s*[}\]])/g, "$1"));
}

interface ThemeFile {
  include?: string;
  colors?: Record<string, string>;
  tokenColors?: IRawTheme["settings"];
}

/**
 * A theme fixture as vscode-textmate takes it, its `include` chain resolved
 * the way VS Code does: an included theme's rules come first, and the
 * editor's foreground is the default colour.
 */
function loadTheme(file: string): IRawTheme {
  const rules: IRawTheme["settings"][] = [];
  let foreground: string | undefined;
  let name: string | undefined = file;
  while (name !== undefined) {
    const theme = parseJsonc(
      fs.readFileSync(path.join(themesDir, name), "utf8"),
    ) as ThemeFile;
    rules.unshift(theme.tokenColors ?? []);
    foreground ??= theme.colors?.["editor.foreground"];
    name = theme.include && path.basename(theme.include);
  }
  assert.ok(foreground, `${file} sets editor.foreground`);
  return {
    name: file,
    settings: [{ settings: { foreground } }, ...rules.flat()],
  };
}

/**
 * The colour `themeFile` gives `text` on `line`, resolved by vscode-textmate
 * from the token's metadata, as VS Code colours TextMate tokens.
 */
async function themeForeground(
  themeFile: string,
  line: string,
  text: string,
): Promise<string> {
  const file = grammarPath();
  const registry = new textmate.Registry({
    onigLib: Promise.resolve({
      createOnigScanner: (patterns: string[]) =>
        new oniguruma.OnigScanner(patterns),
      createOnigString: (value: string) => new oniguruma.OnigString(value),
    }),
    loadGrammar: async (scopeName: string) =>
      scopeName === "source.ledger"
        ? textmate.parseRawGrammar(fs.readFileSync(file, "utf8"), file)
        : null,
  });
  registry.setTheme(loadTheme(themeFile));
  await grammar(); // loads the Oniguruma WASM once
  const loaded = await registry.loadGrammar("source.ledger");
  assert.ok(loaded, "the source.ledger grammar loads");
  const start = line.indexOf(text);
  assert.ok(
    start >= 0,
    `${JSON.stringify(text)} is on ${JSON.stringify(line)}`,
  );
  const tokens = loaded.tokenizeLine2(line, textmate.INITIAL).tokens;
  const colours = new Set<string>();
  for (let i = 0; i < tokens.length; i += 2) {
    const tokenStart = tokens[i]!;
    const tokenEnd = i + 2 < tokens.length ? tokens[i + 2]! : line.length;
    if (tokenStart < start + text.length && tokenEnd > start) {
      // The foreground colour's index sits in bits 15 to 23 of the metadata.
      const index = (tokens[i + 1]! & 0xff8000) >>> 15;
      colours.add(registry.getColorMap()[index]!.toUpperCase());
    }
  }
  assert.equal(colours.size, 1, `${JSON.stringify(text)} has one colour`);
  return [...colours][0]!;
}

test("F-0005-3: in the default themes, cleared payees have their own colour", async () => {
  for (const theme of ["dark_modern.json", "light_modern.json"]) {
    const cleared = await themeForeground(
      theme,
      "2024-01-05 * Grocer",
      "Grocer",
    );
    const pending = await themeForeground(
      theme,
      "2024-01-05 ! Grocer",
      "Grocer",
    );
    const uncleared = await themeForeground(
      theme,
      "2024-01-05 Grocer",
      "Grocer",
    );
    // The space after the date has no Ledger scope: the editor's foreground.
    const plain = await themeForeground(theme, "2024-01-05 Grocer", " ");
    assert.notEqual(cleared, pending, `${theme}: cleared vs pending`);
    assert.notEqual(cleared, uncleared, `${theme}: cleared vs uncleared`);
    // Both payees are actually coloured, not left in the editor's foreground.
    assert.notEqual(cleared, plain, `${theme}: cleared payee is coloured`);
    assert.notEqual(pending, plain, `${theme}: pending payee is coloured`);
  }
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

test("F-0005-5: a posting's marker doesn't change how its account looks", async () => {
  for (const account of ["Assets:Bank", "(Budget:Food)", "[Budget:Food]"]) {
    const unmarked = await scopesOf(`    ${account}  -10 EUR`, account);
    assert.ok(unmarked.length > 0, account);
    for (const marker of ["*", "!"]) {
      const line = `  ${marker} ${account}  -10 EUR`;
      assert.deepEqual(await scopesOf(line, account), unmarked, line);
    }
  }
});

test("F-0005-5: no posting token has a payee scope", async () => {
  for (const line of [
    "    Expenses:Food  10 EUR",
    "  * Assets:Bank  -10 EUR",
    "  ! Assets:Bank  -10 EUR  ; pending transfer",
    "  * (Budget:Food)  -10 EUR",
    "  ! [Budget:Food]  -10 EUR",
  ]) {
    for (const token of await tokenize(line)) {
      for (const scope of [PAYEE, CLEARED_PAYEE]) {
        assert.ok(!token.scopes.includes(scope), `${line}: ${token.text}`);
      }
    }
  }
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
