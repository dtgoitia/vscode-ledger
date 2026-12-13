---
id: ADR-0001
title: TypeScript run by Node type stripping, type check from Nix-built node_modules
question: Q-0001
created_at: 2026-12-13T11:53:13+01:00
---

## Context

T-0001 makes the extension TypeScript, in strict mode, and requires `npm test` and the git hooks to reject type errors. Two facts shape how:

- Node 22 (the dev shell's Node, matching VS Code's extension host) runs `.ts` files directly by stripping types, and `node --test` finds `*.test.ts` files on its own. Tests need no compile step.
- The git hooks also run in `nix flake check`'s sandbox, which has no network and no `node_modules`. Type-checking needs TypeScript and type packages such as `@types/node`, which come from npm.

## Decision

- **TypeScript only for type checking.** `tsc` runs with `noEmit`. Code is written in the subset Node can strip (`erasableSyntaxOnly`, `verbatimModuleSyntax`, imports with `.ts` extensions), and the package is `"type": "module"`. Tests run as `.ts` straight from Node. How extension source is built for VS Code's extension host is left to the first ticket that adds extension code (F-0003).
- **npm is the source of TypeScript and type packages.** They are `devDependencies` pinned by a committed `package-lock.json`, used by `npm test` through `npm ci`/`npm install`.
- **Nix builds the same `node_modules` for the hook.** The flake builds `node_modules` from `package-lock.json` with nixpkgs' `importNpmLock.buildNodeModules`, and wraps that `tsc` as a `typecheck` package. The `tsc` git hook runs it, so the hook is hermetic and works the same at commit time and in `nix flake check`, with the versions the lockfile pins.

## Consequences

- One lockfile drives both the dev shell and the hook; updating a dev dependency means updating `package-lock.json`, and Nix picks it up.
- No build output for tests; F-0003 has to add a build for the extension's `main`.
- Only erasable TypeScript syntax is allowed: no `enum`, `namespace` or parameter properties.
