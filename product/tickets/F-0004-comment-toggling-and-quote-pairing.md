---
id: F-0004
title: Comment toggling and quote pairing
type: feature
status: done
created_at: 2026-12-12T21:59:39+01:00
completed_at: 2026-12-13T23:06:46+01:00
related_to: []
blocks: []
blocked_by: [F-0002]
supersedes: []
superseded_by: []
---

## Problem

People editing Ledger journals in VS Code expect the usual editor shortcuts to work. Right now, Toggle Line Comment (Ctrl+/) does nothing in a Ledger file, and typing `"` doesn't add the closing quote. Ledger needs double quotes around commodity names that contain digits or spaces, such as `"AAPL 2"`. So people type comment markers and closing quotes by hand, which is slow and easy to get wrong.

## Proposed behaviour

In Ledger files, VSCode's comment toggling works, and double quotes `" "`, parentheses `( )` and square brackets `[ ]` are auto-closed and can surround a selection.

Toggle Line Comment uses `;` (the common Ledger style, and the only one also valid for inline posting comments).

Block comments are out of scope: Ledger's `comment` … `end comment` directive pair can't be produced by VS Code's Toggle Block Comment, so it does nothing in Ledger files.

## Acceptance criteria

Each criterion holds in a file VS Code recognises as Ledger.

- [ ] F-0004-1: Toggle Line Comment on an uncommented line adds `;` followed by a space at the start of the line.
- [ ] F-0004-2: Toggle Line Comment on a line commented with `;` removes the `;` again.
- [ ] F-0004-3: Toggle Line Comment on several selected lines comments all of them, or uncomments all of them if they're all commented.
- [ ] F-0004-4: Toggle Block Comment does not change the file.
- [ ] F-0004-5: Typing `"`, `(` or `[` inserts the matching closing character, with the cursor between the two.
- [ ] F-0004-6: With text selected, typing `"`, `(` or `[` wraps the selection in that pair instead of replacing it.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-12: captured from the product vision ("Behave like a Ledger editor").
