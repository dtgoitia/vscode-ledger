---
id: T-0004
title: Ignore node_modules whether it is a directory or a symlink
type: technical
status: idea
created_at: 2026-12-14T22:19:00+01:00
related_to: [B-0002]
blocks: []
blocked_by: []
supersedes: []
superseded_by: []
---

## Problem

`.gitignore` ignores `node_modules/`, which only matches a directory, so a `node_modules` symlink (e.g. one linking a `/dev-implement` worktree to the main checkout's `node_modules`) shows as untracked, could be committed, and is copied by the hook check scripts into their sandbox copy, where it dangles and keeps the `typecheck` wrapper from linking the Nix-built `node_modules` in, so the checks fail. See B-0002 for the findings.

## Proposed behaviour

## Acceptance criteria

## Open questions

<!-- what keeps this ticket at "clarifying" -->

## Notes / history
