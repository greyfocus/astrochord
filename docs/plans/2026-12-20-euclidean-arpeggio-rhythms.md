# Euclidean Arpeggio Rhythms Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). With Claude Code, use superpowers:subagent-driven-development (or superpowers:executing-plans) to carry out this plan task by task. Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks that task's boxes.

**Goal:** Let the arpeggiator play only the steps of a Euclidean rhythm, chosen with Hits and Rotate.

**Architecture:** `core/arpeggio` gains `euclid.ts` (the rhythm and fitting Hits and Rotate to a step count), two settings (`hits`, `rotate`) and the rule that `arpeggiate` plays only the hit steps and picks tones by the note's place among the played notes. `state/saved` loads and validates the two settings. `ui` adds two menus, their hints, the named rhythms and the summary.

**Tech Stack:** As before. No new dependencies.

**Spec:** `docs/specs/2026-12-20-euclidean-arpeggio-rhythms.md`.

**Branch:** `claude/project-thread-5oami7` (the only branch this environment may push to; the PR says so).

## Preconditions

- The owner has approved the spec (still `Proposed`).

## Global Constraints

- `type ArpHits = 'all' | number`; `hits` is `'all'` or an integer 1..15 (`MOST_HITS`); `rotate` is an integer 0..15 (`MOST_ROTATE`). `DEFAULT_ARP` gains `hits: 'all', rotate: 0`.
- Steps of a bar: `arpSteps(meter, rate) = floor(stepsPerBar(meter) / RATE_STEPS[rate])` (moved out of `arpeggiate`, which uses it).
- With `n` steps: `k = hits === 'all' ? n : min(hits, n)`; step `i` plays when `((i - r) mod n) × k mod n < k`, with `r = rotate mod n` and `mod` always non-negative.
- Copy, verbatim from spec section 5: hint `Hits: how many of the bar's steps play, spread as evenly as possible.`; hint `Rotate: moves the pattern later by this many steps.`; option labels `All`, `${k} of ${n}`, and `0`..`n - 1`; named rhythms 3 of 8 `The tresillo, a Cuban rhythm heard in pop, reggaeton and much more.`, 5 of 8 `The cinquillo, a Cuban rhythm.`, 7 of 12 `The West African bell pattern.`; the summary adds ` · ${k} of ${n}` after the rate when `k < n`.
- Placement: the two menus go after the Gate hint and before Sound, inside the arpeggiator's disabled fieldset. The Hits hint always shows; Rotate, its hint and the named-rhythm hint show only when fewer than all steps play.
- Where things live: `arpSteps(meter, rate): StepCount` stays in `arpeggiate.ts` next to `RATE_STEPS`; `ArpHits`, `MOST_HITS`, `MOST_ROTATE`, `isArpHits` and `isArpRotate` go in `types.ts` (tested in `types.test.ts`); `euclid`, `fittedHits` and `fittedRotate` in `euclid.ts`.
- No magic numbers (ADR 0023).

## Review Focus

- Hits 5 saved at 1/16, then rate 1/4 (4 steps): plays every step, the Hits menu shows `All`, Rotate hides.
- Rotate 7 with 4 steps: acts as rotate 3; the Rotate menu shows `3`.
- 3/4 at 1/4 (3 steps) with Hits 1: one note a bar, on step 0 unless rotated.
- Up over 3 of 8 plays tones 0, 1, 2 (not 0, 0, 2): tones follow the note's place.
- Invent with 3 of 8 picks a riff length from 3 played notes (none of 4, 6, 8 divides it, so any).
- A saved state from before this work (no `hits`, no `rotate`) loads as `All` and `0`; `hits: 0`, `16`, `1.5`, `'3'` and `rotate: -1`, `16`, `1.5` fall back.

---

### Task 1: Euclidean steps in core and saving

