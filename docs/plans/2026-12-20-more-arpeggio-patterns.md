# More Arpeggio Patterns Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). With Claude Code, use superpowers:subagent-driven-development (or superpowers:executing-plans) to carry out this plan task by task. Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks that task's boxes.

**Goal:** Eight new named arpeggio orders and a seeded Invent mode that builds a repeating riff, in a grouped Mode menu.

**Architecture:** `core/arpeggio` gains the orders (a new `orders.ts`) and the riff generator (a new `riff.ts`); `toneIndex` picks a tone from the note's place among the bar's notes and the sources it may draw from (the per-bar generator and the riff). `core/arrangement` hands `arpeggiate` a second generator seeded by the part's seed alone, so the riff is the same in every bar. `ui` groups the menu through an optional `groups` prop of `SelectField`, gives every mode a hint and shows Roll again for Invent. `state` needs no code: saved modes are checked against `ARP_MODES`.

**Tech Stack:** As in package 5. No new dependencies.

**Spec:** `docs/specs/2026-12-20-more-arpeggio-patterns.md`, within section 5.5 of `docs/specs/2026-12-13-astrochord-v1-design.md`. Decisions: ADRs 0006, 0007, 0012, 0022, 0023. No new ADR: nothing here changes an architectural decision.

**Branch:** `claude/project-thread-5oami7`. The cloud environment this work runs in only allows pushing to that branch, which breaks the naming rule (no agent prefix); the PR says so, and the owner can ask for a rename to `more-arpeggio-patterns` before merging.

## Preconditions

- The owner has approved the spec (still `Proposed`) and this plan; implementation starts only then (ADR 0001, 0014).

## Global Constraints

- Tones are counted from the lowest, 0 to n - 1; with one tone every mode plays tone 0.
- `ARP_MODES` lists the modes in menu order: `up`, `down`, `up-down`, `down-up`, `up-down-ends`, `converge`, `diverge`, `skip`, `pairs`, `stairs`, `threes`, `alberti`, `pedal`, `pinky`, `random`, `invent`. `DEFAULT_ARP.mode` stays `up`.
- Menu groups, in order: Basic (up to up-down-ends), Shapes (converge to threes), Classic figures (alberti, pedal, pinky), Generated (random, invent).
- Labels: `Down and up`, `Up and down, ends twice`, `Converge`, `Diverge`, `Pinky`, `Pairs`, `Stairs`, `Threes`, `Invent`; existing labels unchanged.
- Invent: starts on tone 0; each move is drawn from `[{ move: -2, weight: 1 }, { move: -1, weight: 3 }, { move: 0, weight: 1 }, { move: 1, weight: 3 }, { move: 2, weight: 1 }]` (objects, because array elements get no magic-number pass); positions reflect off the lowest and highest tone. The generator draws the seven moves of the longest riff first, then the length, so the moves depend on the seed alone and the riffs of one seed are prefixes of each other. The length is 4, 6 or 8 (named constants, e.g. `SHORT_RIFF`, `MIDDLE_RIFF`, `LONG_RIFF`), drawn from those that divide the bar's note count, or from all three when none does.
- No magic numbers (ADR 0023): cycle lengths, group sizes (stairs' 3, threes' 3 + 3 + 2), weights and lengths get names; a list of numbers is a list of named constants or of objects.
- What is shown equals what plays: every mode picks from `arpTones` only.

## Review Focus

- A chord with fewer tones than a pattern assumes (one or two tones, e.g. a range that drops octaves): every order and Invent must stay within 0..n - 1. Task 1 and Task 2 test n = 1 and n = 2.
- 3/4 and 6/8 at 1/4 give 3 notes a bar, which no riff length divides: Invent must still play and repeat. Task 2 tests it.
- A saved state from before this work with `mode: 'skip'` or an unknown mode loads as before; a saved `invent` loads as `invent`. Task 4 tests it.
- Changing chords mid-loop with Invent keeps the riff's shape: two bars with chords of different tone counts follow the same moves. Task 2 tests it through `arrange`.
- The select's index counts options across groups; a wrong mapping would pick a neighbour mode. Task 3 tests choosing the last mode of each group.

