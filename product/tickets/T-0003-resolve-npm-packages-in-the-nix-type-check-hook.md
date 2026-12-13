---
id: T-0003
title: Resolve npm packages in the Nix type-check hook
type: technical
status: idea
created_at: 2026-12-13T21:38:46+01:00
related_to: [B-0001]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

The `tsc` git hook fails in the Nix sandbox (`nix flake check`, and the T-0001-4 check `scripts/check-hook-rejects-type-error.sh`) as soon as code imports an npm package that ships its own types, rather than an `@types/*` package. The flake's `typecheck` wrapper makes the Nix-built `node_modules` visible only through `--typeRoots`, so `vscode-textmate` and `vscode-oniguruma`, which `test/grammar.test.ts` imports, can't be resolved there, though they resolve in the dev shell. The hook therefore rejects a clean repository, and T-0001-4 ("the git hooks reject a commit that introduces a type error") can't be checked. See B-0001 for the findings.

## Proposed behaviour

## Acceptance criteria

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history
