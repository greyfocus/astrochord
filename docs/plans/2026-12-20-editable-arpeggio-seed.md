# Editable Arpeggio Seed Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). With Claude Code, use superpowers:subagent-driven-development (or superpowers:executing-plans) to carry out this plan task by task. Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks that task's boxes.

**Goal:** Show the arpeggiator's seed in Random and Invent and let the user type one.

**Architecture:** `core/random` gains `isSeed(value: unknown): value is number`, the one rule for a valid seed, which `state/saved` uses for loading and `ui` for typed text. A new `src/ui/SeedField.svelte` shows the seed and reports a valid typed seed through `onchange`; `ArpControls` places it after Roll again and sends `{ seed }` through its existing `onchange`.

**Tech Stack:** As before. No new dependencies.

**Spec:** `docs/specs/2026-12-20-editable-arpeggio-seed.md`.

**Branch:** `claude/project-thread-5oami7` (PR 19).

## Global Constraints

- Valid seed: an integer `n` with `0 <= n < SEED_LIMIT` (4294967296). Typed text is valid when `/^\d+$/.test(text) && isSeed(Number(text))`.
- Copy, verbatim: label `Seed`; hint `The same seed always plays the same notes. Note it down to get them back.`; error `Type a whole number from 0 to 4,294,967,295.`
- The box is `<input type="text" inputmode="numeric" autocomplete="off">` with a `<label for={id}>` (`$props.id()`, as `TempoControl` does), `min-height: var(--touch-target)` and `box-sizing: border-box`. The hint, and the error when shown, are linked by `aria-describedby`; `aria-invalid="true"` only while the text is invalid.
- It reports on the `input` event, so each keystroke updates the notes, the grid and the save.
- The box shows only when `isSeeded(settings.mode)`.

## Review Focus

- Leading zeros (`007`) are valid, set seed 7, and the box keeps showing `007` (no rewrite while typing).
- `4294967296`, `99999999999999999999`, `-1`, `1.5`, `1e3`, ` 7`, and an empty box are invalid and leave the seed unchanged.
- After invalid text, Roll again shows the new seed and clears the error (a roll never returns the current seed).
- Typing must not lose focus or move the caret (no remounting the input per keystroke).
- The box meets the touch-target size on a narrow phone.

---

### Task 1: The Seed box

**Files:**
- Modify: `src/core/random/random.ts`, `random.test.ts`, `index.ts`; `src/state/saved/parse-parts.ts` (uses `isSeed` and drops its `SEED_LIMIT` import; `rolls.ts` keeps it); `src/ui/ArpControls.svelte`, `ArpControls.test.ts`, `part-copy.ts`; `tests/e2e/explorer-and-presets.test.ts`; `tests/e2e/helpers.ts` (`expectTouchTargets` also measures `input[type="text"]`)
- Create: `src/ui/SeedField.svelte`, `src/ui/SeedField.test.ts`

**Interfaces:**
- `isSeed(value: unknown): value is number` in `core/random`, exported through its entry; `parseSeed` in `parse-parts.ts` uses it.
- `SeedField` props: `seed: number`, `onchange: (seed: number) => void`. It keeps a draft `{ text, seed } | null` for every edit: valid text stores the parsed seed and calls `onchange(parsed)`; invalid text stores the current seed. It shows `draft.text` while `draft.seed === seed`, otherwise `String(seed)`, so a roll replaces the text without remounting, and `007` stays as typed.
- `part-copy.ts` exports `SEED_LABEL`, `SEED_HINT`, `SEED_ERROR`.
- No undo step: `transitions.setArp` keeps `session.undo` as it is.

- [ ] **Step 1: Write the failing tests:**
  - `isSeed`: true for 0, 7, 4294967295; false for -1, 1.5, 4294967296, '7', NaN, null.
  - `SeedField` (rendered in a small stateful wrapper or rerendered with the reported seed, so a valid seed sticks): found by the name `Seed`, has `inputmode="numeric"`, shows the hint and the seed; typing `42` key by key calls `onchange` last with 42, shows no error, `aria-invalid` absent; `007` calls `onchange(7)` and, with seed 7, still shows `007`; each of `4294967296`, `99999999999999999999`, `-1`, `1.5`, `1e3`, ` 7`, and clearing the box shows the error, sets `aria-invalid="true"`, links the error by `aria-describedby`, and does not call `onchange`; rerendering with a new seed after invalid text shows the new seed, no error and no `aria-invalid`.
  - `ArpControls`: the Seed box shows for Random and Invent only; typing a seed calls `onchange({ seed })`.
  - e2e `types a seed and keeps it across a reload`: choose Invent; the box shows `1` and the grid is captured; type `12345` (checked while writing the test to give a different Invent grid on the C · I loop) and the grid differs; type `x` and the error shows with the grid unchanged; type `12345` again; reload; the box shows `12345` and the grid equals the one after typing. Then Roll again after typing `x`: the error goes and new digits show.
- [ ] **Step 2: Run** `npx vitest run --project unit src/core/random` and `npx vitest run --project component src/ui/SeedField.test.ts src/ui/ArpControls.test.ts`; the new tests fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check` (which also reruns `src/state/saved`) and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Show and edit the arpeggiator seed`.
