// The extension's entry point: checks Ledger journals on save (F-0003).
// The only module that imports `vscode`; the rest is plain Node.

import * as vscode from "vscode";
import { CheckService } from "./checkService.ts";
import type { LedgerError } from "./ledgerOutput.ts";

let service: CheckService | undefined;

/**
 * Registers the save listener and the `ledger` diagnostic collection.
 * Activation itself starts no process: a check runs only on save.
 */
export function activate(context: vscode.ExtensionContext): void {
  const diagnostics = vscode.languages.createDiagnosticCollection("ledger");
  const checks = new CheckService({
    settings: () => {
      const configuration = vscode.workspace.getConfiguration("ledger");
      const seconds = configuration.get<number>("checkTimeoutSeconds") ?? 30;
      return {
        ledgerPath: configuration.get<string>("executablePath") || "ledger",
        timeoutMs: Math.max(1, seconds) * 1000,
      };
    },
    show: (errorsByFile) => {
      for (const [file, errors] of errorsByFile) {
        diagnostics.set(vscode.Uri.file(file), errors.map(toDiagnostic));
      }
    },
    notify: (message) => {
      void vscode.window.showErrorMessage(message);
    },
  });
  service = checks;

  context.subscriptions.push(
    diagnostics,
    vscode.workspace.onDidSaveTextDocument((document) => {
      if (document.languageId === "ledger" && document.uri.scheme === "file") {
        void checks.check(document.uri.fsPath);
      }
    }),
    { dispose: () => void checks.dispose() },
  );
}

/** Stops every running check; resolves once no ledger process is left. */
export function deactivate(): Promise<void> | undefined {
  const checks = service;
  service = undefined;
  return checks?.dispose();
}

/** An error underlining the whole line ledger names (1-based). */
function toDiagnostic(error: LedgerError): vscode.Diagnostic {
  const line = Math.max(0, error.line - 1);
  // VS Code clips the end to the line's length.
  const range = new vscode.Range(line, 0, line, Number.MAX_SAFE_INTEGER);
  const diagnostic = new vscode.Diagnostic(
    range,
    error.message,
    vscode.DiagnosticSeverity.Error,
  );
  diagnostic.source = "ledger";
  return diagnostic;
}