**Files:**
- Create: `src/core/arpeggio/euclid.ts`, `src/core/arpeggio/euclid.test.ts`
- Modify: `src/core/arpeggio/types.ts`, `arpeggiate.ts`, `arpeggiate.test.ts`, `index.ts`; `src/state/saved/parse-parts.ts`, `parse-parts.test.ts`; `src/ui/studio.svelte.ts` (passes `hits` and `rotate` in the arrangement's settings, line ~198), `src/ui/studio.svelte.ts` passes the arp's `ArpSettings` fields without listing them one by one, so no new field can be dropped; the literal `ArpSettings` fixtures in `src/playback/player/player-shown.test.ts` (~line 26) and `src/playback/player/player-parts.test.ts` (~lines 12-14) gain `hits` and `rotate`; `FULL` in `parse-parts.test.ts` gains the non-default `hits: 3, rotate: 2`. Also `src/core/arpeggio/types.test.ts` and a studio test (in the existing `src/ui/studio*.test.ts` with room).

**Interfaces (exported through `$core/arpeggio`):**
- `type ArpHits = 'all' | number`; `ArpSettings` gains `readonly hits: ArpHits; readonly rotate: number`.
- `isArpHits(value: unknown): value is ArpHits`, `isArpRotate(value: unknown): value is number` (the one validity rule; `parse-parts.ts` uses them).
- `arpSteps(meter: Meter, rate: ArpRate): number`.
- `fittedHits(hits: ArpHits, steps: number): number` (k), `fittedRotate(rotate: number, steps: number): number` (r).
- `euclid(hits: number, steps: number, rotate: number): readonly boolean[]` (length `steps`; takes fitted values).

- [ ] **Step 1: Write the failing tests:**
  - `euclid(3, 8, 0)` → `x..x..x.`; `euclid(5, 8, 0)` → `x.x.xx.x`; `euclid(7, 12, 0)` → `x.x.x.xx.x.x`; `euclid(1, 3, 0)` → `x..`; `euclid(7, 8, 0)` → `x.xxxxxx`; `euclid(8, 8, 0)` all true; `euclid(3, 8, 1)` → `.x..x..x`; the count of hits is always `k` for k = 1..n, n in 3, 4, 6, 8, 12, 16.
  - `fittedHits('all', 8)` 8, `fittedHits(5, 4)` 4, `fittedHits(3, 16)` 3; `fittedRotate(7, 4)` 3, `fittedRotate(0, 8)` 0.
  - `isArpHits`: true for `'all'`, 1, 15; false for 0, 16, 1.5, `'3'`, null. `isArpRotate`: true for 0, 15; false for -1, 16, 1.5, `'0'`.
  - `arpeggiate` with `hits: 3` at 1/8 in 4/4: notes on steps 0, 6, 12; Up plays tones 0, 1, 2; with `rotate: 1` steps 2, 8, 14; accents still on beats (step 0 and 12 accented, 6 not); `hits: 'all'` unchanged from today; `hits: 5` at 1/4 plays 4 notes; Invent with `hits: 6` at 1/8 follows `inventRiff(seededRandom(5), 6)` (the riff is drawn for the 6 played notes, whose only fitting length is 6; drawn for 8 slots, notes 4 and 5 would differ).
  - Studio: with `parts.arp.hits = 3` at 1/8, the arrangement has three arpeggio events per bar.
  - `parse-parts.test.ts`: saved `hits: 3, rotate: 2` load; a record without them loads `'all'` and 0; the invalid values in Review Focus fall back (add rows to the existing fallback table).
- [ ] **Step 2: Run** `npx vitest run --project unit src/core/arpeggio src/state/saved`; the new tests fail.
- [ ] **Step 3: Implement.** `arpeggiate` builds the slot list from `euclid`, keeps the played slots, and passes each note's place among them to `toneIndex`; the riff is drawn for the played count.
- [ ] **Step 4: Run** `npm run fix && npm run check`; all pass.
- [ ] **Step 5: Commit** `Play Euclidean rhythms in the arpeggiator`.

### Task 2: Hits and Rotate controls

**Files:**
- Modify: `src/ui/ArpControls.svelte`, `ArpControls.test.ts` (only the summary test, and `props()` gains `meter: '4/4'`), `part-copy.ts`, `src/ui/App.svelte` (passes `meter`); `tests/e2e/parts-and-visuals.test.ts` (the other e2e files have no room); `README.md` (one line on Hits and Rotate)
- Create: `src/ui/RhythmFields.svelte` (props `settings: ArpPartSettings`, `meter: Meter`, `onchange`) and `src/ui/RhythmFields.test.ts`, which hold the menus, hints and named rhythms and their tests (`ArpControls.test.ts` would pass 250 lines otherwise).

**Interfaces:**
- Consumes Task 1's `arpSteps`, `fittedHits` and `fittedRotate`. `ArpControls` needs the meter: add a `meter: Meter` prop and pass it from `App.svelte`.
- `part-copy.ts` exports `HITS_LABEL` (`Hits`), `ROTATE_LABEL` (`Rotate`), `HITS_HINT`, `ROTATE_HINT`, `hitsLabel(k: number, n: number): string`, and `namedRhythm(k: number, n: number): string | undefined` from a table of the three named rhythms.

- [ ] **Step 1: Write the failing tests:**
  - With rate 1/8 in 4/4, the Hits menu lists `All`, `1 of 8` … `7 of 8`; choosing `3 of 8` calls `onchange({ hits: 3 })`; choosing `All` calls `onchange({ hits: 'all' })`.
  - Rotate hides with `All`, shows `0`…`7` with `hits: 3`; choosing `2` calls `onchange({ rotate: 2 })`.
  - The fitted values show: `hits: 5` at 1/4 shows `All` and no Rotate; `rotate: 7` at 1/4 with `hits: 2` shows `3`.
  - Hints show; `3 of 8` shows the tresillo hint, `5 of 8` the cinquillo, `7 of 12` (1/16 in 3/4) the bell; `4 of 8` no named hint.
  - The summary reads `Arpeggiator: Up · 1/8 · 3 of 8 · 1 octave · Normal · …` with 3 hits, and has no hits part with `All`.
  - e2e `plays a Euclidean rhythm and keeps it across a reload`: turn the arpeggiator on with one chord, choose Hits `3 of 8`, the arpeggio grid has 3 notes; reload; still 3 notes and the menu shows `3 of 8`.
- [ ] **Step 2: Run** `npx vitest run --project component src/ui/RhythmFields.test.ts src/ui/ArpControls.test.ts`; the new tests fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Add Hits and Rotate to the arpeggiator`.
