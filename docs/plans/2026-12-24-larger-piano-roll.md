# Larger Piano Roll Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** A ⤢ button on each lane opens that part's notes full screen, large enough to copy into a DAW: which note, where it starts, how long it lasts.

**Architecture:** `core` gains what a DAW's numbering and the rows need, as pure functions. In `ui`, plain functions decide sizes and places (`roll-fit.ts`, `roll-place.ts`) and small components draw. The roll is a native modal `<dialog>` beside `Shell` in `App.svelte`; `Reveal` holds which part it shows. Page turning reuses `RowFollow` and `holdRow` as they are.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest in Chromium, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-24-larger-piano-roll.md`.

**Branch:** its own branch from `main`, one pull request, merged with a merge commit.

## Readings of the spec

- **Where words are made.** `core` returns numbers and names; the sentences of section 6 are made in `src/ui/roll-copy.ts`, as all copy is, and its unit test covers every length the spec lists.
- **A name that runs past its note** crosses from the part's colour onto the row. It is drawn twice at one place: in `--text` under the note, and in `--ink` inside the note, which clips it. Both show or neither does.
- **An edge with notes beyond it** (4.1) means notes of the bars in view, wholly or in part. A note in a bar off screen makes no fade.
- **One line in a short window** (4) needs a wide one: the parts, ✕, Play, a long position and a failed-sound status do not fit on one below 720 px. So it applies at most 600 px high and at least 720 px wide; a smaller phone keeps the parts above and the play bar below.
- **The parts wrap** where they do not fit beside ✕ (320 px with two parts off): ✕ keeps the top right corner and the last part goes under the first.
- **Large text** (200%) wins over the 20 px row and the 48 px keyboard: a row is at least as high as a line of its names, and the keyboard is `3rem` wide or as wide as its longest name needs. A count label that does not fit its count is left out whole; the bar's title stays.
- **After a rotation or resize** the shown bar becomes the first in view, or the roll goes to its end.
- **In view**, for a bar, is between the keyboard and the right edge, with the 1 px tolerance of `row-view.ts`.

## File structure

| File | Job |
|---|---|
| `src/core/time/counts.ts` (new) | Bar, count and sixteenth, as DAWs number them |
| `src/core/readout/roll.ts` (new) | The rows of a part, the names on its keys, the room after each note |
| `src/ui/roll-copy.ts` (new) | Labels and the text list |
| `src/ui/roll-fit.ts` (new) | Pixels per step and per row |
| `src/ui/roll-place.ts` (new) | Which bars are in view; where to scroll; which edges have notes beyond |
| `src/ui/RollKeys.svelte`, `RollRuler.svelte`, `RollNotes.svelte` (new) | The keyboard, the ruler, and the lines, notes and playhead |
| `src/ui/RollScroller.svelte` (new) | The one scroller holding the three, its sizes, scrolling and fades |
| `src/ui/RollView.svelte` (new) | The dialog: heading, parts, ✕, scroller, text list, play bar |
| `src/ui/LaneExpand.svelte` (new) | The ⤢ over a lane |

## Global Constraints

- Steps 18 to 48 px wide (narrower only where one bar would not fit), rows 20 to 36 px high (higher only for large text), names at least 12 px, controls at least 44 px.
- As many whole bars as fit, never fewer than one. The keyboard is `3rem` (48 px) wide at the usual text size; its width is measured, not assumed.
- `beatLength` and everything that sounds stay as they are.
- Notes come from `studio.sequence` through `partSequence`; nothing is computed twice. Read-only.
- The page behind never scrolls. Nothing about the roll is saved.
- While the roll is open, `Play`, `.playhead`, `[data-fade]` and the `Parts` group exist twice on the page: tests look inside `getByRole('dialog')`. The roll's scroller has the class `roll-scroll`, not `scroll`.
- Colours only from theme tokens (ADR 0026); no magic numbers (ADR 0023); ESLint's limits hold.

## Review Focus

1. **Escape with a sheet or card open under the roll** closes the roll only; a second Escape closes the sheet. Task 4.
2. **Space right after opening, and after tapping a part button.** The first plays. After a tap on a part, focus is on that button and Space presses it, as everywhere in the app. Task 4.
3. **Rotating at bar 12 of 16, stopped or playing:** bar 12 stays in view. Task 3.
4. **A sound that finishes loading, or audio that dies, while the roll is open:** the notes follow the new range, and the status shows in the roll's play bar. Tasks 3 and 4.
5. **Browser text size at 200%:** names that no longer fit disappear whole, never cut in half; the ruler's labels and the keys' names do not overlap or get cut. Task 2.

