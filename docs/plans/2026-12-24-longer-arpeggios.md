# Longer Arpeggios Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** Arpeggios that last 1, 2 or 4 bars, with Invent as a phrase, and the rates 1/8T, 1/16T and 1/32, shown exactly as they play.

**Architecture:** A note starts at a `Position`, not a whole `Step` (ADR 0028); `core/time` owns the only comparisons of fractional times. The player keeps going from step to step and hands over the notes inside each. The views take the number of cells in a bar as an input, which `core/arpeggio` works out from the rate. A phrase is one flat `Riff` over a group of bars, so the orders and Invent share one running note count.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-24-longer-arpeggios.md` and `docs/adr/0028-notes-between-the-steps.md`. Read both.

**Branch:** `claude/project-thread-lc5q6z` (the only branch this cloud environment may push), one pull request, merged with a merge commit.

## Global Constraints

- Length 1 plays exactly the notes `main` plays, for every order, seed, rate and meter that `main` has. Saved sessions load unchanged.
- No code outside `$core/time` compares, floors or divides a fractional start or end itself.
- A start is one division: `(slot * STEPS_PER_QUARTER) / notesPerQuarter`.
- The first bar for a seed is the same at Length 1, 2 and 4; the first two bars are the same at 2 and 4.
- Copy is exactly as the spec gives it. Hints and labels live in `src/ui/part-copy.ts`, `views-copy.ts` and `roll-copy.ts`.
- `src/ui/sound-output.test.ts` is the only file that may render sound; its loops live in `sound-loops-fixtures.ts`.
- ESLint's limits hold; `player.ts` and `sound-output.test.ts` are near the file limit, so new code goes beside them where it can.

## Review Focus

1. **Dragging the tempo slider while triplets play** changes the tempo many times within one step: no note drops, doubles or moves off its time. Task 2.
2. **Changing Rate from 1/16T to 1/4 mid-step**, with a Long gate: nothing hangs or strikes twice. Task 2.
3. **Changing the meter to 6/8 and back** with 1/8T saved: plays 1/8, then 1/8T again, with Hits and Rotate fitted each time. Task 4.
4. **Hits 1 with a 4-bar Invent**: one note a bar, no error. Task 5.
5. **A loop shorter than Length** (2 chords at 4 bars), and adding a chord to it while it plays: bars 1 and 2 keep their notes. Task 5.

---

### Task 1: Notes start at a place

A refactor: nothing plays or looks different yet, but triplet events are handled right everywhere in `core`.

**Files:**
- Create: `src/core/time/places.ts`, `src/core/time/places.test.ts`
- Modify: `src/core/time/index.ts`, `src/core/arpeggio/{types,arpeggiate}.ts`, `src/core/arrangement/{arrange,damper}.ts`, `src/core/readout/{grid,notes,roll,spans}.ts`, every other user of `NoteEvent.step` in `src/playback`, `src/ui` and tests; `AGENTS.md`

**Interfaces, produced:**
```ts
// $core/time
/** Whether a note sounds at a place: started at or before it, not yet ended. */
export function covers(note: { start: Position; length: Duration }, at: Position): boolean;
/** Whether a note goes on past a place where another starts. */
export function runsPast(note: { start: Position; length: Duration }, at: Position): boolean;
/** The whole step a place falls in. */
export function stepOf(at: Position): Step;
/** Which of `cells` equal cells of a span of `size` steps a place, counted from its start, falls in. */
export function cellOf(within: Position, size: StepCount, cells: StepCount): number;
/** Orders two places, or two lengths; 0 when they are the same but for rounding. */
export function comparePlaces(a: Position, b: Position): number;
export function comparePlaces(a: Duration, b: Duration): number;
```
- One unexported tolerance of `1e-6` steps, used by all five. A place that much before a boundary counts as on it.
- `STEPS_PER_QUARTER` is exported from `$core/time`.
- Until Task 4 no rate gives fractional starts, so the tests of Tasks 1 to 3 build their events by hand (a helper in `src/playback/fake-engine/fixtures.ts` and one in `arrange-fixtures.ts`).
- `NoteEvent.step: Step` and `ArpNote.step` become `start: Position`. `roomAfter` returns `readonly Duration[]`.
- The renamed field makes the compiler point at every use; visit each and use a helper wherever it floored, compared or subtracted (`RollNotes` finding its first note included).

- [x] **Step 0: Pin what plays today.** Before any change, add a test in `src/core/arrangement` that hashes or snapshots compactly the arranged arpeggio's starts, pitches, lengths, velocities and names for every order, rate, meter and gate, three seeds, 1 and 3 octaves, Hits all and 5 with Rotate 2, over a triad and a seventh. It must pass unchanged for the rest of this plan.
- [x] **Step 1: Write the failing tests.** `places.test.ts`: for `slot` 0 to 383, a note at `slot * 4 / 6` of length `4 / 6` covers its start, does not cover the next start, and does not run past it; the same with `4 / 3` and `4 / 8`; `cellOf((slot % 24) * 4 / 6, 16, 24) === slot % 24`; `stepOf(4 / 3) === 1`, `stepOf(3 * (4 / 3)) === 4`; `comparePlaces(1/3 + 1/3 + 1/3, 1) === 0`. `damper.test.ts`: consecutive notes of one pitch at 1/16T with full length keep their lengths; one lengthened by half a step is cut at the next start. `spans.test.ts`: `soundingAt` finds one note at each triplet start. `roll.test.ts`: `roomAfter` for a pitch at 0 and 4/3 gives 4/3.
- [x] **Step 2: Run** `npx vitest run --project unit src/core`; the new tests fail.
- [x] **Step 3: Implement** the helpers, then the rename. Existing assertions change only in the field's name.
- [x] **Step 4:** In `AGENTS.md`, Architecture rule 4, add: a note starts at a `Position`, which may lie between steps, and fractional times are compared only through `$core/time`'s helpers (ADR 0028).
- [x] **Step 5: Run** `npm run fix && npm run check`; all pass. **Commit** `Let notes start between steps`.

### Task 2: The player between steps

**Files:**
- Create: `src/playback/player/player-between.test.ts`; a module beside `player.ts` for the handing over if `player.ts` would pass its limit
- Modify: `src/playback/player/{player,schedule}.ts`, `src/playback/fake-engine/fixtures.ts` (a triplet loop), `src/playback/fake-engine/fake-engine.ts` (an accessor `struck`: the notes handed over and not cancelled, with the ends they came to)

**Interfaces, consumed:** Task 1's helpers. **Produced:** nothing new outside the module; `SoundEngine` does not change.

**Decisions:**
- `stepTime` takes a `Position`. `Timeline` gains `lead: Seconds`, the length of the step just before the anchor. Times before the anchor use `lead`, those after it `stepLength`. `retime` and `rebaseTimeline` set `lead` to the length of the step they are called in, so a second change within the same step keeps the first tempo's `lead`.
- `byStep` groups by `stepOf(event.start)`; each note's time is `stepTime(timeline, absolute start)`.
- **The rest of the current step:** after `cancelFrom(now)` in `setSequence` and `setTempo`, and after a late tick skips steps, hand over the notes of the step sounding now whose time is at or after `now`. Only when `stepAt(now) < run.nextStep`: exactly on a step, `schedule()` hands them over itself. The step comes from `stepAt`, not from `stepOf(positionAt(...))`, as their tolerances differ.
- **Joining:** `joinBar` joins only notes that started before `now` (after a skip: from the first skipped step up to `now`). The one exception is a changed tempo, next.
- **`setTempo`:** a rest note that runs past the next step is given only up to it, and joins there with the notes already sounding. Its duration is the next step's time minus its own, not a count of steps times the new step length.
- **`setSequence` in a step whose tempo already changed:** the tempo's join at the next step stands, so a rest note is cut and joined in the same way, and joins are worked out from the new sequence, not replayed from `run.joined`.
- `changedParts` compares at the exact position, `positionAt(...)`, in both sequences. `follow` still receives a whole step; the fraction is added to what it returns. How long each note has left is compared with `comparePlaces`, not as text: the same bar at another place in the loop rounds differently, and a part that did not change must ring on.

- [x] **Step 1: Write the failing tests** with a one-part loop of 1/8T notes on alternating pitches, `gate` Long, at 96 BPM:
  - Played through two loops, every note is handed over once, within 1e-9 s of `start * stepLength`, across the loop's end.
  - The same loop set again at step 1.1: the note at 4/3 is struck once and lasts to 8/3; nothing is struck at step 2.
  - A loop with another pitch from step 0, set at step 1.5: the note that began at 4/3 is released at once, and the new one joins at step 2.
  - `setTempo` at step 1.1: the note at 4/3 keeps its old time, ends at step 2 and joins there for `2/3` of a step at the new tempo.
  - `setTempo` three times between 1.05 and 1.3, then `setSequence` with the same loop at 1.32: same result as one change.
  - No tick between steps 1 and 5.5: the note at 16/3 joins at step 6 and the one at 20/3 comes at its time; with the tick at 5.2, the note at 16/3 is struck at its own time.
  - `setSequence` and `setTempo` called exactly on a step, for triplets and for block chords: each note is struck once.
  - A bar moved by one bar with `follow`, tried at 200 places within a step, for block chords and for triplets: no unchanged part is released or struck again.
  - `setSequence` from a 1/16T Long loop to a 1/4 loop at step 0.5: nothing of the old loop sounds after it.
  - **A property over 200 seeds** (`seededRandom`): 1/16T or 1/32 loops with random `setTempo` and same-loop `setSequence` calls at random times, some of them exactly on a step, and ticks at most 0.09 s apart (under `LOOKAHEAD`). No two notes in `struck` share pitch and time, and at every sampled time the pitches sounding are those of a model that adds up the tempo changes itself. Sample away from boundaries by 1 ms. With gaps up to 0.4 s, check only that nothing is struck twice.
- [x] **Step 2: Run** `npx vitest run --project unit src/playback`; they fail.
- [x] **Step 3: Implement.** Every existing player test passes unchanged.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Hand over notes between steps`.

