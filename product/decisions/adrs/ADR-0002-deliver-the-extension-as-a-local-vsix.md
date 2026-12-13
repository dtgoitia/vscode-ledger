---
id: ADR-0002
title: Deliver the extension as a local .vsix
question: Q-0002
created_at: 2026-12-13T19:32:43+01:00
---

## Context

Q-0002 asked how the extension reaches its users and how it is installed. Its owner is its main user and won't put effort into attracting other users. A few versions are expected before the design settles, so releasing a new version must be cheap. VS Code Insiders is installed with pacman, so home-manager doesn't manage its extensions. The options considered (a git checkout in the extensions folder, a local `.vsix`, the VS Code Marketplace) are recorded in Q-0002's notes.

## Decision

- **The extension is delivered as a `.vsix` built and installed locally.** One command packages the extension with `vsce` and installs it into the local VS Code with `--install-extension --force`. A release is running that command and reloading VS Code.
- **No Marketplace and no Open VSX for now.** Nothing is published, and no account or publishing token is needed.
- **`vsce` comes from the dev shell** (nixpkgs), as `flake.nix` already provides it.
- This doesn't decide how extension source is built for VS Code's extension host. ADR-0001 leaves that to the first ticket that adds extension code (F-0003); the `.vsix` packages whatever that build produces.

## Consequences

- Reinstalling with `--force` means the version doesn't need bumping while iterating.
- There's no auto-update: every machine that uses the extension runs the command itself.
- The `.vsix` must hold only what the extension needs at runtime; `.vscodeignore` keeps dev files out of it.
- Moving to the Marketplace later is a small step, since `vsce` also publishes.
