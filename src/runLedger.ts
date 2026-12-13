// Running one ledger check of a saved file (F-0003).

import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import path from "node:path";
import { parseLedgerErrors } from "./ledgerOutput.ts";
import type { LedgerError } from "./ledgerOutput.ts";

/** How a check ended. */
export type CheckOutcome =
  | { kind: "clean" }
  | { kind: "errors"; errors: LedgerError[] }
  | { kind: "notFound" }
  | { kind: "failed"; detail: string }
  | { kind: "unreadable"; detail: string }
  | { kind: "timedOut" }
  | { kind: "cancelled" };

export interface RunLedgerOptions {
  ledgerPath: string;
  file: string;
  timeoutMs: number;
  signal: AbortSignal;
}

/**
 * Checks `file` with `ledgerPath --args-only -f <file> stats`, run from the
 * file's directory: ledger follows the file's `include`s, and `--args-only`
 * keeps it from reading an init file or `LEDGER_*` variables.
 *
 * Aborting `signal` or running past `timeoutMs` kills the process. The promise
 * resolves only once the process has exited, so none outlives its outcome.
 */
export function runLedger(options: RunLedgerOptions): Promise<CheckOutcome> {
  const { ledgerPath, file, timeoutMs, signal } = options;
  if (signal.aborted) return Promise.resolve({ kind: "cancelled" });

  return new Promise((resolve) => {
    let child: ChildProcess;
    try {
      child = spawn(ledgerPath, ["--args-only", "-f", file, "stats"], {
        cwd: path.dirname(file),
        stdio: ["ignore", "ignore", "pipe"],
        shell: false,
        windowsHide: true,
      });
    } catch (error) {
      resolve(spawnFailure(error));
      return;
    }

    let stderr = "";
    let stopped: "cancelled" | "timedOut" | undefined;
    let spawnError: unknown;
    let settled = false;

    const stop = (why: "cancelled" | "timedOut"): void => {
      if (stopped !== undefined) return;
      stopped = why;
      child.kill("SIGKILL");
    };
    const onAbort = (): void => stop("cancelled");
    const timer = setTimeout(() => stop("timedOut"), timeoutMs);
    signal.addEventListener("abort", onAbort, { once: true });

    const finish = (outcome: CheckOutcome): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve(outcome);
    };

    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      spawnError = error;
      // A process that never started emits no `close`.
      if (child.pid === undefined) finish(spawnFailure(error));
    });
    child.on("close", (code, exitSignal) => {
      if (stopped !== undefined) finish({ kind: stopped });
      else if (spawnError !== undefined) finish(spawnFailure(spawnError));
      else finish(classify(code, exitSignal, stderr));
    });
  });
}

function spawnFailure(error: unknown): CheckOutcome {
  if ((error as NodeJS.ErrnoException).code === "ENOENT") {
    return { kind: "notFound" };
  }
  return { kind: "failed", detail: String(error) };
}

function classify(
  code: number | null,
  exitSignal: NodeJS.Signals | null,
  stderr: string,
): CheckOutcome {
  if (exitSignal !== null) {
    return { kind: "failed", detail: `ledger was killed by ${exitSignal}` };
  }
  if (code === 0) {
    return /^Error:/m.test(stderr)
      ? { kind: "unreadable", detail: firstLines(stderr) }
      : { kind: "clean" };
  }
  const errors = parseLedgerErrors(stderr);
  if (errors !== undefined && errors.length > 0) {
    return { kind: "errors", errors };
  }
  return {
    kind: "unreadable",
    detail: firstLines(stderr) || `ledger exited with code ${code}`,
  };
}

function firstLines(text: string): string {
  return text.trim().split(/\r?\n/).slice(0, 3).join("\n");
}