---

### Task 1: The eight named orders

**Files:**
- Create: `src/core/arpeggio/orders.ts`, `src/core/arpeggio/orders.test.ts`
- Modify: `src/core/arpeggio/types.ts`, `src/core/arpeggio/modes.ts`, `src/core/arpeggio/modes.test.ts`, `src/ui/part-copy.ts`, `src/ui/ArpControls.test.ts`

**Interfaces:**
- Produces: `ArpMode` with the eight new ids; `ARP_MODES` in the order above (without `invent`, which Task 2 adds at the end); `toneIndex(mode: ArpMode, count: number, note: number, random: Random): number`, where `note` is the note's place among the bar's notes (renamed from `slot`, doc comment says so, spec section 5).
- `orders.ts` exports `bounce(place: number, count: number): number` (the triangle 0 1 .. n-1 .. 1, period `max(1, 2n - 2)`) and one function per new order with the signature `(count: number, note: number) => number`: `downUp`, `upDownEnds`, `converge`, `diverge`, `pinky`, `pairs`, `stairs`, `threes`. `modes.ts` uses `bounce` for `up-down` too, so the triangle exists once.

- [x] **Step 1: Write the failing tests** in `orders.test.ts` (each cycle over at least two periods):
  - `down-up`: n=4 → `3 2 1 0 1 2 3 2`; n=1 → `0 0 0`.
  - `up-down-ends`: n=4 → `0 1 2 3 3 2 1 0 0 1`; n=3 → `0 1 2 2 1 0 0 1 2 2 1 0`.
  - `converge`: n=4 → `0 3 1 2 0 3 1 2`; n=5 → `0 4 1 3 2 0 4 1 3 2`; n=3 → `0 2 1 0 2 1`; n=2 → `0 1 0 1`.
  - `diverge`: n=4 → `2 1 3 0 2 1 3 0`; n=5 → `2 3 1 4 0 2 3 1 4 0`; n=3 → `1 2 0 1 2 0`.
  - `pinky`: n=4 → `0 3 1 3 2 3 0 3 1 3 2 3`; n=3 → `0 2 1 2 0 2 1 2`; n=2 → `0 1 0 1`; n=1 → `0 0`.
  - `pairs`: n=4 → `0 1 1 2 2 3 3 0 0 1 1 2 2 3 3 0`; n=3 → `0 1 1 2 2 0 0 1 1 2 2 0`.
  - `stairs`: n=4 → `0 1 2 1 2 3 2 3 0 3 0 1 0 1 2`; n=3 → `0 1 2 1 2 0 2 0 1 0 1 2`; n=2 → `0 1 0 1 0 1`.
  - `threes`: n=4 → `0 1 2 0 1 2 0 1 0 1`; n=2 → `0 1 1 0 1 1 0 1` (tone 1 in place of tone 2); n=1 → `0 0 0`.
  - In `modes.test.ts`: every mode in `ARP_MODES` except `random` returns a tone in 0..n - 1 for n = 1..6 over 24 notes.
  - In `ArpControls.test.ts`: rename `lists the seven modes` to `lists the modes in menu order` and compare the options with `ARP_MODES.map((m) => ARP_MODE_LABELS[m])`, so Task 2 needs no change there. Update the hint count in `shows the hints, with one for the modes that have one` if the chosen mode now has a hint.
