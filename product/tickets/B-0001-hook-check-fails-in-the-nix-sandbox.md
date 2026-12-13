---
id: B-0001
title: Hook check fails in the Nix sandbox
type: bug
status: understood
created_at: 2026-12-13T21:35:07+01:00
related_to: [F-0001, T-0001, T-0003]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Steps to reproduce

1. On `main`, from the project root, run `sh scripts/check-hook-rejects-type-error.sh` (the check for T-0001-4). It builds the flake's `pre-commit-check` on a copy of the repository, in the Nix sandbox.
2. Or run `nix flake check` directly.

## Expected vs. actual behaviour

- **Expected:** the hooks accept the repository as it is, and then reject the type error the script adds (TS2322). The script prints `OK: the hooks reject a type error`.
- **Actual:** the `tsc` hook already fails on the clean repository, so the script stops with `FAIL: the hooks reject the repository as it is`:

  ```text
  test/grammar.test.ts:13:23 - error TS2307: Cannot find module 'vscode-oniguruma' or its corresponding type declarations.
  test/grammar.test.ts:14:22 - error TS2307: Cannot find module 'vscode-textmate' or its corresponding type declarations.
  test/grammar.test.ts:15:43 - error TS2307: Cannot find module 'vscode-textmate' or its corresponding type declarations.
  test/grammar.test.ts:100:32 - error TS7006: Parameter 'token' implicitly has an 'any' type.
  ```

The same `tsc` hook passes in the dev shell (at commit time, and with `typecheck`), where the working tree has a `node_modules`.

## Findings

**Divergence.** In the Nix sandbox, the `tsc` hook can't resolve `vscode-textmate` or `vscode-oniguruma`, which `test/grammar.test.ts` imports. It fails on a clean repository, so the T-0001-4 check (`scripts/check-hook-rejects-type-error.sh`) never reaches the type error it adds. In the dev shell the same hook passes, because the working tree has a `node_modules`.

**Cause.** The `typecheck` wrapper in `flake.nix` (the `typecheck = pkgs.writeShellApplication` block) gives `tsc` the Nix-built `node_modules` only through `--typeRoots ${nodeModules}/node_modules/@types`.

- `--typeRoots` only covers `@types/*` packages, so `@types/node` and `@types/vscode` resolve. That's why `src/extension.ts` (which imports `vscode`) type-checks in the sandbox.
- `vscode-textmate` and `vscode-oniguruma` ship their own `.d.ts`. With `moduleResolution: nodenext` (`tsconfig.json`), TypeScript finds them only in a `node_modules` directory above the importing file. The sandbox copy of the repository (the `pre-commit-check` source, `./.`) has no `node_modules`, so they can't be found.
- TS7006 at `test/grammar.test.ts:100` follows from the missing `vscode-textmate` types (`result.tokens` becomes `any`).

**Confirmed (2026-12-13).**

- Running the flake's `typecheck` package on a copy of the tracked files reproduces the four errors.
- With a `node_modules` symlink to `${nodeModules}/node_modules` in that copy, the same `typecheck` passes.
- The Nix-built `node_modules` already contains both packages: `package-lock.json` locks them.

**Why it went unnoticed.** When T-0001 set up the hook, the only dev dependencies were `typescript` and `@types/node`, so `--typeRoots` was enough. F-0001 (b9931fa) added `test/grammar.test.ts` and its first non-`@types` imports. `npm test` doesn't run the T-0001-4 script, which needs Nix, and F-0001's checks didn't include it, so nothing caught the regression.

## Open questions

## Notes / history

- 2026-12-13: reported while implementing F-0003. The failure was already there on `main` before F-0003: it comes from `test/grammar.test.ts` (F-0001). F-0003's own code (`src/`, which imports `vscode`) type-checks in the sandbox.
- 2026-12-13: suspected cause, not confirmed. The flake's `typecheck` wrapper runs `tsc -p tsconfig.json --typeRoots ${nodeModules}/node_modules/@types`. `--typeRoots` lets `@types/node` and `@types/vscode` resolve. `vscode-textmate` and `vscode-oniguruma` ship their own types, though, so with `moduleResolution: nodenext` TypeScript only finds them in a `node_modules` directory above the importing file. The sandbox copy of the repository has none. TS7006 follows from the missing `vscode-textmate` types.
- 2026-12-13: possible fixes, not tried: the `typecheck` wrapper makes the Nix-built `node_modules` visible as `node_modules` in the directory it checks, or the hook's run maps the packages explicitly (`paths`).
