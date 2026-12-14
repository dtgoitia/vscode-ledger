---
id: T-0003
title: Resolve npm packages in the Nix type-check hook
type: technical
status: done
created_at: 2026-12-13T21:38:46+01:00
completed_at: 2026-12-14T20:48:49+01:00
related_to: [B-0001, B-0002]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

The `tsc` git hook fails in the Nix sandbox (`nix flake check`, and the T-0001-4 check `scripts/check-hook-rejects-type-error.sh`) as soon as code imports an npm package that ships its own types, rather than an `@types/*` package. The flake's `typecheck` wrapper makes the Nix-built `node_modules` visible only through `--typeRoots`, so `vscode-textmate` and `vscode-oniguruma`, which `test/grammar.test.ts` imports, can't be resolved there, though they resolve in the dev shell. The hook therefore rejects a clean repository, and T-0001-4 ("the git hooks reject a commit that introduces a type error") can't be checked. See B-0001 for the findings.

## Proposed behaviour

The `tsc` hook type-checks the repository the same way in the Nix sandbox as in the dev shell: every package locked in `package-lock.json` resolves in both, whether it is an `@types/*` package or one that ships its own types. A clean repository passes `nix flake check`, and a commit with a type error is still rejected.

## Acceptance criteria

- [ ] T-0003-1: `nix flake check` passes on a clean repository, including `test/grammar.test.ts`'s imports of `vscode-textmate` and `vscode-oniguruma`.
- [ ] T-0003-2: `scripts/check-hook-rejects-type-error.sh` passes: the clean repository is accepted, and the added type error is rejected with TS2322.
- [ ] T-0003-3: A new dev dependency that ships its own types resolves in the sandbox hook once it is in `package-lock.json`, with no change to the flake.
- [ ] T-0003-4: The hook still uses only the versions `package-lock.json` pins, and needs no network and no working-tree `node_modules` (ADR-0001).

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-13: running the slow Nix hook check automatically during implementation verification, but not during development, is out of scope here: it is a change to the implementation loop, captured in pm-ai as F-0026 ("Run the project's verification command during implementation verification").