### Task 3: The views between steps

**Files:**
- Modify: `src/core/readout/grid.ts`, `src/ui/{StepGrid,RollNotes,RollScroller,RollView,PianoRoll,PartSheet}.svelte`, `src/ui/{roll-copy,views-copy}.ts` and their tests

**Interfaces, produced:**
```ts
// $core/readout: `cells` is how many cells the bar is shown in; GridCell.step becomes `index: number`
export function gridCells(bar: { sequence: Sequence; part: Part; bar: number; meter: Meter }, cells: StepCount): readonly GridCell[];
// roll-copy.ts
export function barTexts(sequence: Sequence, chords: readonly Chord[], meter: Meter, cells: StepCount): readonly string[];
// views-copy.ts
export function stepsHint(cells: StepCount, meter: Meter): string;
```
- `StepGrid`, `RollNotes`, `RollScroller` and `RollView` get a prop `cells: StepCount`. Until Task 4 every caller passes `stepsPerBar(meter)`.
- Lines in `RollNotes` are placed by cell and sorted into bar, half, count and step by whole-number arithmetic on the cell's index.
- Hints: today's sentence for sixteenths; else its first sentence becomes `One square per triplet note.` (1/8T), `One square per fast triplet note, six to a beat.` (1/16T), `One square per 1/32 note.`; the second sentence stays.