---

### Task 1: Counts, rows and names in core

**Files:**
- Create: `src/core/time/counts.ts`, `src/core/time/counts.test.ts`, `src/core/readout/roll.ts`, `src/core/readout/roll.test.ts`.
- Modify: `src/core/time/index.ts`, `src/core/readout/index.ts`.

**Interfaces:**
- Consumes: `Sequence`, `Meter`, `Step`, `StepCount`, `MidiRange`, `PitchName`, `pitchSpan`, `MIDI_RANGE`.
- Produces, from `$core/time`:
  - `countLength(meter: Meter): StepCount` (4 in 4/4 and 3/4, 2 in 6/8)
  - `interface Count { readonly bar: number; readonly count: number; readonly sixteenth: number }`, each from 1
  - `countAt(at: Step, meter: Meter): Count`
- Produces, from `$core/readout`:
  - `rollRows(sequence: Sequence): MidiRange | null`: a semitone beyond the span on each side, at least 12 rows, within MIDI 0 to 127; null with no notes
  - `keyNames(sequence: Sequence): ReadonlyMap<Midi, PitchName>`: per pitch, the spelling most used, the earlier on a tie
  - `roomAfter(sequence: Sequence): readonly StepCount[]`: per event, in the events' order, the steps from its start to the next start at its pitch, else to the loop's end

- [x] **Step 1: Write the failing tests.**
  - `counts.test.ts`: `countLength` for the three meters. A table for `countAt`: 4/4 step 0 → 1.1.1, 6 → 1.2.3, 16 → 2.1.1, 31 → 2.4.4; 3/4 step 11 → 1.3.4, 12 → 2.1.1; 6/8 step 2 → 1.2.1, 11 → 1.6.2, 12 → 2.1.1. `beatLength('6/8')` is still 6.
  - `roll.test.ts`: notes 60 to 76 give rows 59 to 77; one pitch, 60, gives 12 rows with 60 among them and at least one row on each side; notes at 0 or 127 stay within MIDI; no notes give null. `E#3` twice and `F3` once give `E#3`; once each gives the one that starts first. Room: two notes at 60 on steps 0 and 4 and one at 64 on step 2, in a loop of 16, give 4, 14 and 12, in the events' order.
- [x] **Step 2: Run** `npx vitest run --project unit src/core/time src/core/readout`; the new ones fail on missing exports.
- [x] **Step 3: Implement.** A span under 12 rows is padded alternately above and below, above first.
- [x] **Step 4: Run** the same command, then `npm run fix && npm run check`; all pass.
- [x] **Step 5: Commit** `Number notes as a DAW does`.

### Task 2: The roll, drawn

**Files:**
- Create: `src/ui/roll-copy.ts`, `roll-copy.test.ts`, `roll-fit.ts`, `roll-fit.test.ts`, `RollKeys.svelte`, `RollRuler.svelte`, `RollNotes.svelte`, `RollScroller.svelte`, `RollScroller.test.ts` (all in `src/ui`).
- Modify: `src/ui/keys.ts` (export `isBlackKey(pitch: Midi): boolean`, which `keyShapes` then uses).

**Interfaces:**
- Consumes: Task 1; `partSequence`, `stepsPerBar`, `displayName`; `studioOf` (`views-fixtures.ts`).
- Produces, in `roll-copy.ts`:
  - `rollTitle(part: Part): string`: `Chord notes`, `Arp notes`, `Bass notes`
  - `expandLabel(part: Part): string`: `Larger chord notes`, `Larger arp notes`, `Larger bass notes`
  - `barTitle(bar: number, chord: Chord | undefined): string`: `2 · Am` for bar index 1
  - `lengthLabel(length: Duration): string`: `a quarter of a step`, `half a step`, `1 step`, `10 steps`
  - `barTexts(sequence: Sequence, chords: readonly Chord[], meter: Meter): readonly string[]`: `Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; …`; notes with one start and one length together, lowest first; the third number only when it is not 1; a bar with no notes ends `: no notes`
