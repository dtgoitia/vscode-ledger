---
id: B-0002
title: A node_modules symlink isn't ignored by git
type: bug
status: understood
created_at: 2026-12-14T22:16:55+01:00
related_to: [T-0003, T-0004]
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

**Divergence.** A `node_modules` symlink in a working tree isn't ignored by git: `git status` lists it as untracked, and the hook check scripts (`scripts/check-hook-rejects-type-error.sh`, `scripts/check-hook-resolves-locked-packages.sh`) copy it into their sandbox copy of the repository, where it breaks the `tsc` hook.

**Cause.**

- `.gitignore` line 7 is `node_modules/`. A pattern with a trailing slash only matches a directory, and git doesn't treat a symlink as a directory, so a `node_modules` symlink isn't ignored (`git check-ignore node_modules` exits 1).
- Both check scripts copy `git ls-files --cached --others --exclude-standard`, so the untracked symlink is copied as is. A relative link (e.g. `../../node_modules` in a `.worktrees/` worktree) dangles in the copy.
- The flake's `typecheck` wrapper (`flake.nix`, T-0003) only links the Nix-built `node_modules` in when the directory has no `node_modules` entry at all (`[ ! -e node_modules ] && [ ! -L node_modules ]`). It sees the copied link, leaves it alone, and `tsc` can't resolve the self-typed packages (TS2307 on `vscode-oniguruma` and `vscode-textmate` in `test/grammar.test.ts`).

**Confirmed (2026-12-14).**

- In a worktree with `node_modules -> ../../node_modules`, `git status --short` lists `?? node_modules`, and `git check-ignore -v node_modules` matches nothing.
- Copying the files the way the check scripts do carries the dangling link over; the flake's `typecheck` package fails there with the three TS2307 errors (exit 2), and passes (exit 0) once the link is removed from the copy.

**Also affected.** A `node_modules` symlink could be committed by `git add -A`. The wrapper's own temporary link (when it checks a directory with no `node_modules`) also shows as untracked while the check runs.

## Open questions

## Notes / history

- 2026-12-14: found while implementing T-0003: a `node_modules` symlink added to the worktree to run `npm test` there made `scripts/check-hook-rejects-type-error.sh` fail until it was removed.
