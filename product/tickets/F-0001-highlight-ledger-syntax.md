---
id: F-0001
title: Highlight Ledger syntax
type: feature
status: done
created_at: 2026-12-12T21:51:01+01:00
completed_at: 2026-12-13T14:52:26+01:00
related_to: [F-0005]
blocks: []
blocked_by: [F-0002]
supersedes: []
superseded_by: []
---

## Problem

Ledger journals are plain text. Without highlighting, dates, payees, accounts, amounts, commodities, comments and directives all look the same, so structure is hard to see and mistakes are easy to miss.

## Proposed behaviour

Ledger files are highlighted in VSCode: transactions, dates (including effective dates), cleared and pending markers, codes, payees, accounts (including virtual accounts), amounts, commodities, comments, and the directives `account`, `payee`, `alias`, `tag`, `include`, `commodity` and price lines. Nothing else gets Ledger-specific highlighting.

## Acceptance criteria

- [ ] F-0001-1: On a transaction's first line, the date, the optional effective date, the cleared or pending marker, the code and the payee are each highlighted distinctly, whether or not the transaction is cleared.
- [ ] F-0001-2: On posting lines, account names are highlighted. Virtual accounts in `(…)` and `[…]` look different from real ones. An account name ends at two spaces or a tab.
- [ ] F-0001-3: Amounts, including negative and decimal ones and those with thousands separators, are highlighted, and so is the commodity attached to them (symbols, codes and quoted commodities).
- [ ] F-0001-4: Comments starting with `;` are highlighted, anywhere on a line, including a transaction's first line.
- [ ] F-0001-5: The top-level directives `account`, `payee`, `alias`, `tag`, `include`, `commodity` and `P` (price) lines are highlighted: the keyword, and its argument where it has one.
- [ ] F-0001-6: Nothing else gets Ledger-specific highlighting. Automated (`=`) and periodic (`~`) transactions, period keywords, tags and metadata in comments, lines starting with `#`, `%`, `|` or `*`, indented sub-directives under `account` and `commodity`, and other directives, including `comment … end comment` blocks, are not highlighted.
- [ ] F-0001-7: Each line is highlighted on its own, so a malformed line never changes how other lines look.
- [ ] F-0001-8: Highlighting needs no extension code and starts no processes. Opening a Ledger file may activate the extension, which starts no process until a file is saved (F-0003).

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history

- 2026-12-12: captured from the product vision.
- 2026-12-12: whether to write a new grammar or reuse one is left to design. lifepillar's `Ledger.tmbundle` (MIT, "Copyright (c) 2019 Lifepillar") is a candidate: unmaintained since 2014, archived on GitHub in March 2026, moved to Codeberg; the grammar's origin before 2012 is not documented.
- 2026-12-12: scope set against the old `Ledger.tmbundle` grammar. Unlike it: the marker, code and payee are highlighted separately on every transaction (it only styled cleared and pending descriptions as a whole); any commodity is highlighted (it only knew currency symbols and ISO codes); top-level `alias` is highlighted (it only knew `alias` indented under `account`). Dropped: comments starting with `#`, `%`, `|` or `*` (only `;` is supported), automated transactions, period keywords, indented sub-directives and all other directives it highlighted.
- 2026-12-13: F-0001-8 reworded: F-0003 added extension code, activated when a Ledger file is opened, so "starts no extension code" no longer held. What stays true: no process runs until a save.
