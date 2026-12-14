// Tests of scripts/install-extension.sh (T-0002): it packages the extension
// as a .vsix and installs it with the VS Code CLI. The CLI is a fake
// (test/fixtures/fake-code/fake-code.sh) that logs its calls and keeps a copy
// of the .vsix it gets, so the real VS Code is never touched.
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listEntries, readEntry } from "./support/zip.ts";

const root = path.join(import.meta.dirname, "..");
const script = path.join(root, "scripts", "install-extension.sh");
const fakeCode = path.join(
  import.meta.dirname,
  "fixtures",
  "fake-code",
  "fake-code.sh",
);

interface Run {
  status: number | null;
  output: string;
  /** One line per call of a fake CLI: its name, then its arguments. */
  calls: string[];
  /** The .vsix files the fake CLIs were asked to install. */
  vsixes: string[];
}

interface RunOptions {
  /** Fake CLIs to put on PATH, by name. */
  onPath?: string[];
  /** The value of VSCODE_LEDGER_CLI; a fake by that name is created. */
  override?: string;
}

/** PATH without any directory that holds a real `code` or `code-insiders`. */
function pathWithoutVsCode(): string {
  return (process.env["PATH"] ?? "")
    .split(path.delimiter)
    .filter(
      (dir) =>
        dir !== "" &&
        !["code", "code-insiders"].some((name) =>
          fs.existsSync(path.join(dir, name)),
        ),
    )
    .join(path.delimiter);
}

/** Runs the script; its temporary files are removed when the test ends. */
function runInstall(t: TestContext, options: RunOptions): Run {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "install-extension-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const bin = path.join(tmp, "bin");
  const overrideBin = path.join(tmp, "override");
  const vsixDir = path.join(tmp, "vsix");
  const log = path.join(tmp, "calls.log");
  for (const dir of [bin, overrideBin, vsixDir]) fs.mkdirSync(dir);
  for (const name of options.onPath ?? []) {
    fs.symlinkSync(fakeCode, path.join(bin, name));
  }
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    PATH: [bin, pathWithoutVsCode()].join(path.delimiter),
    FAKE_CODE_LOG: log,
    FAKE_CODE_VSIX_DIR: vsixDir,
  };
  delete env["VSCODE_LEDGER_CLI"];
  if (options.override !== undefined) {
    const cli = path.join(overrideBin, options.override);
    fs.symlinkSync(fakeCode, cli);
    env["VSCODE_LEDGER_CLI"] = cli;
  }
  const result = spawnSync("sh", [script], {
    cwd: root,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
    timeout: 120_000,
  });
  const calls = fs.existsSync(log)
    ? fs.readFileSync(log, "utf8").split("\n").filter(Boolean)
    : [];
  const vsixes = fs
    .readdirSync(vsixDir)
    .map((name) => path.join(vsixDir, name));
  return {
    status: result.status,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
    calls,
    vsixes,
  };
}

function repositoryVersion(): string {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  ) as { version: string };
  return manifest.version;
}

function packagedVersion(vsix: string): string {
  const manifest = JSON.parse(
    readEntry(vsix, "extension/package.json").toString("utf8"),
  ) as { version: string };
  return manifest.version;
}

const installCall =
  /^fake-cli --install-extension \S+\/vscode-ledger\.vsix --force$/;

test("T-0002-1: packages and installs with --force, reinstalling the same version", (t) => {
  const runs = [
    runInstall(t, { override: "fake-cli" }),
    runInstall(t, { override: "fake-cli" }),
  ];
  for (const run of runs) {
    assert.equal(run.status, 0, run.output);
    assert.equal(run.calls.length, 1, "the CLI is called once");
    assert.match(run.calls[0]!, installCall);
    assert.equal(run.vsixes.length, 1, "one .vsix is installed");
    assert.equal(packagedVersion(run.vsixes[0]!), repositoryVersion());
  }
});

