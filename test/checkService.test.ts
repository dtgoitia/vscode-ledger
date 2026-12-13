// Tests of running ledger on a saved file and of the checks kept per saved
// file (F-0003), with the real ledger and with fake ledger scripts.
// Each test name starts with the ID of the acceptance criterion it covers,
// so a single criterion runs with `node --test --test-name-pattern '<ID>'`.

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runLedger } from "../src/runLedger.ts";
import type { CheckOutcome, RunLedgerOptions } from "../src/runLedger.ts";
import { CheckService } from "../src/checkService.ts";
import type { CheckHost } from "../src/checkService.ts";
import type { LedgerError } from "../src/ledgerOutput.ts";

const fixtures = path.join(import.meta.dirname, "fixtures");
const journals = path.join(fixtures, "journals");
const fakes = path.join(fixtures, "fake-ledger");

function journal(name: string): string {
  return path.join(journals, name);
}

function fake(name: string): string {
  return path.join(fakes, name);
}

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "vscode-ledger-test-"));
}

/** Writes an executable shell script and returns its path. */
function script(dir: string, name: string, body: string): string {
  const file = path.join(dir, name);
  fs.writeFileSync(file, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  return file;
}

/** Sets environment variables for the duration of `body`. */
async function withEnv<T>(
  vars: Record<string, string>,
  body: () => Promise<T>,
): Promise<T> {
  const saved = Object.fromEntries(
    Object.keys(vars).map((key) => [key, process.env[key]]),
  );
  Object.assign(process.env, vars);
  try {
    return await body();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** The PIDs the slow fake ledger recorded in `file`. */
function readPids(file: string): number[] {
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter((line) => line !== "")
    .map(Number);
}

async function waitFor(
  condition: () => boolean,
  timeoutMs = 5000,
): Promise<void> {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > timeoutMs) throw new Error("timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

function run(
  ledgerPath: string,
  file: string,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<CheckOutcome> {
  return runLedger({
    ledgerPath,
    file,
    timeoutMs: options.timeoutMs ?? 30_000,
    signal: options.signal ?? new AbortController().signal,
  });
}

// --- runLedger -----------------------------------------------------------------------------

test("F-0003-2: ledger is run on the saved file only, with no init file, from its directory", async () => {
  const dir = tempDir();
  const record = path.join(dir, "record");
  const ledger = script(
    dir,
    "ledger",
    `printf '%s\\n' "$@" >"${record}"; pwd >>"${record}"`,
  );
  const file = journal("main.ledger");
  assert.deepEqual(await run(ledger, file), { kind: "clean" });
  assert.deepEqual(fs.readFileSync(record, "utf8").split("\n"), [
    "--args-only",
    "-f",
    file,
    "stats",
    fs.realpathSync(journals),
    "",
  ]);
});

test("F-0003-2: the real ledger reports errors only in the saved file and the files it includes", async () => {
  const outcome = await run("ledger", journal("main.ledger"));
  assert.equal(outcome.kind, "errors");
  assert.ok(outcome.kind === "errors");
  assert.deepEqual(
    [...new Set(outcome.errors.map((error) => path.basename(error.file)))],
    ["sub.ledger", "main.ledger"],
  );
});

test("F-0003-5: no ledger process is left once a check finishes", async () => {
  const pids = path.join(tempDir(), "pids");
  const outcome = await withEnv(
    { FAKE_LEDGER_PIDS: pids, FAKE_LEDGER_SECONDS: "0" },
    () => run(fake("slow.sh"), journal("clean.ledger")),
  );
  assert.deepEqual(outcome, { kind: "clean" });
  assert.equal(readPids(pids).length, 1);
  assert.ok(!isAlive(readPids(pids)[0]!), "the process is gone");
});

test("F-0003-5: no ledger process is left once a check is stopped", async () => {
  const pids = path.join(tempDir(), "pids");
  const controller = new AbortController();
  const outcome = await withEnv({ FAKE_LEDGER_PIDS: pids }, async () => {
    const running = run(fake("slow.sh"), journal("clean.ledger"), {
      signal: controller.signal,
    });
    await waitFor(() => readPids(pids).length === 1);
    assert.ok(isAlive(readPids(pids)[0]!), "the process runs");
    controller.abort();
    return running;
  });
  assert.deepEqual(outcome, { kind: "cancelled" });
  assert.ok(!isAlive(readPids(pids)[0]!), "the process is gone");
});

test("F-0003-5: an already stopped check starts no process", async () => {
  const pids = path.join(tempDir(), "pids");
  const controller = new AbortController();
  controller.abort();
  const outcome = await withEnv({ FAKE_LEDGER_PIDS: pids }, () =>
    run(fake("slow.sh"), journal("clean.ledger"), {
      signal: controller.signal,
    }),
  );
  assert.deepEqual(outcome, { kind: "cancelled" });
  assert.deepEqual(readPids(pids), []);
});

test("F-0003-6: a check running past its time limit is stopped, and leaves no process", async () => {
  const pids = path.join(tempDir(), "pids");
  const start = Date.now();
  const outcome = await withEnv({ FAKE_LEDGER_PIDS: pids }, () =>
    run(fake("slow.sh"), journal("clean.ledger"), { timeoutMs: 1000 }),
  );
  assert.deepEqual(outcome, { kind: "timedOut" });
  assert.ok(Date.now() - start < 5000, "stopped soon after the limit");
  assert.ok(!isAlive(readPids(pids)[0]!), "the process is gone");
});

test("F-0003-7: a missing ledger is reported as not found", async () => {
  const missing = path.join(tempDir(), "no-such-ledger");
  assert.deepEqual(await run(missing, journal("clean.ledger")), {
    kind: "notFound",
  });
});

test("F-0003-7: a crashing ledger is reported as failed", async () => {
  const outcome = await run(fake("crash.sh"), journal("clean.ledger"));
  assert.equal(outcome.kind, "failed");
});

test("F-0003-7: output the extension can't read is reported as unreadable", async () => {
  const outcome = await run(fake("garbage.sh"), journal("clean.ledger"));
  assert.equal(outcome.kind, "unreadable");
});

test("F-0003-7: a clean exit that still prints an error is unreadable", async () => {
  const ledger = script(tempDir(), "ledger", 'echo "Error: odd" >&2; exit 0');
  const outcome = await run(ledger, journal("clean.ledger"));
  assert.equal(outcome.kind, "unreadable");
});

test("F-0003-8: by default, the ledger found on the PATH is run", async () => {
  const dir = tempDir();
  const marker = path.join(dir, "ran");
  script(dir, "ledger", `touch "${marker}"`);
  const r = recorder("ledger"); // the manifest's default `ledger.executablePath`
  const service = new CheckService(r.host);
  await withEnv(
    { PATH: `${dir}${path.delimiter}${process.env["PATH"] ?? ""}` },
    () => service.check(journal("main.ledger")),
  );
  assert.ok(fs.existsSync(marker), "the ledger first on the PATH ran");
  assert.equal(r.current.size, 0, "its clean result, not the real ledger's");
  await service.dispose();
});

test("F-0003-8: a configured path is used as given", async () => {
  const dir = tempDir();
  const marker = path.join(dir, "ran");
  const ledger = script(dir, "my-ledger", `touch "${marker}"`);
  assert.deepEqual(await run(ledger, journal("clean.ledger")), {
    kind: "clean",
  });
  assert.ok(fs.existsSync(marker), "the configured ledger ran");
});

// --- CheckService --------------------------------------------------------------------------

interface Recorder {
  host: CheckHost;
  settings: { ledgerPath: string; timeoutMs: number };
  /** Every `show` call, in order. */
  shows: Map<string, LedgerError[]>[];
  /** The errors shown per file, after every `show` so far. */
  current: Map<string, LedgerError[]>;
  notes: string[];
}

function recorder(ledgerPath = "ledger", timeoutMs = 30_000): Recorder {
  const settings = { ledgerPath, timeoutMs };
  const shows: Map<string, LedgerError[]>[] = [];
  const current = new Map<string, LedgerError[]>();
  const notes: string[] = [];
  const host: CheckHost = {
    settings: () => ({ ...settings }),
    show: (errorsByFile) => {
      shows.push(new Map(errorsByFile));
      for (const [file, errors] of errorsByFile) {
        if (errors.length === 0) current.delete(file);
        else current.set(file, errors);
      }
    },
    notify: (message) => notes.push(message),
  };
  return { host, settings, shows, current, notes };
}

/** A copy of the journal fixtures that a test can change. */
function journalCopy(): string {
  const dir = tempDir();
  fs.cpSync(journals, dir, { recursive: true });
  return dir;
}

const cleanJournal =
  "2026/01/01 Salary\n    Assets:Bank   1000 EUR\n    Income\n";

test("F-0003-1: a check shows ledger's errors at the files and lines it names", async () => {
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(journal("main.ledger"));
  const lines = (name: string) =>
    r.current.get(journal(name))?.map((error) => error.line);
  assert.deepEqual(lines("sub.ledger"), [3, 4]);
  assert.deepEqual(lines("main.ledger"), [5]);
  assert.match(
    r.current.get(journal("sub.ledger"))![1]!.message,
    /^Invalid date: 2026\/13\/45/,
  );
  await service.dispose();
});

test("F-0003-2: saving a file never shows errors of a file it doesn't include", async () => {
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(journal("main.ledger"));
  assert.deepEqual(
    [...r.current.keys()].sort(),
    [journal("main.ledger"), journal("sub.ledger")].sort(),
  );
  for (const shown of r.shows) {
    assert.ok(!shown.has(journal("unrelated.ledger")));
  }
  await service.dispose();
});

test("F-0003-3: once a save checks clean, the errors it showed are cleared", async () => {
  const dir = journalCopy();
  const main = path.join(dir, "main.ledger");
  const sub = path.join(dir, "sub.ledger");
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(main);
  assert.equal(r.current.size, 2);

  fs.writeFileSync(main, `include sub.ledger\n\n${cleanJournal}`);
  fs.writeFileSync(sub, cleanJournal);
  await service.check(main);
  assert.deepEqual(
    r.shows.at(-1),
    new Map([
      [main, []],
      [sub, []],
    ]),
  );
  assert.equal(r.current.size, 0);
  await service.dispose();
});

test("F-0003-3: another saved file's errors stay when one checks clean", async () => {
  const dir = journalCopy();
  const main = path.join(dir, "main.ledger");
  const unrelated = path.join(dir, "unrelated.ledger");
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(unrelated);
  await service.check(main);
  fs.writeFileSync(main, cleanJournal);
  await service.check(main);
  assert.ok(!r.shows.at(-1)!.has(unrelated), "unrelated is not touched");
  assert.deepEqual([...r.current.keys()], [unrelated]);
  await service.dispose();
});

test("F-0003-3: errors in a file included by two saved files stay until both check clean", async () => {
  const dir = tempDir();
  const shared = path.join(dir, "shared.ledger");
  const a = path.join(dir, "a.ledger");
  const b = path.join(dir, "b.ledger");
  fs.copyFileSync(journal("unrelated.ledger"), shared);
  fs.writeFileSync(a, "include shared.ledger\n");
  fs.writeFileSync(b, "include shared.ledger\n");
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(a);
  await service.check(b);
  assert.equal(r.current.get(shared)?.length, 1, "shown once, not twice");
  fs.writeFileSync(a, cleanJournal);
  await service.check(a);
  assert.equal(r.current.get(shared)?.length, 1, "b still shows it");
  fs.writeFileSync(b, cleanJournal);
  await service.check(b);
  assert.equal(r.current.has(shared), false);
  await service.dispose();
});

test("F-0003-4: saving during a check stops it, and only the latest save's results are shown", async () => {
  const file = journal("main.ledger");
  const stale: LedgerError = { file, line: 1, message: "stale" };
  const latest: LedgerError = { file, line: 2, message: "latest" };
  let calls = 0;
  const signals: AbortSignal[] = [];
  const run = (options: RunLedgerOptions): Promise<CheckOutcome> => {
    calls += 1;
    signals.push(options.signal);
    if (calls === 1) {
      // A check that ends with results even though it was stopped.
      return new Promise((resolve) =>
        options.signal.addEventListener("abort", () =>
          resolve({ kind: "errors", errors: [stale] }),
        ),
      );
    }
    return Promise.resolve({ kind: "errors", errors: [latest] });
  };
  const r = recorder();
  const service = new CheckService(r.host, run);
  const first = service.check(file);
  await waitFor(() => calls === 1);
  const second = service.check(file);
  await Promise.all([first, second]);
  assert.equal(signals[0]!.aborted, true, "the first check was stopped");
  assert.deepEqual(r.shows, [new Map([[file, [latest]]])]);
  await service.dispose();
});

test("F-0003-4: a re-save stops the running ledger process", async () => {
  const pids = path.join(tempDir(), "pids");
  const r = recorder(fake("slow.sh"));
  const service = new CheckService(r.host);
  await withEnv({ FAKE_LEDGER_PIDS: pids }, async () => {
    const first = service.check(journal("clean.ledger"));
    await waitFor(() => readPids(pids).length === 1);
    process.env["FAKE_LEDGER_SECONDS"] = "0";
    try {
      await service.check(journal("clean.ledger"));
    } finally {
      delete process.env["FAKE_LEDGER_SECONDS"];
    }
    await first;
  });
  assert.equal(readPids(pids).length, 2);
  assert.ok(readPids(pids).every((pid) => !isAlive(pid)));
  await service.dispose();
});

test("F-0003-5: at most one ledger process runs per saved file, and none after dispose", async () => {
  const pids = path.join(tempDir(), "pids");
  const r = recorder(fake("slow.sh"));
  const service = new CheckService(r.host);
  await withEnv({ FAKE_LEDGER_PIDS: pids }, async () => {
    const checks: Promise<void>[] = [];
    for (let n = 1; n <= 3; n += 1) {
      checks.push(service.check(journal("clean.ledger")));
      await waitFor(() => readPids(pids).length === n);
      assert.equal(
        readPids(pids).filter(isAlive).length,
        1,
        `one live process after save ${n}`,
      );
    }
    const other = service.check(journal("main.ledger"));
    await waitFor(() => readPids(pids).length === 4);
    assert.equal(readPids(pids).filter(isAlive).length, 2, "one per file");
    await service.dispose();
    await Promise.all([...checks, other]);
  });
  assert.ok(readPids(pids).every((pid) => !isAlive(pid)));
});

test("F-0003-6: a check past the time limit is stopped and the user is told once", async () => {
  const pids = path.join(tempDir(), "pids");
  const r = recorder(fake("slow.sh"), 1000);
  const service = new CheckService(r.host);
  await withEnv({ FAKE_LEDGER_PIDS: pids }, () =>
    service.check(journal("clean.ledger")),
  );
  assert.equal(r.notes.length, 1);
  assert.match(r.notes[0]!, /1 s/);
  assert.ok(!isAlive(readPids(pids)[0]!));
  await service.dispose();
});

test("F-0003-7: a missing ledger is reported once, until a check works again", async () => {
  const r = recorder(path.join(tempDir(), "no-such-ledger"));
  const service = new CheckService(r.host);
  await service.check(journal("clean.ledger"));
  await service.check(journal("clean.ledger"));
  assert.equal(r.notes.length, 1);
  assert.match(r.notes[0]!, /ledger\.executablePath/);

  r.settings.ledgerPath = "ledger";
  await service.check(journal("clean.ledger"));
  r.settings.ledgerPath = path.join(tempDir(), "no-such-ledger");
  await service.check(journal("clean.ledger"));
  assert.equal(r.notes.length, 2, "told again after ledger worked");
  await service.dispose();
});

test("F-0003-7: a crash and unreadable output are each reported once", async () => {
  const r = recorder(fake("crash.sh"));
  const service = new CheckService(r.host);
  await service.check(journal("clean.ledger"));
  await service.check(journal("clean.ledger"));
  r.settings.ledgerPath = fake("garbage.sh");
  await service.check(journal("clean.ledger"));
  await service.check(journal("clean.ledger"));
  assert.equal(r.notes.length, 2);
  await service.dispose();
});

test("F-0003-7: a failed check keeps the errors shown and never rejects", async () => {
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(journal("main.ledger"));
  const shows = r.shows.length;
  r.settings.ledgerPath = fake("garbage.sh");
  await service.check(journal("main.ledger"));
  assert.equal(r.shows.length, shows, "show is not called");
  assert.equal(r.current.size, 2);

  const throwing = new CheckService(r.host, () => {
    throw new Error("boom");
  });
  await throwing.check(journal("main.ledger"));
  await service.dispose();
  await throwing.dispose();
});

test("F-0003-9: journal errors never show a pop-up", async () => {
  const r = recorder();
  const service = new CheckService(r.host);
  await service.check(journal("main.ledger"));
  await service.check(journal("unrelated.ledger"));
  await service.check(journal("main.ledger"));
  assert.ok(r.current.size > 0);
  assert.deepEqual(r.notes, []);
  await service.dispose();
});
