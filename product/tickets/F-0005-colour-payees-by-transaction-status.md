---
id: F-0005
title: Colour payees by transaction status
type: feature
status: done
created_at: 2026-12-15T16:31:35+01:00
completed_at: 2026-12-15T17:28:22+01:00
related_to: [F-0001]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

When reconciling a journal against the bank, I need to spot which transactions are still pending. The marker is a single character, easy to miss, while the payee is the most visible part of the line. Today every payee is highlighted the same way, whatever the transaction's status.

## Proposed behaviour

On a transaction's first line, the payee of a cleared (`*`) transaction looks different from the payee of a transaction that isn't cleared: pending (`!`) or uncleared (no marker). Pending and uncleared payees look the same. Colours still come from the user's theme. Each kind of payee gets a scope that VSCode's default themes colour differently; other themes may not. Posting lines don't change: a posting's own marker doesn't change how its account looks.

## Acceptance criteria

- [ ] F-0005-1: The payee of a cleared (`*`) transaction is highlighted differently from the payee of a pending (`!`) or uncleared (no marker) transaction.
- [ ] F-0005-2: The payees of pending and uncleared transactions are highlighted the same way.
- [ ] F-0005-3: In VSCode's default Dark Modern and Light Modern themes, cleared payees are shown in a different colour from pending and uncleared ones.
- [ ] F-0005-4: Both kinds of payee are still highlighted distinctly from the date, effective date, marker and code on the same line (F-0001-1).
- [ ] F-0005-5: Posting lines are highlighted as before: a posting's `*` or `!` marker doesn't change how its account looks.

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-15: captured. Before this ticket, every payee got the scope `entity.name.function.payee.ledger`, whatever the transaction's status (F-0001).
- 2026-12-15: refined. Uncleared payees look like pending ones (only cleared payees look "done"). Colours follow the theme; the extension doesn't override them or add settings for them. Colouring a posting's account by its marker is out of scope.