- Produces, in `roll-fit.ts`:
  - `stepWidth(room: number, bars: number, meter: Meter): number`: `room` is the width right of the keyboard
  - `rowHeight(room: number, rows: number, line: number): number`: `room` is the height under the ruler, `line` the height of a line of names; at least the larger of 20 and `line`, at most the larger of 36 and `line`
- Produces: `RollScroller.svelte` with props `{ part: Part; sequence: Sequence; chords: readonly Chord[]; meter: Meter; position: Position | null; label: string }`, `sequence` being the part's own. Its scroller has `role="region"`, `aria-label={label}`, `tabindex="0"` and the class `roll-scroll`; what is in it is `aria-hidden`.
- Test hooks: each note `data-note`, `data-pitch`, `data-step`; each key `data-pitch`; each ruler bar `data-bar` (from 0) and count `data-count`; the playhead `.playhead`.

- [x] **Step 1: Write the failing unit tests.**
  - `roll-copy.test.ts`: every label above; `lengthLabel` for ¼, ½, 1, 2, 4, 6, 8, 10, 12 and 16; `barTexts` for a held triad, for an arpeggio with a note at `2.1.3`, in 6/8 with a note at `1.6.2`, with sharps and flats as glyphs, and with an empty bar.
  - `roll-fit.test.ts`, widths less 48 for the keys: 393 with 4 bars of 4/4 gives 345 / 16; 320 gives 17; 834 shows 2 bars, 1194 shows 3, 1280 and 1440 show 4; 1440 with one bar gives 48; 393 in 6/8 gives 345 / 12. Rows: 600 px over 14 rows gives 36, over 25 gives 24, over 45 gives 20; over 45 with a line of 29 gives 29.
- [x] **Step 2: Write the failing component tests** in `RollScroller.test.ts`, in a box of set size:
  - In 4/4, 3/4 and 6/8, a note's left edge is its step times the step width right of the keyboard, its width is its length times the step width less a 1 px gap, and its middle is level with its key's (each within 1 px). With the arpeggiator's gate at Short and rate 1/16, notes are a quarter of a step wide.
  - Keys in use carry their names, in bold; C carries its name when unused; other keys carry none. Rows of black keys have another background.
  - The ruler reads `1 · C`, and `1.1` to `1.4` in 4/4, to `1.3` in 3/4 and to `1.6` in 6/8. With the roll scrolled half a bar, the bar's title still shows, right of the keyboard. In 6/8 the line at the fourth count is stronger than at the third.
  - Names: with the default arpeggio at 393 px every note shows its whole name, though a sharp's is wider than its note; in a hand-made sequence of one pitch on every step, `C♯3` shows no name (22 px in a room of 21.6) and `C3` shows it; at a root font size of 200% each name is either wholly inside its row and room or not shown at all.
  - `large text`: at 200%, 320 px and 6/8, with 16 bars, no two ruler labels overlap, none is cut, and each key's name is wholly inside its key.
  - The ruler stays at the top after scrolling down, the keyboard at the left after scrolling sideways.
  - The playhead is absent when stopped, and at step 8 stands at the third count of bar 1.
  - `notes that stay keep their elements when the position moves`: the same `[data-note]` elements before and after.
- [x] **Step 3: Run** `npx vitest run src/ui/roll-copy.test.ts src/ui/roll-fit.test.ts src/ui/RollScroller.test.ts`; they fail.
- [x] **Step 4: Implement.**
  - One scroller for both directions. In it a grid of two columns and two rows: a corner, the ruler (`position: sticky; top: 0`), the keyboard (one sticky element, `left: 0`, not one per row), the notes.
  - Lines are three SVG paths (bars, counts, steps), not an element per line, plus one for the middle of 6/8 bars, with `vector-effect: non-scaling-stroke`.
  - Notes are absolutely placed elements keyed by index, as in `PianoRoll.svelte`. Only the playhead reads `position`, and moves by `transform`.
  - A name shows only if it fits without measuring text: its box is as wide as the note's room and as high as the row, `overflow: hidden`, `display: flex; flex-wrap: wrap`, and starts with an empty strut of full height, so that a name with no room wraps under the strut, out of sight.
  - Count labels hide by the same strut. `line-height: 1.2` for names; one hidden name measures `line`.
  - The sizes come from `bind:clientWidth` and `bind:clientHeight` on the scroller, the ruler and the keyboard, the last two subtracted; nothing is placed until all are known.