- [ ] **Step 1: Write the failing tests:**
  - `grid.test.ts`: twelve 1/8T notes in a 4/4 bar with 12 cells give twelve `start` cells, in bar 1 and in bar 16; with a Long gate no cell is `held`; 1/16T in 3/4 with 18 cells; 1/32 in 6/8 with 24.
  - `roll-copy.test.ts`: starts `2.1, triplet 2 of 3`; `2.1, triplet 2 of 6`; at 1/16T the fourth note of a beat is `2.1.3`; `2.1.3 and a half`; `2.1.1 and a half`. Lengths 1/8, 1/6, 1/4, 1/3, 1/2, 2/3 and 4/3 read `an eighth of a step`, `a sixth of a step`, `a quarter of a step`, `a third of a step`, `half a step`, `two thirds of a step`, `one and a third steps`, also when the number is off by 1e-12.
  - `StepGrid.test.ts`: at 360 and 1280 px, for 12, 24 and 32 cells in 4/4, 18 in 3/4 and 24 in 6/8, no name `F♯5` is wider than its cell and nothing overflows the sheet's width; beats stay whole on a row unless one alone does not fit, when it breaks at its half; at position 4/3 of 12 cells the second is outlined.
  - `RollNotes`: 12 cells draw 12 lines a bar, the count lines on every third; a phone still shows one whole bar.
  - `PianoRoll.test.ts`: a note of 1/8 step in a 64 px bar is drawn at least 1 px wide.
