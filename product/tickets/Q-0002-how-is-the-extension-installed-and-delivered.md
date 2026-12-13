---
id: Q-0002
title: How is the extension installed and delivered?
type: question
status: done
created_at: 2026-12-13T19:17:23+01:00
completed_at: 2026-12-13T19:32:53+01:00
decision: ADR-0002
related_to: [F-0003, T-0001, Q-0001]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

No ticket says how the extension reaches its users or how it is installed. ADR-0001 leaves "how extension source is built for VS Code's extension host" to F-0003, but F-0003 (report journal errors on save) does not cover building or packaging. Until this is decided, nothing defines the build output, the install path, or what a release is.

## Proposed behaviour

## Acceptance criteria

## Open questions

- Is the extension distributed as a local `.vsix` only, or also published to the VS Code Marketplace (and/or Open VSX)?
- How is the extension source built for the extension host: run the TypeScript directly, or bundle it (and with what tool)?
- How is a release versioned and produced, and who or what runs it (a git hook, `nix`, a script, CI)?
- How does a user install it: from the `.vsix` file, from the Marketplace, or from a development checkout?

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-13: captured from a conversation about how the extension can be installed or delivered; ADR-0001 defers the extension-host build to a ticket, and none exists.
- 2026-12-13: options considered. Context: the owner is the main user and won't put effort into attracting users; a few versions are expected before the design settles, so releasing must be cheap. VS Code Insiders is installed with pacman (its extensions aren't managed by home-manager), and the owner already has a Marketplace publisher, `dtgoitia`.
  - **A. A git checkout in the extensions folder.** A clone, or a `git worktree` of the dev repo, at `~/.vscode-insiders/extensions/<publisher>.<name>`, checked out at a tag; releasing is a `git checkout` plus "Reload Window". There are no accounts, packaging or version bumps. Downsides: uninstalling from VS Code deletes the folder; once F-0003 adds code that needs building, every release becomes checkout, build, reload, in a folder that also needs `node_modules`; it only reaches machines where the repo is cloned. Not a submodule: the extensions folder isn't a git repository.
  - **B. A local `.vsix`, built and installed by one command** (`vsce package`, then `code-insiders --install-extension <file> --force`). There are no accounts or tokens, nothing is public, and only the packaged files ship. With `--force`, the same version can be reinstalled while iterating. Downside: no auto-update; each machine runs the command.
  - **C. Publish to the VS Code Marketplace under `dtgoitia`** (`vsce publish`). Machines update automatically, and Settings Sync installs it on new ones. Costs: a publishing token that expires and needs renewing, a new version for every release, a public listing (which wants a real license rather than `UNLICENSED`). It can be published as a pre-release, and no issue tracker is needed. Moving from B to C is small: it uses the same `vsce`.
  - Not considered further: Open VSX (only for VSCodium and similar editors, not Microsoft's build), a Nix package installed by home-manager (VS Code isn't managed there), `.vsix` files on GitHub Releases (B with extra steps).
- 2026-12-13: the owner chose option B: a script builds the `.vsix` and installs it into the local VS Code.
