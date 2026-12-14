#!/bin/sh
# Packages the extension as a .vsix and installs it into the local VS Code,
# replacing any copy already installed (ADR-0002, T-0002). Run it from the dev
# shell, which provides vsce and node; reload VS Code afterwards.
#
# It installs with code-insiders if it is on PATH, otherwise code;
# VSCODE_LEDGER_CLI (a command name or a path) overrides the choice.
set -eu

cd "$(dirname "$0")/.."

if [ -n "${VSCODE_LEDGER_CLI:-}" ]; then
  cli=$VSCODE_LEDGER_CLI
elif command -v code-insiders >/dev/null 2>&1; then
  cli=code-insiders
elif command -v code >/dev/null 2>&1; then
  cli=code
else
  echo "error: no VS Code CLI found: put code-insiders or code on PATH, or set VSCODE_LEDGER_CLI" >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  npm ci --no-audit --no-fund
fi

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
vsix="$tmp/vscode-ledger.vsix"

# The flags answer the questions vsce would ask (no repository URL, no license
# file), and keep README.md, developer documentation, out of the package.
vsce package --no-dependencies --allow-missing-repository --skip-license \
  --readme-path "" --out "$vsix"

"$cli" --install-extension "$vsix" --force

echo "Installed the extension with $cli. Reload VS Code to use it (Developer: Reload Window)."
