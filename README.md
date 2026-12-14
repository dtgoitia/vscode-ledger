# vscode-ledger

A VS Code extension for [Ledger](https://ledger-cli.org/) journals.

## Install the extension

The extension isn't published anywhere: it's built and installed locally (ADR-0002). From the dev shell (`nix develop`, or direnv), run:

```sh
scripts/install-extension.sh
```

It packages the extension as a `.vsix` with `vsce`, in a temporary directory that it removes afterwards, and installs it into VS Code with `--install-extension --force`. That replaces any copy already installed, so the same version reinstalls without a version bump.

It installs with `code-insiders` if it's on `PATH`, otherwise with `code`. To use another VS Code CLI, set `VSCODE_LEDGER_CLI` to its name or path:

```sh
VSCODE_LEDGER_CLI=/path/to/code scripts/install-extension.sh
```

Then reload VS Code (**Developer: Reload Window**) to use the new version.
