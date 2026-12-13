---
id: T-0002
title: Install the extension from a local .vsix
type: technical
status: idea
created_at: 2026-12-13T19:32:59+01:00
related_to: [Q-0002, F-0003]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

The extension has no way to reach the editor it's meant for. ADR-0002 decides it's delivered as a `.vsix` that is built and installed locally, but nothing does that yet.

## Proposed behaviour

One command packages the extension as a `.vsix` with `vsce` (from the dev shell) and installs it into the local VS Code with `--install-extension --force`, replacing any copy already installed. A release is running that command and reloading VS Code. The `.vsix` holds only what the extension needs at runtime.

## Acceptance criteria

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-13: captured to implement ADR-0002, which answers Q-0002.