test("T-0002-2: runs to the end without asking anything", (t) => {
  const run = runInstall(t, { override: "fake-cli" });
  assert.equal(run.status, 0, run.output);
  assert.doesNotMatch(run.output, /\[y\/N\]|Do you want to continue/i);
  assert.equal(run.calls.length, 1, "the install is reached");
});

interface Manifest {
  main?: string;
  contributes?: {
    languages?: { configuration?: string }[];
    grammars?: { path?: string }[];
  };
}

/** `package.json` and the files it references, relative to the root. */
function manifestFiles(): string[] {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8"),
  ) as Manifest;
  const referenced = [
    manifest.main,
    ...(manifest.contributes?.languages ?? []).map((l) => l.configuration),
    ...(manifest.contributes?.grammars ?? []).map((g) => g.path),
  ].filter((file): file is string => file !== undefined);
  return [
    ...new Set([
      "package.json",
      ...referenced.map((f) => path.posix.normalize(f)),
    ]),
  ].sort();
}

test("T-0002-3: the .vsix holds only package.json and the files it references", (t) => {
  const run = runInstall(t, { override: "fake-cli" });
  assert.equal(run.status, 0, run.output);
  assert.equal(run.vsixes.length, 1, "one .vsix is installed");
  const files = listEntries(run.vsixes[0]!)
    .filter((entry) => entry.startsWith("extension/") && !entry.endsWith("/"))
    .map((entry) => entry.slice("extension/".length))
    .sort();
  assert.deepEqual(files, manifestFiles());
});

/** The .vsix files in the working tree, outside dependencies and git. */
function vsixesInTree(dir = root): string[] {
  const skipped = new Set(["node_modules", ".git", ".worktrees"]);
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return skipped.has(entry.name) ? [] : vsixesInTree(file);
    }
    return entry.name.endsWith(".vsix") ? [path.relative(root, file)] : [];
  });
}

function calledClis(run: Run): string[] {
  return run.calls.map((call) => call.split(" ")[0]!);
}

test("T-0002-4: uses code-insiders when it is on PATH", (t) => {
  const run = runInstall(t, { onPath: ["code-insiders", "code"] });
  assert.equal(run.status, 0, run.output);
  assert.deepEqual(calledClis(run), ["code-insiders"]);
});

test("T-0002-4: uses code when code-insiders is not on PATH", (t) => {
  const run = runInstall(t, { onPath: ["code"] });
  assert.equal(run.status, 0, run.output);
  assert.deepEqual(calledClis(run), ["code"]);
});

test("T-0002-4: VSCODE_LEDGER_CLI overrides the choice", (t) => {
  const run = runInstall(t, {
    onPath: ["code-insiders", "code"],
    override: "my-code",
  });
  assert.equal(run.status, 0, run.output);
  assert.deepEqual(calledClis(run), ["my-code"]);
});

test("T-0002-4: fails, naming the options, when no VS Code CLI is found", (t) => {
  const run = runInstall(t, { onPath: [] });
  assert.notEqual(run.status, 0);
  assert.match(run.output, /VSCODE_LEDGER_CLI/);
  assert.match(run.output, /code-insiders/);
  assert.deepEqual(run.calls, []);
});

test("T-0002-4: leaves no .vsix behind in the working tree", (t) => {
  const before = vsixesInTree();
  const run = runInstall(t, { onPath: ["code"] });
  assert.equal(run.status, 0, run.output);
  assert.deepEqual(vsixesInTree(), before);
});

test("T-0002-5: README.md documents installing with the script", () => {
  const readme = fs.readFileSync(path.join(root, "README.md"), "utf8");
  assert.match(readme, /scripts\/install-extension\.sh/, "names the script");
  assert.match(readme, /dev shell/i, "runs from the dev shell");
  assert.match(readme, /`code-insiders`/, "names code-insiders");
  assert.match(readme, /`code`/, "names code");
  assert.match(readme, /VSCODE_LEDGER_CLI/, "names the override");
  assert.match(readme, /version/i, "reinstalls without a version bump");
  assert.match(readme, /reload/i, "says to reload VS Code");
});