- [x] **Step 5: Run** `npm run fix && npm run check`; all pass.
- [x] **Step 6: Commit** `Draw a part's notes large`.

### Task 3: Where it opens and how it moves

**Files:**
- Create: `src/ui/roll-place.ts`, `roll-place.test.ts`, `RollScroller-moves.test.ts`.
- Modify: `src/ui/RollScroller.svelte`.

**Interfaces:**
- Consumes: `RowFollow` and `FollowedRow` (`row-follow.ts`), `InView` (`row-view.ts`), `holdRow` (`row-hold.ts`).
- Produces, in `roll-place.ts`, all in pixels and pure:
  - `interface Stretch { readonly from: number; readonly to: number }`
  - `barView(view: Stretch, barWidth: number, bar: number): InView`
  - `shownBarOf(view: Stretch, barWidth: number, playing: number | null): number`: the playing bar unless `'none'`, else the first `'whole'`, else the first in part
  - `scrollFor(view: Stretch, notes: Stretch, content: number, fade: number): number`: the new `from`; unchanged when the notes are inside the clear part, else the shortest move, and notes taller than that end at its bottom. The clear part is the view less `fade` at each edge the content goes on past, or less how far it goes on, if smaller, as `row-view.ts` has it
  - `beyond(view: Stretch, notes: readonly Stretch[]): { readonly above: boolean; readonly below: boolean }`
- `RollScroller.svelte` gains the props `current: number | null` (the bar playing) and `opensAt: number` (the bar to open at, read once).

- [x] **Step 1: Write the failing unit tests** in `roll-place.test.ts`: each function's cases as named above, with the 1 px tolerance on both sides of each boundary.
- [x] **Step 2: Write the failing component tests** in `RollScroller-moves.test.ts`, 16 chords, 393 × 700 unless stated:
  - `opens at the bar it is given`: `opensAt` 4 puts bar 5 first; 15 goes to the end.
  - `opens with the bar's notes in view`: three octaves at 393 × 300; every note of the bar is in view when they fit, else the lowest is at the bottom.
  - `turns the page when a bar out of view starts`: `current` 0 → 1 puts bar 2 first and its notes in view; at 1440 px wide, bars 1 to 4 do not move it, bar 5 does; from 15 to 0 it returns to the start.
  - `stays where the user scrolled`: at `current` 1 scroll to bar 9; `current` 2 to 4 do not move it; scrolled back to the playing bar, the next one turns it.
  - `a finger holds a turn until it lifts`: `touchstart`, next bar, no move; `touchend`, and it turns after `SETTLE_MS`.
  - `another part keeps the sideways place`: rerender with the bass at bar 9: `scrollLeft` is unchanged and the bass notes of the shown bar are in view.
  - `a new size keeps the shown bar`: stopped at bar 12, 393 × 700 → 852 × 300 → back: bar 12 is whole each time. The same while playing bar 12.
  - `a new size keeps the playing bar, after bars that turned no page`: at 1440 × 900 play to bar 9, which turns to bars 9 to 12, and on to bar 12; at 393 × 700 bar 12 is whole, and bar 13 turns the page.
  - `new notes while open`: rerender with a sequence an octave lower: the shown bar's notes are in view.
  - `an edge with notes beyond it fades`: three octaves at 393 × 300: `[data-fade="above"]` at the bottom, both in the middle, `below` at the top; none when all rows fit, and none for notes that are only in bars out of view. At 1280 × 300, where another bar in view has notes beyond the edge, no note of the shown bar that was just brought into view lies under a fade. The fades take no taps and lie under the ruler and beside the keyboard.
- [x] **Step 3: Run** both files; they fail.
- [x] **Step 4: Implement.** `RowFollow` gets `view` from `barView`, `turnTo` that scrolls the bar to the front and its notes into view, `bars` from the sequence, and `cardOpen: () => false`. `barChanged` runs inside `untrack`, as in `StageScroller.svelte`. The shown bar is remembered on `scroll`, when `current` changes (after `barChanged`), and at once after the roll's own scrolls, but not on a scroll the browser made itself while the width changed (`clientWidth` then differs from the bound width, as in `StageScroller.svelte`). All scrolling is at once, never smooth. The fades are `aria-hidden`, `pointer-events: none`, from `--backdrop` to `transparent`, `--row-fade` high.
- [x] **Step 5: Run** `npm run fix && npm run check`; all pass.
- [x] **Step 6: Commit** `Follow the loop in the large notes`.

