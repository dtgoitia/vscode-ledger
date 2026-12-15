---
id: F-0005
title: Colour payees by transaction status
type: feature
status: idea
created_at: 2026-12-15T16:31:35+01:00
related_to: []
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

A transaction's payee/description is highlighted the same way whether the transaction is pending (`!`) or settled/complete (`*`), so the two can't be told apart at a glance by the payee.

## Proposed behaviour

When a transaction is pending (`!`), its payee/description is highlighted in a different colour from that of a cleared (`*`) transaction.

## Acceptance criteria

## Open questions

<!-- what keeps this ticket at "clarifying" -->

- How should the payee of an uncleared transaction (no marker) be coloured?

## Notes / history

- Today every payee gets the scope `entity.name.function.payee.ledger`, whatever the transaction's status (F-0001).
