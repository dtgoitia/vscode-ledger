---
id: B-0002
title: A node_modules symlink isn't ignored by git
type: bug
status: reported
created_at: 2026-12-14T22:16:55+01:00
related_to: [T-0003]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Steps to reproduce

1. In a working tree with no `node_modules` directory (e.g. a `/dev-implement` worktree under `.worktrees/`), create `node_modules` as a symlink: `ln -s ../../node_modules node_modules`.
2. Run `git status --short`: it lists `?? node_modules`.
3. Run `sh scripts/check-hook-rejects-type-error.sh`.

## Expected vs. actual behaviour

- **Expected:** `node_modules` is ignored by git whether it is a directory or a symlink, so it never shows as untracked and is never copied by the hook check scripts. The script prints `OK: the hooks reject a type error`.
- **Actual:** `.gitignore` lists `node_modules/`, which only matches a directory, so a `node_modules` symlink shows as untracked. The hook check scripts copy the untracked-but-not-ignored files into their sandbox copy, including the symlink, which is dangling there. The `typecheck` wrapper then sees an existing `node_modules` and doesn't link the Nix-built one in (T-0003), so the check fails with `FAIL: the hooks reject the repository as it is`.

## Findings

<!-- written by /dev-debug: the divergence and what causes it -->

## Open questions

## Notes / history

- 2026-12-14: found while implementing T-0003: a `node_modules` symlink added to the worktree to run `npm test` there made `scripts/check-hook-rejects-type-error.sh` fail until it was removed.