- [ ] **Step 2: Run** the changed files' tests; they fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Show notes between steps`.

### Task 4: The new rates

**Files:**
- Modify: `src/core/arpeggio/{types,arpeggiate,index}.ts`, `src/ui/{ArpPartBody,PartSheet,RollView}.svelte` and where they get their `cells`, `src/ui/RhythmFields.svelte`, `src/ui/part-copy.ts`, `src/state/saved/parse-parts.test.ts` and the tests of each

**Interfaces, produced** (`$core/arpeggio`):
```ts
export type ArpRate = '1/4' | '1/8' | '1/8T' | '1/16' | '1/16T' | '1/32';
/** The rates a meter offers, in menu order. */
export function arpRates(meter: Meter): readonly ArpRate[];
/** The rate in effect: a triplet rate plays as its straight one in 6/8. */
export function fittedRate(rate: ArpRate, meter: Meter): ArpRate;
/** Cells in a bar of the arpeggio's own views, for the rate in effect: its slots for triplets and 1/32, else sixteenths. */
export function arpCells(meter: Meter, rate: ArpRate): StepCount;
```
- `arpSteps`, `arpCells` and `arpeggiate` fit the rate themselves. Accents are decided from the slot's number, not its fractional start.
- `MOST_HITS` and `MOST_ROTATE` become 31.
- Rate is a `SelectField` over `arpRates(meter)`, showing `fittedRate`; hint as in the spec. A small function in `ui` gives any part's `cells`: `arpCells` for the arpeggio, `stepsPerBar` for the others.

- [ ] **Step 1: Write the failing tests:**
  - Notes per bar for each rate and meter exactly as the spec's table; every start within a bar strictly increasing; for `n = 4, 8` or `6` notes per quarter, each start on a quarter is a whole number exactly; accents fall on the beats only.
  - In 6/8, `1/8T` gives the same notes as `1/8`, and `1/16T` as `1/16`, with Hits 7 and Rotate 5 fitted to the straight count.
  - `arpCells` for every rate and meter: 16, 16, 12, 16, 24, 32 in 4/4; 12, 12, 9, 12, 18, 24 in 3/4; 12 in 6/8 for all but 1/32, which gives 24.
  - Task 1's pinned notes still pass.
  - `isArpHits(31)`, `isArpRotate(31)` true; 32 false. Saved `1/16T` and hits 31 load; `1/64` falls back to `1/8`.
  - `ArpPartBody`: six rates in 4/4, four in 6/8; with `1/8T` saved in 6/8 the menu shows `1/8`, and `1/8T` again back in 4/4; 7 hits at `1/8T` in 4/4 names the West African bell.
  - `RhythmFields`: at 360 px the pattern of 24 and of 32 steps stays inside its box and no two marks overlap; it may wrap, on a beat.
  - `App`-level: at 1/8T the arp's grid has 12 cells, the chords' 16.
