---
id: Q-0001
title: How is the TypeScript run and type-checked?
type: question
status: done
created_at: 2026-12-13T14:39:53+01:00
completed_at: 2026-12-13T14:39:53+01:00
decision: ADR-0001
related_to: [T-0001]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

T-0001 makes the extension TypeScript, in strict mode, and requires `npm test` and the git hooks to reject type errors. How should the TypeScript run, and where should the type checker and type packages come from, given that the git hooks also run in `nix flake check`'s sandbox, which has no network and no `node_modules`?

## Proposed behaviour

## Acceptance criteria

## Open questions

## Notes / history

- 2026-12-13: answered during T-0001's design by ADR-0001; captured afterwards so the decision record answers a question ticket.
