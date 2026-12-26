# Arpeggio Lift Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** At 2 and 4 bars every order but Random and Invent varies by Lift, which can be switched off.

**Architecture:** `core/arpeggio/lift.ts` turns an order's places for one bar into notes, given the bar's place in its group; `arpeggiate` picks it or the running count. Everything shown comes from the same note events, so no view changes but the arpeggio's sheet.

**Spec:** `docs/specs/2026-12-26-arpeggio-lift.md`. **Branch:** `claude/project-thread-lc5q6z` (the only one this environment may push), one pull request, merged with a merge commit.

## Global Constraints

- Length 1, Random and Invent play exactly what `main` plays; so does everything with Lift off. `arrange-pinned.test.ts` passes unchanged.
- Copy is exactly as the spec gives it, in `src/ui/part-copy.ts`.
- `core` stays pure; no new packages; ESLint's limits hold.

## Review Focus

1. Hits and Rotate that leave one half of the bar silent, or one note in it. Task 1.
2. Three octaves near a sound's top, where dropping an octave falls below the range (Soft pad and Pluck, Pedal). Task 1.
3. Switching Lift while it plays: like every edit, through the new sequence. Nothing to build; the browser test does it. Task 2.
4. A loop that ends inside a group. Task 1.

### Task 1: The notes of Lift

**Files:** create `src/core/arpeggio/lift.ts` and `lift.test.ts`; modify `src/core/arpeggio/{types,arpeggiate,tones}.ts` and tests that set `bars` to expect the running count (they get `lift: false`), `src/state/saved/parse-parts.ts` and its test (the new field must be parsed for the types to hold).

**Interfaces, produced:**
```ts
// types.ts: ArpSettings gains
/** Whether 2 and 4 bars lift the orders' patterns instead of carrying them on. */
readonly lift: boolean; // DEFAULT_ARP: true
// tones.ts
/** The chord's note at a place counted from the lowest; places past the top go on into the next octave. */
export function toneAt(tones: readonly VoicedNote[], place: number): VoicedNote;
// lift.ts
export interface LiftInput {
  readonly mode: ArpMode;
  /** The place the order gives each of the bar's notes, from the lowest tone. */
  readonly places: readonly number[];
  /** How many come before the bar's second part, as counted: `liftedNotes` keeps it from 1 to one less than all. */
  readonly before: number;
  /** The bar's place in its group, from 0: `input.bar % settings.bars`. */
  readonly bar: number;
  readonly tones: readonly VoicedNote[];
  readonly range: MidiRange;
}
export function liftedNotes(input: LiftInput): readonly VoicedNote[];
```
- The octaves the tones really span can be fewer than the setting, as `arpTones` drops those that do not fit: the next octave is found from the tones themselves (last tone minus first, rounded up to whole octaves), and a stack whose top octave was dropped is tested.
- The second part's start in steps: 8 in 4/4 and 3/4, 6 in 6/8, as a `Record<Meter, StepCount>`; a slot is compared with it by whole numbers (`slot * STEPS_PER_QUARTER` against `start * notesPerQuarter`).

- For "or else", lay out both parts for the first lift, octave drop included; if the pitches at the split are equal, lay them out for the other. One note in the bar is handled apart: lifts 0, 1, 2, 1.
- `arpeggiate` is near the function limit: split off the slots played and the choice of notes. Lift applies when `lift && bars > 1 && !isSeeded(mode)`.
- Bring up to date the comments on `arpeggiate`, `ArpSettings.bars` and `toneIndex`.
- `parseArp` reads `bars` first; `lift` is the saved value if a boolean, else `bars === 1`.
- Existing tests that change: `arpeggiate-bars.test.ts` (`played`), `arrange-phrase.test.ts` (`two`, `four`), `parse-parts.test.ts` (`lift: false` in the full record).

- [x] **Step 1: Write the failing tests** of the spec's section 6, Core and State, with written-out notes also for 3/4, 6/8, a triplet rate, and Pedal over Bdim at 3 octaves in Pluck's range. The property test is split by order with `it.each`, uses length 4 (one check says length 2 is its first two bars), and C, Dm and Bdim. It runs over every order, rate, meter, octave count, hits 1, 2, 3, 5 and all with rotate 0 to 3, triad and seventh, and each `SYNTH_SOUNDS` range written out as numbers (core may not import playback).
- [x] **Step 2: Implement**; add `lift: false` where existing tests want the running count.
- [x] **Step 3:** `npm run fix && npm run check`. **Commit** `Lift the orders over longer arpeggios`.

### Task 2: The switch

**Files:** modify `src/ui/{ArpPartBody.svelte,part-copy.ts}`, `src/ui/ArpPartBody-length.test.ts`, `tests/e2e/longer-arpeggios.test.ts`, `README.md`.

- [x] **Step 1: Write the failing tests**: Lift shows after Length at 2 and 4 bars for Up, not at 1 bar, nor for Random or Invent; switching it reports `{ lift: false }` and `{ lift: true }`, and `aria-checked` follows; the three hints word for word. Browser: the spec's section 6, switching Lift while it plays; `setUp` and `bars` in the test file take the chords, chip and number of cells (16 at 1/8).
- [x] **Step 2: Implement** with `Switch.svelte`, as Voice leading does. README: longer patterns lift, or carry on over the bar line.
- [x] **Step 3:** `npm run check` and `npm run test:e2e`. **Commit** `Let Lift be switched off`.
