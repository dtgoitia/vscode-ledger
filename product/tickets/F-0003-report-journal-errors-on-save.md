---
id: F-0003
title: Report journal errors on save
type: feature
status: done
created_at: 2026-12-12T21:57:45+01:00
completed_at: 2026-12-13T19:31:02+01:00
related_to: []
blocks: []
blocked_by: [F-0002, T-0001]
supersedes: []
superseded_by: []
---

## Problem

An unbalanced transaction or a malformed line only shows up the next time `ledger` is run by hand, often well after the mistake was made.

## Proposed behaviour

When a `.ledger` file is saved, `ledger` checks it, following its `include`s (so balances and other checks across files apply). Each error is shown as an underline at the failing line and as an entry in the Problems panel, with `ledger`'s message. Errors are shown only in the saved file and in files it includes, directly or indirectly. Problems with `ledger` itself (not found, crashed, too slow, unreadable output) are reported once in a pop-up, and highlighting and editing keep working.

## Acceptance criteria

- [ ] F-0003-1: Saving a `.ledger` file runs a check of that file, following its `include`s. Each error `ledger` reports shows as an underline at the file and line it names, and as an entry in the Problems panel with `ledger`'s message.
- [ ] F-0003-2: Errors are shown only in the saved file and in files it includes, directly or indirectly. No other file is checked.
- [ ] F-0003-3: Once a save checks clean, the errors previously shown by that file's checks disappear.
- [ ] F-0003-4: Only the latest save's results are shown: saving while a check is running stops that check and starts a new one.
- [ ] F-0003-5: At most one `ledger` process runs per saved file, and none is left running once a check finishes, is stopped or times out.
- [ ] F-0003-6: A check running longer than the time limit (a setting, 30 s by default) is stopped, and the user is told.
- [ ] F-0003-7: If `ledger` is not found, fails, or prints output the extension can't read, the user is told once, in a pop-up, and highlighting and editing keep working.
- [ ] F-0003-8: The path to `ledger` is a setting; by default it is found on the `PATH`.
- [ ] F-0003-9: Journal errors never show a pop-up.
- [ ] F-0003-10: Nothing runs until a `.ledger` file is saved. Opening one, or not having any open, starts no processes.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-12: captured from the product vision.
- 2026-12-12: only the saved file is checked (with its includes); a "main journal" setting was considered and rejected. Stricter modes (`--strict`, `--pedantic`) are out of scope here, possibly a later ticket.
