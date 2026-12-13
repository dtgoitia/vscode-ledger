---
id: F-0002
title: Recognise Ledger files
type: feature
status: done
created_at: 2026-12-12T21:51:30+01:00
completed_at: 2026-12-13T11:43:06+01:00
related_to: []
blocks: [F-0001, F-0003, F-0004]
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

VSCode does not know which files are Ledger journals, so nothing Ledger-specific (highlighting, snippets, settings) applies to them.

## Proposed behaviour

Files with the `.ledger` extension are recognised under the language ID `ledger`, so snippets and settings scoped to `ledger` apply to them. Other files can be set to `ledger` with VSCode's built-in `files.associations` setting.

## Acceptance criteria

- [ ] F-0002-1: Opening a `.ledger` file sets its language mode to "Ledger" (language ID `ledger`).
- [ ] F-0002-2: Snippets scoped to `ledger` are offered in `.ledger` files.
- [ ] F-0002-3: Files with other extensions are not recognised as Ledger, unless the user associates them with `ledger` via `files.associations`.
- [ ] F-0002-4: Recognising Ledger files starts no processes. Opening one may activate the extension, which starts no process until a file is saved (F-0003).

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-12: captured from the product vision.
- 2026-12-12: only `.ledger` is recognised; `.ldg`, `.journal` and `.dat` were considered and left out.
- 2026-12-13: F-0002-4 reworded: F-0003 added extension code, activated when a Ledger file is opened, so "starts no extension code" no longer held. What stays true: no process runs until a save.
