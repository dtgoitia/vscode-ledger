---
id: T-0001
title: Write the extension in TypeScript
type: technical
status: done
created_at: 2026-12-13T11:46:17+01:00
completed_at: 2026-12-13T14:38:45+01:00
related_to: [Q-0001]
blocks: [F-0003]
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

Plain JavaScript has no static types, so mistakes surface only when the code runs. The extension is developed and maintained with help from AI, and that work needs a stricter, more deterministic language to catch errors early.

## Proposed behaviour

The VSCode extension is written in TypeScript, adding a layer of determinism and strictness on top of JavaScript. This covers both the extension's source and its tests, including the existing JavaScript test `test/manifest.test.js`.

The TypeScript compiler runs in strict mode, and a type error breaks the project: `npm test` and the git hooks both run the type check, so code with type errors can't be committed.

## Acceptance criteria

- [ ] T-0001-1: Every source and test file of the extension is TypeScript: the repository has no hand-written `.js` files, apart from build output and `node_modules`.
- [ ] T-0001-2: The TypeScript configuration enables strict mode.
- [ ] T-0001-3: `npm test` runs the type check, and fails when the code has a type error.
- [ ] T-0001-4: The git hooks reject a commit that introduces a type error.
- [ ] T-0001-5: The existing manifest tests (F-0002-1 to F-0002-4) run from TypeScript and still pass.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-13: captured.
