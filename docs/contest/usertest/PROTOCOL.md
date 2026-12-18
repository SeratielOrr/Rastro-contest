# T14 · New-user test protocol (R11)

Fixed before round 1. This file is not edited after a round starts; changes, if any, are written in
a dated "Amendments" section and the round restarts with new testers.

## Question

Can someone who knows nothing about Rastro bring an unseen project and get a sector report that
tells them what to change, using only the README and the product?

## Who tests

Three fresh agents per round, started by the T14 worker for this purpose only: each is a new
session with no context, no memory of earlier rounds and no access to this protocol, the tickets
or the project packs other than its own.

Each tester receives exactly:

- the repository path at the current `contest` commit (a clean worktree),
- one project folder from `projects/`,
- the instruction: *"You are a founder. Follow the README to find out what Rastro tells you about
  this project. Say aloud what you expect before each click. Stop when you have a sector report or
  when you are stuck."*

Testers use the browser through the existing test harness (`rastro-app/tests/shell-cdp.mjs` +
`shell-helpers.mjs`). They write their own transcript.

## The T14 worker does not help

If a tester asks something, the answer is: "I cannot answer; do what the product suggests." The
question is logged as a **blocking question**. Any helped run is reported as helped and never
counts as a pass.

## Projects

Three unseen projects per round, prepared by T14, none used anywhere else in the repo:

| Slot | Kind | This round |
|---|---|---|
| 1 | one-paragraph idea with a price | `projects/p1-paragraph/` |
| 2 | small real open-source project with a landing page or README, cloned here with its licence recorded | `projects/p2-opensource/` |
| 3 | medium "whole project" folder (10–40 files: pitch, pricing, FAQ, terms, onboarding copy) for a product that is not a finance app | `projects/p3-whole-project/` |

Projects are never reused across rounds; at least one slot changes with every round when possible.

## Modes

1. **Quick** with the key provided through the environment (model calls counted).
2. **Replay** without a key.

Each tester does the mode assigned to its slot; every round includes at least one Replay run.

## What is recorded, per tester

- time to first report, excluding model wait; model wait is logged separately from the
  timestamps in the transcript,
- every blocking question,
- every wrong expectation ("I expected X, got Y"),
- every error shown by the product,
- whether the tester could say in two sentences what the report told them to change,
- whether the tester noticed the "synthetic, not a forecast" framing.

Timings come from timestamps in the transcript, never from memory. Transcripts are saved verbatim
in `rounds/R<n>/t<k>.md`.

## Pass criteria for a round (not lowered)

- 3 of 3 reach a report,
- 0 blocking questions,
- median time to first report ≤ 15 min in Quick mode (excluding model wait),
- each report has ≥ 5 verified advice claims,
- Replay reaches a report in ≤ 60 s.

## After each round

`tickets/R<n>-<k>.md` for each blocker: what happened, where (URL, element), what the tester
expected, the smallest fix, the owner task (T06, T08, T09, T10, T13, T16). The list goes to I1.
Next round only after fixes are merged, with new fresh agents and, if possible, a different project
in at least one slot.

## Out of scope

T14 does not fix the product, does not grade quality, and does not count a helped run as a pass.
Everything it finds becomes a ticket for the owner.
