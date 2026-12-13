// The checks of saved files, and the errors they show (F-0003).

import path from "node:path";
import type { LedgerError } from "./ledgerOutput.ts";
import { runLedger } from "./runLedger.ts";
import type { CheckOutcome, RunLedgerOptions } from "./runLedger.ts";

/** What the service needs from VS Code. */
export interface CheckHost {
  settings(): { ledgerPath: string; timeoutMs: number };
  /** The files whose shown errors change; an empty array clears a file. */
  show(errorsByFile: Map<string, LedgerError[]>): void;
  /** A pop-up. */
  notify(message: string): void;
}

type Run = (options: RunLedgerOptions) => Promise<CheckOutcome>;

interface RunEntry {
  controller: AbortController;
  done: Promise<void>;
}

type Problem = "notFound" | "failed" | "unreadable" | "timedOut";

/**
 * Runs ledger on each saved file, one run per file at a time, and shows the
 * errors of every saved file's latest check: a file shows the errors that any
 * saved file's check found in it.
 *
 * Problems with ledger itself are told once each, until a check works again.
 * Journal errors are never told in a pop-up. `check` never rejects.
 */
export class CheckService {
  readonly #host: CheckHost;
  readonly #run: Run;
  /** The current run of each saved file. */
  readonly #runs = new Map<string, RunEntry>();
  /** The errors found by each saved file's latest check, per file. */
  readonly #results = new Map<string, Map<string, LedgerError[]>>();
  /** The errors shown per file. */
  #shown = new Map<string, LedgerError[]>();
  /** The problems the user has been told about since ledger last worked. */
  readonly #told = new Set<Problem>();

  constructor(host: CheckHost, run: Run = runLedger) {
    this.#host = host;
    this.#run = run;
  }

  /** Checks a saved file, stopping its check that is still running. */
  async check(file: string): Promise<void> {
    const previous = this.#runs.get(file);
    const controller = new AbortController();
    let release!: () => void;
    const done = new Promise<void>((resolve) => {
      release = resolve;
    });
    const entry: RunEntry = { controller, done };
    this.#runs.set(file, entry);
    previous?.controller.abort();

    try {
      // The previous run's process has exited before this one starts.
      await previous?.done;
      if (controller.signal.aborted) return;
      const settings = this.#host.settings();
      const outcome = await this.#run({
        ...settings,
        file,
        signal: controller.signal,
      });
      if (this.#runs.get(file) !== entry || controller.signal.aborted) return;
      this.#apply(file, outcome, settings);
    } catch (error) {
      this.#tell(
        "failed",
        `The ledger check of ${name(file)} failed: ${error}`,
      );
    } finally {
      if (this.#runs.get(file) === entry) this.#runs.delete(file);
      release();
    }
  }

  /** Stops every check, once their processes have exited. */
  async dispose(): Promise<void> {
    const runs = [...this.#runs.values()];
    for (const run of runs) run.controller.abort();
    await Promise.all(runs.map((run) => run.done));
  }

  #apply(
    file: string,
    outcome: CheckOutcome,
    settings: { ledgerPath: string; timeoutMs: number },
  ): void {
    switch (outcome.kind) {
      case "clean":
        this.#told.clear();
        this.#results.delete(file);
        this.#refresh();
        return;
      case "errors":
        this.#told.clear();
        this.#results.set(file, groupByFile(outcome.errors));
        this.#refresh();
        return;
      case "notFound":
        this.#tell(
          "notFound",
          `ledger was not found ("${settings.ledgerPath}"). Set ledger.executablePath to the ledger executable to check journals on save.`,
        );
        return;
      case "failed":
        this.#tell(
          "failed",
          `ledger failed while checking ${name(file)}: ${outcome.detail}`,
        );
        return;
      case "unreadable":
        this.#tell(
          "unreadable",
          `Couldn't read ledger's output while checking ${name(file)}: ${outcome.detail}`,
        );
        return;
      case "timedOut":
        this.#tell(
          "timedOut",
          `The ledger check of ${name(file)} took longer than ${settings.timeoutMs / 1000} s and was stopped.`,
        );
        return;
      case "cancelled":
        return;
    }
  }

  /** Shows the errors of every saved file's latest check, where they changed. */
  #refresh(): void {
    const union = new Map<string, LedgerError[]>();
    for (const byFile of this.#results.values()) {
      for (const [file, errors] of byFile) {
        const shown = union.get(file) ?? [];
        for (const error of errors) {
          if (!shown.some((e) => sameError(e, error))) shown.push(error);
        }
        union.set(file, shown);
      }
    }

    const changed = new Map<string, LedgerError[]>();
    for (const [file, errors] of union) {
      if (!sameErrors(this.#shown.get(file), errors)) changed.set(file, errors);
    }
    for (const file of this.#shown.keys()) {
      if (!union.has(file)) changed.set(file, []);
    }
    this.#shown = union;
    if (changed.size > 0) this.#host.show(changed);
  }

  #tell(problem: Problem, message: string): void {
    if (this.#told.has(problem)) return;
    this.#told.add(problem);
    this.#host.notify(message);
  }
}

function groupByFile(errors: LedgerError[]): Map<string, LedgerError[]> {
  const byFile = new Map<string, LedgerError[]>();
  for (const error of errors) {
    byFile.set(error.file, [...(byFile.get(error.file) ?? []), error]);
  }
  return byFile;
}

function sameError(a: LedgerError, b: LedgerError): boolean {
  return a.file === b.file && a.line === b.line && a.message === b.message;
}

function sameErrors(a: LedgerError[] | undefined, b: LedgerError[]): boolean {
  return (
    a !== undefined &&
    a.length === b.length &&
    a.every((error, i) => sameError(error, b[i]!))
  );
}

function name(file: string): string {
  return path.basename(file);
}