### Task 4: Open it from a lane

**Files:**
- Create: `src/ui/RollView.svelte`, `RollView.test.ts`, `LaneExpand.svelte`, `App-roll.test.ts`.
- Modify: `src/ui/reveal.svelte.ts`, `reveal.test.ts`, `Lane.svelte`, `Lane.test.ts`, `Stage.svelte`, `App.svelte`.

**Interfaces:**
- Consumes: `RollScroller`, `roll-copy.ts`, `PlayBar`, `partRowLabel`, `LANE_NAMES`, `PARTS_LABEL`, `shownBar`, `positionLabel`.
- Produces, in `reveal.svelte.ts`:
  - `rollKey(part: Part): string`, the `data-focus-key` of a lane's ⤢: `roll-arp`
  - `Reveal.roll: Part | null` (`$state`), `openRoll(part: Part, opener: HTMLElement): void`, `switchRoll(part: Part): void`, `closeRoll(): void`. `closeRoll` does nothing when closed; else, after a `tick`, it focuses, without scrolling, the first that has a box of: the ⤢ of the part last shown, the opener, any ⤢; else the progression heading. `detail` is never touched.
- Produces: `RollView.svelte` with props `{ part: Part; studio: Studio; conductor: Conductor; reveal: Reveal; status: string; quiet: boolean; ontoggle: () => void }`, on the page only while `reveal.roll` is not null.
- `Lane.svelte` gains `onexpand: (opener: HTMLElement) => void` and shows `LaneExpand` only when `on` and `bars > 0`.

- [ ] **Step 1: Write the failing tests.**
  - `reveal.test.ts`: open, switch and close; close focuses the last part's ⤢, or the opener where that lane is hidden, or another visible ⤢ where both are; `detail` and `keptBar` survive.
  - `Lane.test.ts`: ⤢ is there when on, not when off or empty; it is 44 × 44; tapping it calls `onexpand` and not `onopen`; a long notice does not reach under it.
  - `RollView.test.ts`: the dialog's name is `Arp notes`, `Chord notes` or `Bass notes`; focus is on its `h2`; the parts read `Chords`, `Arp`, `Bass · off`, the last disabled, the shown one pressed; the text list has one item per bar and equals `barTexts`; the scroller is a named region outside anything hidden; Play is there with `4 bars`, then `Bar 2 of 4 · Am`; a status that is not `quiet` shows.
  - Each part's button has its colour dot (`--part`), hidden from screen readers.
  - `App-roll.test.ts`, on a phone (393 × 852) and wide (1440 × 900):
    - `each lane opens its own notes`, and the rest of the lane still opens the sheet.
    - `opens at the bar the step grid shows`: stopped with chord 3's card open, bar 3; with a part's sheet opened from that card, bar 3; playing bar 2, bar 2; else bar 1.
    - `Escape closes only the notes`: over an arp sheet and over the wide right pane, the sheet stays and focus is on ⤢; a second Escape closes the sheet.
    - `a held Escape closes one thing`: a repeated keydown after the roll closed leaves the sheet open.
    - `✕ closes only the notes`, the same.
    - `switched to another part, focus returns to that lane`; over a sheet, where only one lane shows, to the lane that opened it.
    - `Space plays straight after opening`, and stops again.
    - `the page behind does not scroll`: a wheel over the header and at the end of the notes leaves `window.scrollY` as it was, and closing does too.
    - `a scrolled row keeps ⤢ in view`: 16 chords, scrolled to the middle, each ⤢ is inside the stage's right edge.
    - `rotated with another lane's sheet open, focus stays off the body`: wide, the bass pane open, the chords' ⤢ opened, then 834 × 1194, then closed: focus is on the bass ⤢.
    - `a wide short window puts the parts and Play on one line`: at 852 × 393 their boxes overlap in height; at 320 × 640, 568 × 320 and 393 × 852 they do not.
    - `nothing in the dialog is cut or overlaps` at those four sizes, with the arpeggiator and bass off, at `Bar 12 of 16 · F♯m7♭5`, and with the failed status: every control is at least 44 px, inside the window and clear of the others, and the dialog is no wider than the window. At 568 × 320 at least 7 rows show.
    - `audio that fails says so in the notes`: a rejected `connectAudio`, Play in the dialog: the status text shows inside it.