- [x] **Step 2: Run** `npx vitest run --project unit src/core/arpeggio` and see the new tests fail.
- [x] **Step 3: Implement** the orders and wire them into `MODES`; add the ids to `ArpMode` and `ARP_MODES`; add labels to `ARP_MODE_LABELS` and one-line hints to `ARP_MODE_HINTS` in `part-copy.ts` (wording the implementer's, one plain sentence each, e.g. converge: `From the outside notes inwards: lowest, highest, then the next pair.`).
- [x] **Step 4: Run** `npm run fix && npm run check`; all gates pass.
- [x] **Step 5: Commit** `Add eight named arpeggio orders`.

### Task 2: Invent

**Files:**
- Create: `src/core/arpeggio/riff.ts`, `src/core/arpeggio/riff.test.ts`
- Create: `src/core/arrangement/arrange-invent.test.ts`, `src/core/arrangement/arrange-fixtures.ts` and its own small `arrange-fixtures.test.ts` (for the coverage threshold, as `arp-fixtures.test.ts` does). `arrange.test.ts` is at 247 of 250 lines, so its shared fixtures (`degree`, `wide`/`other`, `arranged`, plus a seventh-chord helper, since `arranged` takes triad degrees only) move to `arrange-fixtures.ts`.
- Modify: `src/core/arpeggio/types.ts`, `modes.ts`, `modes.test.ts`, `arpeggiate.ts`, `arpeggiate.test.ts`, `src/core/arrangement/arrange.ts`, `src/core/arrangement/arrange.test.ts`, `src/ui/part-copy.ts`, and the comments that say the seed is only for random notes: `ArpPartInput.seed` in `arrange.ts`, `ARP_SEED` in `arpeggiate.ts`, `src/state/parts/parts.ts`, `src/state/parts/rolls.ts`

**Interfaces:**
- Consumes: `bounce` from Task 1 (a riff position is mapped onto n tones by `bounce(position mod period, count)` with negative positions folded, so it reflects).
- Produces: `type Riff = readonly number[]` (positions on an unbounded line, first 0); `inventRiff(random: Random, notesPerBar: number): Riff`; `riffTone(riff: Riff, count: number, note: number): number`; `interface ToneSources { readonly random: Random; readonly riff: Riff }`; `toneIndex(mode, count, note, sources: ToneSources)`; `ArpeggiateInput` gains `readonly riffRandom: Random`; `arpeggiate` draws the riff once per call from `riffRandom` and the bar's note count. `arrange.ts` passes `riffRandom: seededRandom(arp.seed)`. `'invent'` is last in `ARP_MODES`. `index.ts` exports nothing new: `Riff`, `inventRiff`, `riffTone` and `ToneSources` stay inside the module.

- [x] **Step 1: Write the failing tests** in `riff.test.ts`:
  - `inventRiff` starts at 0; every move is within -2..+2; the length is 4, 6 or 8 and divides the note count for 16, 8 and 12 notes over seeds 1..50; for 3 notes the length is still 4, 6 or 8; for one seed, the riff for 4 notes is a prefix of the riff for 8 notes.
  - The same generator seed gives the same riff; among seeds 1..20 at least two riffs differ.
  - `riffTone` reflects: riff `[0, 1, 2, 3]` on 3 tones → `0 1 2 1`; riff `[0, -1]` on 3 tones → `0 1`; any riff on 1 tone → 0.
  - In `arpeggiate.test.ts`: Invent plays the same pitches in two calls with fresh `seededRandom(5)` as `riffRandom` and different `random`; it starts on the lowest tone; it plays a note on every slot in 3/4 at 1/4.
  - In `arrange-invent.test.ts`: with `mode: 'invent'` over a triad then a seventh chord, each bar equals `arpeggiate({ ..., random: seededRandom(seed + bar), riffRandom: seededRandom(seed) })` for its chord (so the riff uses the seed alone: bar 1 would differ with `seed + 1`), and bar 0 and a later bar of the same chord are equal. `expectedBar` in `arrange.test.ts` passes `riffRandom` too.
  - The `modes.test.ts` range check passes `ToneSources` whose riffs come from `inventRiff` for seeds 1..10, so it covers Invent with real riffs.
- [x] **Step 2: Run** `npx vitest run --project unit src/core` and see them fail.
- [x] **Step 3: Implement** `riff.ts` with named constants for the move weights and lengths (Global Constraints), using `weightedPick` and `pick` from `$core/random`; switch `toneIndex` to `ToneSources`; add `invent` to `MODES`; update every `arpeggiate` call. Add the label `Invent` and the hint `Makes up a short riff from the chord's notes that repeats every bar.` to `part-copy.ts`.
- [x] **Step 4: Run** `npm run fix && npm run check`; all gates pass.
- [x] **Step 5: Commit** `Add the Invent arpeggio mode`.

### Task 3: The grouped Mode menu, hints and Roll again

**Files:**
- Modify: `src/ui/SelectField.svelte`, `src/ui/ArpControls.svelte`, `src/ui/part-copy.ts` (also the `ROLL_ARP_LABEL` comment), `src/ui/ArpControls.test.ts`, `src/ui/App-presets.test.ts`
- Test: a `SelectField` component test next to it, if none exists (`src/ui/SelectField.test.ts`)

**Interfaces:**
- Produces: `SelectField` gains an optional prop `groups?: readonly { readonly label: string; readonly size: number }[]`: consecutive `options` are wrapped in `<optgroup label>` elements of those sizes. `ArpControls` builds both the options and the sizes from `ARP_MODE_GROUPS` (`flatMap` for options, `modes.length` for sizes), so they cannot disagree and `SelectField` has no fallback for a mismatch; `chooseMode` picks from the same flattened list. `selected` and `onchange` keep counting options across groups. `part-copy.ts` exports `ARP_MODE_GROUPS: readonly { readonly label: string; readonly modes: readonly ArpMode[] }[]` (the four groups above); `ARP_MODE_HINTS` becomes a full `Record<ArpMode, string>` (hints for `up`, `down`, `up-down` added); `ROLL_ARP_HINT` becomes `ROLL_ARP_HINTS: Readonly<Record<'random' | 'invent', string>>`, random keeping today's sentence and invent `Invents a new riff; it then repeats every bar.`

- [x] **Step 1: Write the failing tests:**
  - `ARP_MODE_GROUPS.flatMap((g) => g.modes)` equals `ARP_MODES`.
  - The Mode select shows four option groups labelled `Basic`, `Shapes`, `Classic figures`, `Generated`; choosing `Pinky` and `Invent` calls `onchange` with `{ mode: 'pinky' }` and `{ mode: 'invent' }`.
  - Every mode shows a hint when chosen: rewrite `shows the hints, with one for the modes that have one` as a loop over `ARP_MODES`, with the `.hint` count one more than today's 4 (5) for every mode except random and invent, which add the roll hint (6).
  - `SelectField` without `groups` renders no `optgroup` (the other menus are unchanged).
  - Rename `Roll again shows in Random mode only` to `Roll again shows in Random and Invent only`; for Invent the button and its hint show and the click calls `onroll`.
  - In `App-presets.test.ts`, rename `Roll again shows only in Random mode` the same way and add the Invent case: the button shows and rolling changes the arpeggio grid.
- [x] **Step 2: Run** `npx vitest run --project component src/ui/ArpControls.test.ts src/ui/SelectField.test.ts src/ui/App-presets.test.ts` and see them fail.
- [x] **Step 3: Implement**; the hint `{#if}` around `ARP_MODE_HINTS` goes, since every mode has one.
- [x] **Step 4: Run** `npm run fix && npm run check`; all gates pass.
- [x] **Step 5: Commit** `Group the arpeggio modes and roll Invent`.

### Task 4: Saving and browser tests

**Files:**
- Modify: `src/state/saved/parse-parts.test.ts`, `tests/e2e/explorer-and-presets.test.ts`

- [ ] **Step 1: Write the tests:**
  - `parse-parts.test.ts`: a saved `mode: 'invent'` and a saved `mode: 'pinky'` load unchanged; `mode: 'skip'` still loads; an unknown mode falls back to `up` (keep the existing test if it already covers it).
  - `explorer-and-presets.test.ts`: `keeps the invented riff across a reload`, the same shape as `keeps the rolled arpeggiator notes across a reload` with `Invent` chosen; share the body through a helper taking the mode label instead of copying it.
- [ ] **Step 2: Run** `npm run check` and `npm run test:e2e`; both pass in all six projects.
- [ ] **Step 3: Commit** `Test saving and rolling Invent`.
