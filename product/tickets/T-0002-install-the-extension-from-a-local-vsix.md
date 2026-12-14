---
id: T-0002
title: Install the extension from a local .vsix
type: technical
status: done
created_at: 2026-12-13T19:32:59+01:00
completed_at: 2026-12-14T13:50:24+01:00
related_to: [Q-0002, F-0003]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

The extension has no way to reach the editor it's meant for. ADR-0002 decides it's delivered as a `.vsix` that is built and installed locally, but nothing does that yet.

## Proposed behaviour

One command, `scripts/install-extension.sh`, packages the extension as a `.vsix` with `vsce` (from the dev shell) and installs it into the local VS Code with `--install-extension --force`, replacing any copy already installed. A release is running that command and reloading VS Code. The `.vsix` holds only what the extension needs at runtime. A `README.md` at the repository root documents how to use the script.

## Acceptance criteria

- [ ] T-0002-1: One command, run from the dev shell, packages the extension as a `.vsix` and installs it into the local VS Code, replacing any copy already installed; the same version reinstalls without a version bump.
- [ ] T-0002-2: The command runs to the end without asking anything (e.g. about the missing license file or repository URL).
- [ ] T-0002-3: The `.vsix` holds only `package.json` and the files it references (today, the grammar): no product docs, tests, scripts or dev configuration. A test lists the `.vsix`'s files to check this.
- [ ] T-0002-4: The command uses `code-insiders` if it is on `PATH`, otherwise `code`; an environment variable overrides the choice. It leaves no `.vsix` behind in the working tree.
- [ ] T-0002-5: A `README.md` at the repository root documents how to install the extension with the script: that it runs from the dev shell, which VS Code CLI it uses and how to override it, and that VS Code needs reloading afterwards.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-13: captured to implement ADR-0002, which answers Q-0002.
- 2026-12-13: `README.md` is for developers, so it stays out of the `.vsix` (T-0002-3), even though `vsce` packs it by default as the extension's details page.