- [ ] **Step 2: Run** `npx vitest run src/ui/reveal.test.ts src/ui/Lane.test.ts src/ui/RollView.test.ts src/ui/App-roll.test.ts`; the new ones fail.
- [ ] **Step 3: Implement.**
  - A `<dialog>` opened with `showModal()` when it mounts, over the whole window (`100dvh`, no border, no maximum size), padded by the safe-area insets. Its `cancel` event is prevented and calls `closeRoll`; `close`, which some browsers send without `cancel`, calls it too.
  - `App.svelte`'s `shortcut`: while `reveal.roll` is not null, Escape is left to the dialog; and an Escape with `event.repeat` does nothing, open or not. Space works as before, since the heading is no control.
  - The page is held still by `html:has(dialog[open]) { overflow: hidden }`, and the scroller by `overscroll-behavior: contain`.
  - One line in `@media (max-height: 600px) and (min-width: 720px)`; the position's text may take two lines there. The part buttons use `--small-text` and `--space-s` padding, so that three with two off fit beside ✕ at 393 px.
  - `LaneExpand.svelte` mirrors `LaneSwitch.svelte`: over the lane's button in the same grid cell, `justify-self: end`, `position: sticky; right: 0`, `z-index: 2`, and `scroll-margin-inline-end` for WebKit. The head's width leaves `--touch-target` free at the right of `--view-width`.
  - The `h2` is `visually-hidden` with `tabindex="-1"`.
- [ ] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass. Existing tests that find a lane's button by order now find it by its key.
- [ ] **Step 5: Look** at screenshots at 393 × 852, 852 × 393, 834 × 1194 and 1440 × 900, for each part, with three chords' worth of sharps (F♯ major), beside the mock-up: names readable, lines graded, nothing under the ⤢.
- [ ] **Step 6: Commit** `Open large notes from each lane`.

### Task 5: Every browser, and the speed

**Files:**
- Create: `tests/e2e/larger-piano-roll.test.ts`.
- Modify: `tests/e2e/helpers.ts` (`horizontalOverflow` also measures `dialog[open]`).

**Interfaces:**
- Consumes: `NARROW`, `STORAGE_KEY`, `expectTouchTargets`, `horizontalOverflow`, `watchPage`, `tap` (`tests/e2e/helpers.ts`).

- [ ] **Step 1: Write the tests,** each on a saved four-chord loop with the three parts on, unless stated:
  - `reads each part's notes`: open each ⤢; the title, the first note's name and its key show; switch through the parts; ✕; the page is as it was.
  - `plays and turns its pages`: 16 chords, 3/4 at 200 BPM; open, Play; the bar playing is wholly in view after the third page turn; Stop.
  - `opens over a sheet and leaves it open`, closing with ✕ on touch projects and Escape on desktop.
  - `fits a narrow phone and a phone on its side`: at `NARROW` and at 568 × 320, with 16 sevenths, with all parts on and with only the chords on: `horizontalOverflow` is at most 0 and `expectTouchTargets` passes inside the dialog.
  - `⤢ leaves a scrolled row where it is`: as the lanes' dots are tested in `switches-and-levels.test.ts`: tapped and reached with Tab, with 16 chords scrolled to the middle, and again after closing. With raw taps: Playwright's `click()` itself moves the row in WebKit.
  - `a drag in the notes scrolls them, not the page`: in the Chromium touch projects, through `Input.dispatchTouchEvent`. WebKit's driver cannot drag, so there the test checks the computed `overflow` of `html` and `overscroll-behavior` of the scroller.
- [ ] **Step 2: Run** `npx playwright test larger-piano-roll --trace off`; all pass in the six projects. Check that the page-turn test fails with the `barChanged` call removed, then put it back.
- [ ] **Step 3: Measure the speed** with a throwaway script, not committed: Chromium at 390 × 844 with the CPU slowed 4 times, 16 sevenths, a 1/16 arpeggio over three octaves, chords and bass on, 200 BPM. Record the 95th percentile of the time between frames over 10 s with the roll closed, then open, and the longest task while opening and switching parts. Open is within 10% of closed, and no task is longer than 100 ms (`LOOKAHEAD`). If either fails, find the cause and fix it with a test before going on. Put the numbers in the pull request.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Test the large notes in every browser`. The pull request closes issue 36 and asks for a look on a real iPhone.
