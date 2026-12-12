# Product vision

## Problem

Ledger journals are plain text. Editing them in VSCode without support means:

- **No structure at a glance.** Dates, payees, accounts, amounts, commodities, comments and directives all look the same, so mistakes are easy to miss.
- **Errors found late.** An unbalanced transaction or a malformed line only shows up the next time `ledger` is run by hand, often well after the mistake was made.
- **Heavy tooling.** Running `ledger` over a large journal (many years, split across included files) takes hundreds of MB of memory. Tooling that runs it often, or does not make sure each run finishes, can slow down or exhaust the machine.

## Vision

A small VSCode extension for Ledger journals:

- **Recognise Ledger files** under the language ID `ledger`, so snippets and settings scoped to `ledger` apply.
- **Highlight Ledger syntax**: transactions, dates (including effective dates), cleared and pending markers, codes, payees, accounts (including virtual accounts), amounts, commodities, comments, and directives such as `account`, `payee`, `alias`, `tag`, `include`, `commodity` and price lines.
- **Behave like a Ledger editor**: comment toggling, and auto-closing and surrounding quotes.
- **Report journal errors on save**, saying where the error is.

## Principles

- **Never leave processes behind.** Any external process the extension starts finishes or is killed. At most one check runs at a time per journal.
- **Light by default.** Highlighting and editor behaviour need no running code. Anything that does run, runs only when it is needed.
- **Fail visibly, never silently.** If `ledger` is missing, fails, hangs or returns something unexpected, the extension says so and keeps working.
- **Only current results.** Errors shown always belong to the latest save; results from earlier runs are discarded.
- **Use only what is needed from `ledger`.** Ask it for the least output that answers the question, and never parse output that is not needed.
- **Third-party material with care.** Anything reused, such as a grammar, is used only under a compatible licence, with attribution.
