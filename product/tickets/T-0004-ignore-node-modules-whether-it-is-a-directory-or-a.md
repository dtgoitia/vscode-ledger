---
id: T-0004
title: Ignore node_modules whether it is a directory or a symlink
type: technical
status: done
created_at: 2026-12-14T22:19:00+01:00
completed_at: 2026-12-14T22:48:22+01:00
related_to: [B-0002]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

`.gitignore` ignores `node_modules/`, which only matches a directory, so a `node_modules` symlink (e.g. one linking a `/dev-implement` worktree to the main checkout's `node_modules`) shows as untracked, could be committed, and is copied by the hook check scripts into their sandbox copy, where it dangles and keeps the `typecheck` wrapper from linking the Nix-built `node_modules` in, so the checks fail. See B-0002 for the findings.

## Proposed behaviour

Git ignores `node_modules` at the repository root whether it is a directory or a symlink (dangling or not): it never shows as untracked, `git add -A` never stages it, and the hook check scripts never copy it into their sandbox copy.

## Acceptance criteria

- [ ] T-0004-1: With `node_modules` a symlink at the repository root, `git status --short` doesn't list it, and `git check-ignore node_modules` matches it.
- [ ] T-0004-2: A `node_modules` directory at the repository root is still ignored.
- [ ] T-0004-3: With a `node_modules` symlink in the working tree, `scripts/check-hook-rejects-type-error.sh` and `scripts/check-hook-resolves-locked-packages.sh` pass.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-14: scope is the ignore rule only; making the `typecheck` wrapper handle a dangling `node_modules` link is out of scope.
