# Explain the Euclidean Rhythm Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. The task's commit ticks its boxes.

**Goal:** Give Hits and Rotate a heading, a plain explanation and a dot pattern of the steps that play.

**Architecture:** `RhythmFields.svelte` gains the heading, the explanation and a pattern row built with `euclid` from `$core/arpeggio` (the rule that makes the notes, so what is shown is what plays). Copy lives in `part-copy.ts`.

**Spec:** `docs/specs/2026-12-20-explain-euclidean-rhythm.md`.

**Branch:** `claude/project-thread-5oami7` (PR 20).

## Global Constraints

- Copy verbatim from the spec: heading `Rhythm (Euclidean)` (an `h3`), the explanation (replacing `HITS_HINT`), Rotate hint `Starts the pattern this many steps later.`, summary part `${k} of ${n} rhythm`.
- Pattern row: `●` for a playing step, `·` for a silent one, `role="img"` with `aria-label` from `patternLabel(played: readonly number[], steps: number)`: `Plays step 1 of 8`, `Plays steps 1 and 4 of 8`, `Plays steps 1, 4 and 7 of 8` (1-based).
- No magic numbers; CSS values that repeat across components use root custom properties.

## Review Focus

- The pattern follows Rotate (3 of 8, rotate 1: `· ● · · ● · · ●`).
- The pattern hides with `All`.
- The label's list grammar for 1, 2 and 3+ hits.

---

### Task 1: Heading, explanation and pattern

**Files:** Modify `src/ui/RhythmFields.svelte`, `RhythmFields.test.ts`, `part-copy.ts`, `ArpControls.svelte`, `ArpControls.test.ts`.

- [x] **Step 1: Write the failing tests:** heading and explanation show with `All` and no pattern row; with 3 of 8 the row reads `●··●··●·` (by its cells) and is named `Plays steps 1, 4 and 7 of 8`; with rotate 1 it is named `Plays steps 2, 5 and 8 of 8`; `patternLabel` for one and two hits; the Rotate hint; the summary `Arpeggiator: Up · 1/8 · 3 of 8 rhythm · …`.
- [x] **Step 2: Run** `npx vitest run --project component src/ui/RhythmFields.test.ts src/ui/ArpControls.test.ts`; the new tests fail.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [x] **Step 5: Commit** `Explain the Euclidean rhythm in the arpeggiator`.
