---
id: Q-0002
title: How is the extension installed and delivered?
type: question
status: idea
created_at: 2026-12-13T19:17:23+01:00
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
