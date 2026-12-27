# More Ways to Play Chords Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** Fourteen more chord rhythms, with Tied and Invent among them, and a Strum, all shown exactly as they play.

**Architecture:** The rhythms stay a table of hits in `core/rhythm`, with a few new words for which notes a hit plays; Invent makes the same hits from a seed. The chord part moves out of `arrange.ts` into its own file, where a bar's notes are damped, then tied, then strummed. A tied note is one long event that carries its spelling in each later bar, and a strummed note carries the place its strike begins, so every view reads both from the event. One helper in `core/readout` says which notes a bar has, struck or ringing.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-25-more-ways-to-play-chords.md` and `docs/adr/0029-strummed-chords-leave-the-grid.md`. Read both.

**Branch:** `claude/project-thread-91c2rg` (the only branch this cloud environment may push), one pull request, merged with a merge commit.

## Global Constraints

- The six rhythms of today, with Strum Off, play exactly the notes `main` plays. Saved sessions load unchanged.
- Steps in the spec count from 1; `Hit.step` counts from 0.
- No code outside `$core/time` compares, floors or divides a fractional start or end itself (ADR 0028).
- Tapping a chord and Hear the pair (`arrangePreview`, `arrangePair`) do not change.
- Names, hints and lines are word for word as the spec gives them.
- The player and the sound engine need no change. If a test shows otherwise, stop and tell the planner.
- `arrange.ts` (214 counted lines of 250), `studio.svelte.ts` (235) and `actions.ts` (207) are near the file limit: new code goes beside them. New chord copy goes in `src/ui/chord-copy.ts`, as the bass has `bass-copy.ts`; `PATTERN_HINTS` and the two `ROLL_CHORD_PART_*` texts move there from `part-copy.ts`.
- [Pull request 46](https://github.com/greyfocus/astrochord/pull/46), the New idea dice, touches the same settings and sheets but is not built. Nothing here waits for it; whichever is built second adapts.

## Review Focus

1. **Opening the large roll in a late bar of a long Tied loop of one chord:** the notes began many bars earlier, yet are drawn and named at once. Task 4.
2. **Changing the time signature while a tied note rings or a strum is under way:** nothing hangs, doubles or drops. Task 7.
3. **Dragging the tempo slider during a Slow strum:** no note still to come is dropped or doubled, and many changes within a step sound as one does. Task 7.
4. **Five sharp notes ringing on at 360 px:** the line under the grid wraps inside the sheet, and the controls below still do not move from bar to bar. Task 4.
5. **Changing the meter with Invent chosen, then Invent another:** the new pattern differs in the meter now playing, not only in the one before. Task 2.

---

### Task 1: Twelve written rhythms

**Files:**
- Create: `src/core/arrangement/arrange-chords-pinned.test.ts`, `src/core/rhythm/{types,hits,stabs,broken,voices}.ts`, `src/core/rhythm/{broken,voices}.test.ts`, `src/ui/chord-copy.ts`, `src/ui/chord-copy.test.ts`
- Modify: `src/core/rhythm/{patterns,table,index}.ts`, `src/core/arrangement/arrange.ts`, `src/state/parts/rolls.ts`, `src/ui/{ChordsPartBody.svelte,part-copy.ts}`, tests, among them those that list six rhythms: `patterns.test.ts` and `ChordsPartBody.test.ts`

**Interfaces, produced by `$core/rhythm`:**
```ts
/** `nth` counts as Array.at does, from the lowest (0) or from the top (-1), and plays nothing past the voicing's end. */
export type HitVoices = 'all' | 'bass' | 'upper' | 'outer' | 'inner'
  | { readonly index: number } | { readonly nth: number };
/** The notes of a voicing, lowest first, that a hit plays. Moves here from arrange.ts's notesOf. */
export function playedBy<T>(voicing: readonly T[], voices: HitVoices): readonly T[];

export const PATTERN_GROUPS = {
  held: ['block', 'ballad'],
  stabs: ['pulse', 'stabs', 'charleston', 'push', 'backbeat', 'funk'],
  broken: ['boom-chick', 'broken', 'rocking', 'build-up', 'outside-in', 'dotted',
           'anchor', 'cascade', 'bounce', 'run-and-land'],
} as const;                       // Task 2 adds 'invent' last, Task 3 'tied' after 'block'
export type PatternGroup = keyof typeof PATTERN_GROUPS;
export const PATTERN_IDS;         // the three groups in turn: the menu's order
```
- The spec's words: *low* is `bass`, *second* `{ nth: 1 }`, *top* `{ nth: -1 }`, *rest* `upper`. Build-up's five hits are `nth` 0 to 4 and Cascade's falls `nth` -1 to -5, so a smaller voicing leaves out the hits it has no note for. `index` stays as it is, for Broken chord.
- `types.ts` takes the types, `hits.ts` the helpers that more than one table file needs, `stabs.ts` and `broken.ts` the rows; `table.ts` puts them together.
- **Loudness:** first strike of the bar 0.8 and the others 0.65, except: Backbeat all 0.75, as Offbeat stabs; Push's later hits 0.7; Rocking's later low notes 0.7 and its rest 0.6; Run and land 0.7, 0.6, 0.6, 0.8, 0.6.
- **The roll:** `rollChordPart` keeps its signature here and becomes one `weightedPick` over every voicing and rhythm pair but the current one, each weighing `1 / size of its rhythm's group`. That is the spec's draw (group, rhythm, voicing, again if nothing changed) without a loop.
- `chord-copy.ts` has `PATTERN_GROUP_LABELS: Record<PatternGroup, string>`: `Held`, `Stabs and pulses`, `Broken`. The Rhythm menu passes them to `SelectField`'s `groups`.

- [x] **Step 1: Pin today's notes.** `arrange-chords-pinned.test.ts`, in the way of `arrange-pinned.test.ts`: hashes of start, pitch, length, velocity and name for the six rhythms (written out), three meters, and a triad's then a seventh chord's bar in Close, Open and Spread. It passes on `main`'s code.
- [x] **Step 2: Write the failing tests:**
  - Each new rhythm in each meter gives the spec's rows of sections 3.1 and 3.2: steps, lengths and voices, written out again in the test.
  - `playedBy` for every word with three, four and five notes; `nth` 3 and -4 of a triad give nothing.
  - No two rhythms, Tied aside once Task 3 adds it, give the same starts, lengths and notes, in any meter, with three, four and five notes.
  - Every rhythm plays every note of the voicing in each bar, with three, four and five notes and as arranged in every Voicing style.
  - Every hit stays in its bar. The first strike is the strongest in each new rhythm but Run and land (its landing is at least as strong) and Backbeat (all alike).
  - Triads and sevenths of Build-up: the last note starts by step 9 and all end with the bar. Cascade: each note ends at the next fall or the bar's end.
  - The roll: never the current pair; over 3,000 seeded draws, each from the result of the one before, each group comes up between 30% and 37% of the time, and each voicing too. (Always drawn from the default, Held would come up less, as the current pair is left out.)
  - `ChordsPartBody`: three option groups with the rhythms in the spec's order; each new hint as in the spec.
- [x] **Step 3: Run** them; they fail. **Step 4: Implement.**
- [x] **Step 5: Run** `npm run fix && npm run check`. **Commit** `Add twelve chord rhythms in three groups`.

### Task 2: Invent

**Files:**
- Create: `src/core/rhythm/invent.ts`, `src/core/rhythm/invent.test.ts`
- Modify: `src/core/rhythm/{patterns,table,types,index}.ts`, `src/core/arrangement/arrange.ts`, `src/state/parts/{parts,rolls,index}.ts`, `src/state/saved/parse-parts.ts`, `src/ui/{ChordsPartBody,PartSheet}.svelte`, `src/ui/{studio.svelte,actions,chord-copy}.ts`, tests

**Interfaces, produced:**
```ts
// $core/rhythm
export const CHORD_SEED = 1;
export type WrittenPatternId = Exclude<PatternId, 'invent'>;
export function pattern(id: PatternId, meter: Meter, seed?: number): Pattern; // seed: CHORD_SEED when absent
/** Whether two seeds invent the same pattern in this meter. */
export function sameInvention(a: number, b: number, meter: Meter): boolean;
// $core/arrangement: ChordPartInput gains `readonly seed?: number`, absent as CHORD_SEED
// $state/parts: ChordPartSettings gains `readonly seed: number`, default CHORD_SEED
export function rollChordPart(settings: ChordPartSettings, random: Random, meter: Meter):
  Partial<ChordPartSettings>;   // voicing and pattern, and a seed when the pattern is Invent
export function rollInvention(settings: ChordPartSettings, random: Random, meter: Meter):
  Pick<ChordPartSettings, 'seed'>;
// Studio.inventChords(): boolean; Actions.inventChords(): void
// ChordsPartBody gains props oninvent, moreOpen, onmore
```
- **The draw,** from `seededRandom(seed)`, tried as throwaway code over 50,000 seeds a meter (2 to 5 tries on average, 48 at most; 61% to 66% of later starts on eighths; 99 or 100 patterns from 100 seeds):
  1. How many strikes: 5 to 8 in 4/4, 4 to 6 in 3/4 and 6/8, each as likely.
  2. Step 1, then the others from the rest of the bar without repeats, an eighth note weighing 3 and a sixteenth between 1.
  3. The first strike is low (7 in 10) or outer; each later one is any of low, second, top, rest and outer but the one before, each as likely.
  4. Each lasts to the next start or the bar's end. One of several notes with more than 2 steps of room is cut, 4 times in 10, to 1 or 2 steps.
  5. All of it is drawn again, from the same generator, until it keeps every rule of the spec's section 3.3 that the steps above do not ensure: no strike over 6 steps, the syncopation, no three one-step gaps in a row, a strike of one note, rest among the strikes, and unlike every written rhythm when played with three, four and five notes.
- Loudness: the first strike 0.8, the others on a beat 0.7, the rest 0.6.
- `PATTERN_TABLE` becomes a `Record<WrittenPatternId, PatternRow>`, and `patternName('invent')` is `Invent`, a constant in `patterns.ts`.
- `rolls.test.ts` ("changes only the voicing and the pattern") allows a seed with Invent.
- `arrange.ts` asks for the pattern once per loop, not once per bar.
- `rollInvention` and the roll landing on Invent use `rollLineSeed` with `sameInvention` in the meter given. Without Invent the roll leaves the seed out.
- For Invent only, in the spec's order: Invent another after the steps (a `RollRow`), then the roll, then `MoreRow` with `SeedField`, using `reveal.moreOpen.chords`, which exists. The closed row's summary is `summaryOf([seedSummary(seed, CHORD_SEED)])`.

- [x] **Step 1: Write the failing tests:**
  - `invent.test.ts`, seeds 0 to 1,999 in each meter: each rule of 3.3 as its own test, checked by code that does not import the generator's own checks; those about notes with voicings of three, four and five. More than half of all later starts are on eighths. Seeds 0 to 99 give at least 90 patterns. The same seed gives equal hits twice.
  - `arrange`: every bar has the same steps, lengths and words over a triad and a seventh; the seed alone changes them; 4/4, then 3/4, then 4/4 gives the first notes again.
  - State: a missing, negative, fractional or `'5'` seed loads as `CHORD_SEED`; a saved state from before this work loads unchanged; `rollInvention` differs from the current pattern in 300 rolls per meter, also when `random` always gives 0; two seeds that agree in 4/4 but not in 6/8 (found by the test) are told apart by meter.
  - The roll: landing on Invent gives a new seed; Invent to Invent changes the pattern; elsewhere no seed.
  - `ChordsPartBody`: `Invent another` with its hint, and More, for Invent only; More names `seed 7` closed and nothing for the default.
  - `Studio`, set to 6/8, with a seed whose next one gives the same pattern in 6/8 but not in 4/4 (the test searches for it) and a `random` that draws that next one: `inventChords` and a roll from Invent to Invent both change the 6/8 pattern.
  - `App`: Invent another changes the grid and the saved seed; typing a seed under More changes the grid at once; Start again resets the seed; Undo brings it back.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Let the chords invent a broken rhythm`.

### Task 3: Tied notes in core

**Files:**
- Create: `src/core/arrangement/{events,chord-part,tie}.ts`, `src/core/arrangement/{tie,arrange-tied}.test.ts`, `src/core/readout/bars.ts`, `src/core/readout/bars.test.ts`
- Modify: `src/core/arrangement/{arrange,damper,index}.ts`, `src/core/rhythm/{patterns,table}.ts`, `src/core/readout/{grid,notes,roll,index}.ts`, `src/ui/{RollScroller,RollNotes}.svelte`, `src/ui/chord-copy.ts`, `src/playback/player/player-shown.test.ts`, other tests

**Interfaces, produced:**
```ts
// $core/arrangement: NoteEvent, now in events.ts, gains
/** For a tied note, its name in each later bar it rings through, as that bar's chord spells it. */
readonly ringsOn?: readonly PitchName[];

// chord-part.ts
export function chordPartEvents(voicings: readonly (readonly VoicedNote[])[], meter: Meter,
  part: ChordPartInput): readonly NoteEvent[];
// tie.ts: block bars in, each note joined to the same key in the bar after it
export function tied(bars: readonly (readonly NoteEvent[])[]): readonly NoteEvent[];

// $core/readout, bars.ts: the only place that says which bars a note belongs to
export interface NoteInBar {
  readonly event: NoteEvent;
  /** As this bar's chord spells it. */
  readonly name: PitchName;
  /** Whether it rings on from the bar before. */
  readonly tied: boolean;
}
/** The first bar and the last, from 0, that name the note. */
export function barsOf(event: NoteEvent, barSteps: StepCount): { readonly first: number; readonly last: number };
export function notesInBar(events: readonly NoteEvent[], bar: number, barSteps: StepCount): readonly NoteInBar[];

// changed
export interface BarNote { name; pitch; readonly tied: boolean }
export function keyNames(sequence: Sequence, meter: Meter): ReadonlyMap<Midi, PitchName>;
/** Replaces roomAfter. Per event, each place its name stands (its start, then each bar it rings into) and the room to the next name on its row or the loop's end. */
export function rollNames(sequence: Sequence, meter: Meter):
  readonly (readonly { readonly at: Position; readonly name: PitchName; readonly room: Duration }[])[];
```
- `ringsOn` is absent on a note that is not tied, so today's events stay equal. `barsOf` uses `ringsOn`'s length, never the note's end.
- Tied's row in the table is Block's; `chordPartEvents` joins the bars when the pattern's id is `tied`. Order inside it: damp each bar's notes, tie, and in Task 5 strum. `arrangeProgression` still damps and sorts the whole.
- The first bar is never joined to the last: the loop strikes every note on each pass.
- `gridCells`: `names` lists struck notes only; `whole` compares the distinct pitches struck in the square with the distinct pitches of `notesInBar`; a bar with nothing struck is all held squares.
- `barNotes` lists struck and ringing notes together, lowest first; `as-played` puts ringing ones first. The keyboard's outline then needs no change.
- In `RollNotes` a note's slot, which clips what is outside it, spans from the note's start to the end of its last place's room, so a tied note is never cut at a bar line. Only the first name is drawn here, in the first place's room; Task 4 draws the others.
- `player-shown.test.ts` compares a bar's notes with `tied: false` to those started in it, and all of them to those sounding in it.

- [x] **Step 1: Write the failing tests:**
  - `tie.test.ts` and `arrange-tied.test.ts`: a key shared by two, three and all bars is one event of 32, 48 and the loop's length; a repeated chord strikes nothing in its bar; one chord gives Block's notes; the last bar's notes end with the loop and bar 1 strikes all, also when the last and first chords share keys; the same name an octave apart is struck; chords that share nothing give Block's events exactly; G♯3 then A♭3 is one event named G♯3 with `ringsOn` A♭3; voice leading on and off; three meters; the arpeggio and bass beside it unchanged.
  - `bars.test.ts`: first and last bar of a struck, a tied and an arpeggio note between steps; a Broken chord note ending at the bar line belongs to one bar.
  - Readouts, for G♯3 tied to A♭3: the grid of bar 2 lists only what is struck and is not `whole`; bar 2's notes have A♭3 with `tied`; `keyNames` counts a tied note once per bar, in that bar's spelling; `rollNames` gives a place at each bar line with room to the next, and for `main`'s loops exactly `roomAfter`'s lengths. In `RollNotes`, a tied note's visible box crosses the bar line.
  - Task 1's pinned notes still pass.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Let chords hold the notes they share`.

### Task 4: Tied notes in the views

**Files:**
- Create: `src/ui/StepLines.svelte`, `src/ui/StepLines.test.ts`, `src/ui/App-tied.test.ts`
- Modify: `src/ui/{PartSheet,NoteList,RollNotes}.svelte`, `src/ui/{roll-motion.svelte,roll-copy,views-copy}.ts`, tests

**Interfaces, produced:**
```ts
// views-copy.ts
export const ringingLine = (notes: readonly BarNote[]): string | null; // null when none is tied
export const copyName = (note: BarNote): string;                       // `G3 (tied)` or `G3`
// StepLines.svelte props: one entry per bar of the loop, and the bar shown
{ lines: readonly (string | null)[]; bar: number }
```
- **Keeping the room:** `StepLines` stacks every bar's line in one CSS grid cell, all but the shown bar's hidden with `visibility: hidden`, so the cell is as tall as the longest at any width. It is one line tall at least. It is not a live region: it would speak at every bar.
- `PartSheet` puts it under the step grid in the chord part's sheet only, while the rhythm is Tied. The arpeggio's and the bass's sheets have no lines.
- **Large roll:** each event stays one `data-note`. Inside its slot, a name (the two copies `RollName` has today, under the note and inside it) stands at each place of `rollNames`, in its own room.
- **Batches:** drawing begins with the first note that starts in the first bar in view or later, as now; the notes that ring into that bar, by `barsOf`, are drawn with the first batch, whatever their index.
- `roll-motion.svelte.ts`: `barOf` gives way to `barsOf`: `notesOf` takes every note the bar names, and `edgesOf` every note with any of its bars in view.
- `barTexts` uses `notesInBar`: ringing notes first, `E3 G3 still ringing`, then the phrases of the struck ones.

- [x] **Step 1: Write the failing tests:**
  - `StepLines`: only the shown bar's line is visible; its height is the same for every bar, at 360 px too with `Still ringing from the bar before: G♯3 B3 D♯4 F♯4 A♯4.`, which stays inside its box; with no lines at all it is still one line tall.
  - `App-tied`: with Tied over C, Am and Am again, Close and with voice leading, the line reads `Still ringing from the bar before: C3 E3.` in bar 2 and `Still ringing from the bar before: C3 E3 A3.` in bar 3; the third bar has held squares only; Notes to copy marks `(tied)`; the stopped keyboard outlines the whole chord in every bar; while playing the third bar its keys are lit; `Roll voicing and pattern` does not move from bar to bar, at 360 px too; the arpeggio's sheet has no line.
  - Large roll: a tied note is one drawn note with a name at each bar line, in each bar's spelling; at a phone's size, a 16-bar loop of one chord opened at bar 12 shows every note and name of that bar after the first batch, and so does a loop built by hand whose bars 1 to 8 strike five notes each, bars 9 to 13 hold one chord and bars 14 to 16 strike others, where the ringing notes are not in the first 24; turning to a bar with only ringing notes scrolls to them; the fades count them.
  - `roll-copy`: `Bar 2, Am: C3 E3 still ringing; A3 at 2.1, 16 steps`; a bar with nothing struck has only its ringing notes and never `no notes`.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Name the notes that ring on in every view`.

### Task 5: Strum in core and state

**Files:**
- Create: `src/core/rhythm/strum.ts`, `src/core/rhythm/strum.test.ts`, `src/core/arrangement/strummed.ts`, `src/core/arrangement/strummed.test.ts`
- Modify: `src/core/rhythm/index.ts`, `src/core/arrangement/{events,chord-part,arrange,index}.ts`, `src/core/readout/{grid,index}.ts`, `src/playback/player/player-shown.test.ts`, `AGENTS.md`, `src/state/parts/parts.ts`, `src/state/saved/parse-parts.ts`, `src/ui/studio.svelte.ts`, tests

**Interfaces, produced:**
```ts
// $core/rhythm
export const STRUMS = ['off', 'fast', 'slow'] as const;
export type Strum = (typeof STRUMS)[number];
export type StrumPace = Exclude<Strum, 'off'>;
export const DEFAULT_STRUM: Strum = 'off';
export const STRUM_GAPS: Readonly<Record<StrumPace, Duration>>;   // fast 1/8 of a step, slow 1/2
/** The pace a strike takes: Slow becomes Fast when its last note would start after the middle of its shortest. */
export function strikePace(pace: StrumPace, notes: number, shortest: Duration): StrumPace;
/** False for Broken chord, Build-up and Cascade, which never start two notes together. */
export function canStrum(id: PatternId): boolean;

// $core/arrangement: NoteEvent gains, on the notes of a strike of two or more
/** The strike it was strummed in: where that begins, and the pace it took. */
readonly strum?: { readonly from: Position; readonly pace: StrumPace };
// ChordPartInput gains `readonly strum?: Strum`, absent as off
export function strummed(events: readonly NoteEvent[], strum: Strum): readonly NoteEvent[];

// $core/readout, grid.ts
/** The paces of the bar's strikes, Slow first; empty when no strike has two notes. */
export function strumPaces(sequence: Sequence, bar: number, meter: Meter): readonly StrumPace[];
// $state/parts: ChordPartSettings gains `readonly strum: Strum`, default DEFAULT_STRUM
```
- `strummed` runs last in `chordPartEvents`, on notes already damped and tied: it groups the events by start, sorts each group by pitch, starts note `n` at `from + n * gap` and shortens it by as much, so ends stay exact. A strike of one note is returned as it is.
- `strikePace` compares with `comparePlaces`. Reaching the middle exactly keeps Slow.
- `gridCells` places a note by `strum.from` when it has one, else by its start, both for the square it starts in and for what carries on.
- `rollChordPart` returns no `strum`.
- `AGENTS.md`, architecture rule 7, gains: the step grid shows a strum in the square where it starts, and words beside it say how far apart its notes are (ADR 0029).

- [x] **Step 1: Write the failing tests:**
  - `strikePace`: Slow kept for 2 notes on 1 step, 3 on 2, 4 on 3 and 5 on 4; Fast for 3 on 1, 4 on 2 and 5 on 3. Fast stays Fast throughout.
  - `strummed`, two to five notes at both paces: exact starts, ends equal to those with Off, velocities equal, lowest first. A 4/4 bar of Push with five notes has both paces: Slow for its hits of 5 steps, Fast for the one of 3.
  - `arrange`: Ballad's low note and upper notes on step 1 are one strike, its other strikes their own; Tied strums only what is struck in each bar, with `ringsOn` kept; Dotted's inner notes are strummed in a seventh and not in a triad; Broken chord, Build-up and Cascade give the same events at every Strum; Off gives Task 1's pinned hashes for the six old rhythms; every event ends inside the loop; arpeggio and bass do not change; `arrangePreview` and `arrangePair` have no `strum`.
  - `canStrum` agrees with what is arranged: false exactly for the rhythms in which no two notes ever start together, with three, four and five notes.
  - The grid of a strummed bar equals that of the same bar with Off, for every rhythm, meter and pace. `strumPaces`: both for Push in 4/4 with a Spread seventh, only Slow with a triad, only Fast for Backbeat's triads at Slow, none for Broken chord and none for a Tied bar that strikes one note.
  - `player-shown.test.ts`: the views match what plays with Pulse and with Tied at both paces.
  - State: `strum` missing, `'medium'` or `true` loads as Off; `'slow'` loads; the roll leaves it; Start again resets it and Undo brings it back.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Strum the chords' strikes`.

### Task 6: Strum on screen

**Files:**
- Create: `src/ui/StrumField.svelte`, `src/ui/App-strum.test.ts`
- Modify: `src/ui/{ChordsPartBody,PartSheet}.svelte`, `src/ui/{chord-copy,views-copy,roll-copy}.ts`, tests

**Interfaces, produced:**
```ts
// chord-copy.ts
export const STRUM_LABELS: Readonly<Record<Strum, string>>;   // Off, Fast, Slow
export const STRUM_HINTS: Readonly<Record<Strum, string>>;
// views-copy.ts
export const GAP_NAMES: Readonly<Record<StrumPace, string>>;  // fast 'a 1/128 note', slow 'a 1/32 note'
export function strumLine(paces: readonly StrumPace[]): string | null;  // the spec's three lines; null for none
```
- `StrumField` is a `ToggleGroup` labelled `Strum` and its hint, after Rhythm's hint, shown while `canStrum(pattern)`. Its value stays saved while hidden.
- `PartSheet` shows a second `StepLines`, above the tied one, in the chord part's sheet only, while Strum is on and `canStrum`.
- **Text:** in `phrases`, notes with a `strum` go together by `strum.from`, whatever their lengths. A length without Strum is `event.length + (event.start - strum.from)`. One length for all: `C3 E3 G3 at 2.1, strummed a 1/32 note apart, 16 steps`. Several: the names of each length together, longest first, as in `C3 E3 G3 at 1.1, strummed a 1/128 note apart: C3 for 16 steps, E3 G3 for 6 steps`. The gap named is the strike's own pace.

- [ ] **Step 1: Write the failing tests:**
  - `ChordsPartBody`: three buttons and each hint; hidden for exactly the three rhythms; Slow, then Cascade, then Pulse shows Slow again.
  - `strumLine`: `Strummed: each note starts a 1/128 note after the one below.`, the same with `a 1/32 note`, and `Strummed: each note starts a 1/32 note after the one below, or a 1/128 note on short chords.`
  - `App-strum`: the strum's line alone, the tied one alone, both with the strum's first, and neither; the roll's button stays where it is over bars of Tied with Slow in which one bar strikes nothing; a strummed step's square lights as the strike sounds; with Off no line and no room.
  - `roll-copy`: the spec's phrases for both paces, for Ballad (as above) and for Tied with three lengths; Backbeat's triads at Slow name `a 1/128 note`.
  - Large roll and lanes: strummed notes stand at their exact starts and end together.
- [ ] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Choose a strum and see it in words`.

### Task 7: Playback, sound, speed and browsers

**Files:**
- Create: `src/playback/player/{player-strum,player-tied}.test.ts`, `tests/e2e/chord-rhythms.test.ts`
- Modify: `src/playback/fake-engine/fixtures.ts`, `src/ui/sound-loops-fixtures.ts`, `src/ui/sound-output.test.ts`, `README.md`

- `PartsLoop` gains `chordPattern?: PatternId` and `strum?: Strum`, and the sound fixtures' `Loop` gains `strum?`, `seed?` and `chordDegrees?` (Tied's repeated chord).

- [ ] **Step 1: Playback tests,** against the fake engine:
  - Strum: each note handed over at its exact time, once, also in the bar that crosses the loop's end; an edit half way through a Slow strike (another chord sound, another later chord, Strum to Off) neither drops nor repeats a note still to come; 40 tempo changes within one step of a Slow strike, as a dragged slider makes, give the same notes as one change there: those already begun are struck again once at the next step, as today, and none still to come is dropped or doubled. `player-between.test.ts` has the model.
  - Tied: no strike at the bar lines, all of bar 1 struck on the next pass; while a tie sounds, adding, changing, moving and removing a later chord, a tempo change, switching the part off and on, and a late tick: what sounds afterwards is what `soundingAt` says, and nothing hangs.
  - From 4/4 to 6/8 during a tie and during a strike: the notes of the old loop end, and what sounds is the new loop's.
- [ ] **Step 2: Sound tests.** New loops for `sound-output.test.ts`, all at or under full scale, Spread sevenths, each with the bass spec's arpeggio and bass: Pulse at 200 BPM in Electric piano with Fast and with Slow; Tied on one repeated chord in Soft pad; Cascade, and Invent with `CHORD_SEED`, at 200 BPM in Electric piano. If one fails, stop and tell the planner: the engine is not in this plan.
- [ ] **Step 3: Browser tests,** all six projects: choose Tied over C and Am, and the large roll shows a note crossing the bar line; choose Charleston and Slow, play, reload, and find both and the same grid; choose Invent, Invent another, reload, and find the same grid; at 360 px nothing overflows sideways.
- [ ] **Step 4: Measure** as section 5 of `2026-12-24-smooth-edits.md` and section 7 of `2026-12-24-larger-piano-roll.md` say, with Pulse in Spread sevenths over 16 chords and Strum Slow, `main` without Strum beside it. Fix what fails, with a test. The numbers go in the pull request; the script is thrown away.
- [ ] **Step 5: README.** The line on playing the chords says `in one of twenty rhythms, one of which makes up its own, and strummed if you like`, instead of `in one of six rhythm patterns`.
- [ ] **Step 6: Run** `npm run check` and `npm run test:e2e`; all six projects pass. **Commit** `Test tied and strummed chords`.