- [ ] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Add triplet and 1/32 arpeggio rates`.

### Task 5: Length and the phrase

**Files:**
- Create: `src/core/arpeggio/phrase.ts`, `src/core/arpeggio/phrase.test.ts`
- Modify: `src/core/arpeggio/{types,riff,arpeggiate,index}.ts`, `src/core/arrangement/arrange.ts`, `src/state/saved/parse-parts.ts`, `src/ui/{ArpPartBody,ArpOrder}.svelte`, `src/ui/part-copy.ts`, tests

**Interfaces, produced:**
```ts
export type ArpBars = 1 | 2 | 4;                       // ARP_BARS: readonly ArpBars[]
// ArpSettings gains `bars: ArpBars`, default 1
// ArpeggiateInput gains `bar: number`, the bar's place in the loop, from 0
/** The riff of a whole group of bars; `notes` is how many play in each. */
export function inventPhrase(random: Random, notes: number, bars: ArpBars): Riff;
```
- **Running count:** a note's number is `(bar % bars) * notesPerBar + place`; it goes to `toneIndex` for every mode. For Length 1 `inventPhrase` returns `inventRiff`'s riff itself, so nothing changes; for 2 and 4 it returns one position for every note of the group, so `riffTone` works as it is.
- **Drawing order:** the idea by `inventRiff`, then the ending, then the contrast, from one generator.
- **Ending:** keep `Math.ceil(notes / 2)` positions of the idea's bar; draw at most 8 more, each by one of the riff's weighted moves from the one before; repeat those drawn to fill the bar.
- **Contrast:** `inventRiff` moved up two positions, filling the bar.
- **Redraw** an ending or contrast until, folded onto 3 tones and onto 4, it differs somewhere from the idea's bar, and for a contrast of two notes or more until its moves in the bar differ too. This always ends: folding keeps odd and even apart, and one step either way changes that.
- `ARP_MODE_HINTS` stays a record for every order but Invent; a function `arpModeHint(mode, bars)` adds Invent's, and `rollArpHint(mode, bars)` replaces `ROLL_ARP_HINTS`. `ArpOrder` gets a `bars` prop.
- `notes === 1`: the ending is the idea; `notes === 0` cannot happen, as Hits is at least 1.

- [ ] **Step 1: Write the failing tests:**
  - `phrase.test.ts`, for seeds 1 to 200 and `notes` of 1, 2, 3, 8, 9, 16 and 32: length `notes * bars`; bar 1 equals the riff repeated; the 2-bar phrase is a prefix of the 4-bar one; bar 4 equals bar 2; bar 2 keeps the first `Math.ceil(notes / 2)`; new moves within -2 to 2; at 32 notes the second half of bar 2 repeats every 8; the audible differences above on 3 and on 4 tones; the contrast starts at 2 and its moves differ.
  - `arrange`: Up over triads at 1/8 and Length 2 plays tones `0 1 2 0 1 2 0 1`, `2 0 1 2 0 1 2 0`, then starts again; a triad then a seventh keeps the count; 5 bars at Length 4: bar 5 equals bar 1 for the same chord; 2 chords at Length 4, then a third added: bars 1 and 2 unchanged; Random is the same at every Length; Task 1's pinned notes still hold at Length 1; Invent with Hits 1 at Length 4 plays four single notes.
  - State: a missing, `3` or `'2'` value loads as 1; 2 and 4 load; the value is kept while the order is Random.
  - `ArpPartBody`: `1 bar`, `2 bars`, `4 bars` after Rate, with the spec's two hints; absent for Random. Invent's hint ends `that repeats every bar.`, `every 2 bars.` or `every 4 bars.`, and its roll hint `it then repeats every bar.` in the same three forms.
- [ ] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Let arpeggios last up to four bars`.

### Task 6: Sound, speed and browsers

**Files:**
- Modify: `src/ui/sound-output.test.ts`, `src/ui/sound-loops-fixtures.ts`, `tests/e2e/explorer-and-presets.test.ts` or a new `tests/e2e/longer-arpeggios.test.ts`

- [ ] **Step 1: Sound tests.** At 200 BPM, 1/32 with a short gate: in Electric piano and in Pluck, each note's peak is at least half that of the same note at 1/16. For every sound of the arpeggio's catalogue, the densest loop (three octaves, seventh chords, Long gate, all parts at full level) at 1/16T and at 1/32 stays at or under full scale. If one fails, fix the engine, not the limit.
- [ ] **Step 2: Browser tests:** choose Invent, `4 bars` and `1/8T` over a loop of the same chord four times: the grid shows 12 cells, bars 1 and 2 differ, and bars 2 and 4 are alike; a reload keeps the notes; the arpeggio's large roll opens, plays and closes; at 360 px nothing overflows sideways.
- [ ] **Step 3: Measure** as section 5 of `2026-12-24-smooth-edits.md` says, with the arpeggio at 1/32, `main` at 1/16 beside it: no task over 100 ms when playing, removing or adding a chord or changing the key; and opening the large roll while playing drops no notes, with the playhead's frame times there no worse than in the lanes. Fix what fails, with a test. The numbers go in the pull request; the script is thrown away. Add the fast-note check to the description of `sound-output.test.ts` in `AGENTS.md`.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`; all six projects pass. **Commit** `Test long and fast arpeggios`.
