# 16 Chords Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** A progression holds up to 16 chords, on a row that turns the page as the loop plays and stays put when the user looks elsewhere.

**Architecture:** `MAX_CHORDS` in `src/state/progression` becomes 16. The stage's sideways scroller, now inline in `Stage.svelte`, moves to its own component, `StageScroller.svelte`, which owns the edge fades and every scroll of the row. The geometry is plain functions in `row-view.ts`; when to follow the loop is a small class in `row-follow.ts`.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest in Chromium, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-23-sixteen-chords.md`.

**Branch:** its own branch from `main`, one pull request, merged with a merge commit.

## Readings of the spec

- **"The first in view" (5.1) means the first wholly in view, clear of the fade.** A page turn puts the tile just right of the left fade, so a sliver of the chord before it shows faded behind it. Flush with the edge, the playing tile itself would be faded.
- **In view** is measured in the row's clear part: what shows, less the fade at an edge the row goes past. *Whole* is no more than 1 px of the tile outside it, since browsers snap `scrollLeft` to whole pixels while tiles have fractional widths; *part* is more than 1 px of it inside; *none* is the rest. The tests' own checks allow the same 1 px.
- **An open chord card** is `studio.selected !== null`; R1 keeps the two in step.
- **Play** is seen as `conductor.currentBar` going from null to a bar.
- **An edit while playing** can leave the bar that just played without a tile (its chord was the last, and was removed): the last tile then stands in for it.
- **Touching** is a finger down on the row (from `touchstart` until no touch in `event.touches` has its target inside the scroller, so a finger elsewhere on the screen does not count; pointer events end as soon as the browser starts to pan). **Dragging** with a mouse, the scroll bar included, runs from `pointerdown` on the scroller to a `pointerup` anywhere, or a `pointermove` with no button down, since browsers may not report a release on a scroll bar.
- **Letting go** counts once the row has then been still for `SETTLE_MS` (300): no `scroll` event since. So a flick is over before a due turn runs, and a tap's `click`, which the browser aims only after `touchend`, still lands on the tile that was tapped.
- **A turn that falls due** while the row is held is one the rules would have made at that bar line. If more bar lines pass, the first one's previous chord decides, and the turn goes to the chord playing by then.
- **Turning a tablet or resizing the window** is not the user scrolling away: the open card's chord, else the playing chord if it was in view before, is brought back into view.
- **Presets and dice** are unchanged, so `table.test.ts` keeps its limit of 8, as the longest preset rather than as `MAX_CHORDS`.

## File structure

| File | Job |
|---|---|
| `src/ui/row-view.ts` (new, takes over `bring-into-view.ts`, which goes) | Where a tile stands in the scroller, and the two ways to scroll to it |
| `src/ui/row-follow.ts` (new) | Whether a new bar turns the page; no DOM, so it is tested as a table |
| `src/ui/StageScroller.svelte` (new, from `Stage.svelte`) | The scroller, its fades, and the effects that scroll it |
| `src/ui/Stage.svelte` | Keeps the grid and what is in it |

## Global Constraints

- Up to 16 chords, one bar each. `Full: remove a chord to add more.` is unchanged. `SAVE_VERSION` stays 1.
- Tiles, lanes and playhead stay on the one grid. The page never scrolls sideways. The row jumps, with no smooth scrolling.
- The fade is decoration: `aria-hidden`, `pointer-events: none`, drawn from `var(--backdrop)` to `transparent`, no colour of its own (ADR 0026). It never fades the title, the hint line or the lane names.
- Every control stays at least 44 px. No magic numbers (ADR 0023). ESLint's limits hold.

## Review Focus

1. **Tap several chords in a row while the loop plays elsewhere:** the row stays at the end between taps. Task 3.
2. **Remove the playing chord, or load a shorter preset, mid-loop:** the row neither sticks nor throws, and follows again. Task 3.
3. **A finger resting on the row across one or several bar lines, or a tap or flick at one:** nothing moves under it, the tapped tile opens, and following is not lost. Task 3.
4. **Text and focus at a faded edge:** a focused or open tile, and the off lane's words, are readable, not under the fade. Task 2.
5. **Rotate or resize so that the row starts or stops fitting:** the fades come and go with no scroll event, and the playing chord stays in view. Tasks 2 and 3.

---

### Task 1: The limit is 16

**Files:**
- Modify: `src/state/progression/progression.ts` (`MAX_CHORDS = 16`), `src/core/presets/table.test.ts` (rename `MOST_CHORDS` to `LONGEST_PRESET`, still 8, and drop the comment tying it to `MAX_CHORDS`), `tests/e2e/helpers.ts` (`MAX_CHORDS = 16`).
- Test: `src/state/progression/progression.test.ts`, `src/state/saved/parse.test.ts`, `src/ui/App.test.ts`, `App-stage.test.ts`, `App-row.test.ts`, `App-lanes.test.ts`, `App-layout.test.ts`, `App-steady.test.ts`, `Stage.test.ts`, `App-cards.test.ts`, `ChordButtons.test.ts`, `actions.test.ts`, `studio-explore.test.ts`; `tests/e2e/walking-skeleton.test.ts`, `theory-and-keys.test.ts`, `explorer-and-presets.test.ts`, `parts-and-visuals.test.ts`.

**Interfaces:**
- Produces: `MAX_CHORDS: 16` from `$state/progression`.

- [ ] **Step 1: Change the tests.**
  - `progression.test.ts`: `expect(MAX_CHORDS).toBe(16)`; adding to and inserting into 16 chords return the same instance, and 15 take one more.
  - `parse.test.ts`: `drops bad progression items and keeps the first sixteen`: a list of 17 valid refs parses to its first 16, one of 16 to itself, and one of 8 to itself.
  - `App.test.ts`: `sixteen chords fill the progression`, with `expect(MAX_CHORDS).toBe(16)`.
  - `App-stage.test.ts`: import `MAX_CHORDS` instead of its own constant; `Bar 16 of 16 · G♭maj7`; the last tile's key comes from `tileKey(MAX_CHORDS - 1)`.
  - `App-row.test.ts` (`longRow` fills to `MAX_CHORDS` by default), `App-lanes.test.ts` (`a row scrolled sideways takes the lanes with it`) and `App-layout.test.ts` (`scrolling under the stage…`): 16 chords, and the last tile's number with them.
  - `App-steady.test.ts` (`BARS`, and `Bar 16 of 16 · G7`), `Stage.test.ts` (the full progression), `ChordButtons.test.ts` (`EIGHT`), `actions.test.ts` (`EIGHT_TONICS`): built from `MAX_CHORDS`, with names that no longer say eight.
  - `studio-explore.test.ts`, the full progression that takes no insert: 16 chords, and `select(0)` first. Nothing is selected there today, so it would pass at any length.
  - `App-cards.test.ts`: with 16 chords and a card open, every Add in Where next is disabled.
  - Browser tests: the titles say sixteen; `parts-and-visuals.test.ts` fills to the helper's `MAX_CHORDS` as it is; `explorer-and-presets.test.ts` adds its eight chords twice, expects 8 after loading Canon through a constant `CANON_CHORDS = 8`, and opens `G · V, chord 8`.
- [ ] **Step 2: Run** `npx vitest run src/state src/core/presets src/ui`. Those that pin or fill to 16 fail.
- [ ] **Step 3: Implement** the constant.
- [ ] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Raise the limit to 16 chords`.

### Task 2: Fades where the row goes on

**Files:**
- Create: `src/ui/row-view.ts`, `src/ui/StageScroller.svelte`, `src/ui/App-fades.test.ts`.
- Delete: `src/ui/bring-into-view.ts`.
- Modify: `src/ui/Stage.svelte` (uses `StageScroller`; its scroller, `viewWidth` and scrolling effects move out), `src/ui/Theme.svelte` (`--row-fade: 1.5rem`), `src/ui/Lane.svelte` (the note's inline padding is `var(--row-fade)`; the head gets `z-index: 1`), `src/ui/ProgressionRow.svelte` (the title gets `z-index: 1`).

**Interfaces:**
- Consumes: `keyed`, `tileKey` (`reveal.svelte.ts`); `rowChange` (`row-change.ts`).
- Produces, in `row-view.ts`:
  - `type InView = 'whole' | 'part' | 'none'`
  - `inView(scroller: HTMLElement | undefined, index: number | null): InView` (`'none'` with no scroller, index or tile)
  - `bringIntoView(scroller: HTMLElement | undefined, index: number | null): void` (the shortest move that makes the tile whole)
  - `interface RowEdges { readonly before: boolean; readonly after: boolean }` and `edgesOf(scroller: HTMLElement): RowEdges` (whether the row goes on past the left and the right by more than 1 px, since `scrollLeft` is fractional on dense screens and the widths are rounded)
- Produces: `StageScroller.svelte` with props `{ progression: Progression; tileText: string; selected: number | null; current: number | null; children: Snippet }`. It sets `--view-width` on the scroller, for the grid inside to inherit, and keeps the class `scroll`, which tests use.

- [ ] **Step 1: Write the failing tests** in `App-fades.test.ts`, over a saved progression of 16 `C · I`, with a helper that reads the two fades by `[data-fade="before"]` and `[data-fade="after"]`:
  - `a long row fades at the edges it goes past`, at 320 × 640: at the start only `after` shows; scrolled to the middle, both; at the end only `before`.
  - `a row that fits has no fade`: four chords at 1280 × 800 show neither.
  - `the fades follow the window's width`: 8 chords show `after` at 320 × 640, neither at 834 × 1194, and `after` again at 320 × 640, with no scroll in between.
  - `an opened tile stands clear of the fades`: with the row at the start, open chord 9 through its tile's `click()`; the tile's box lies wholly between the right edge of the `before` fade and the left edge of the `after` fade.
  - `a tile reached with Tab stands clear of the fades`: the same, with focus moved from tile to tile by `{Tab}`.
  - `the title, the hint line and the lane names are over the fade`: scrolled to the middle, with `pointer-events: auto` set on the fades by the test (without it the fade is never hit, and the test could not fail), `document.elementFromPoint` just inside the title, the hint and each lane name gives that text's element, not the fade.
  - `a tap at a faded edge reaches the tile`: `elementFromPoint` in the middle of the `after` fade, at tile height, is inside a tile.
  - `the off lane's words keep clear of the fades`: with the arpeggiator off, the row scrolled to the middle and the root font size at 200%, so that the words fill their line, their text (measured with a `Range`) lies between the two fades.
- [ ] **Step 2: Run** `npx vitest run src/ui/App-fades.test.ts`; they fail with no fade found.
- [ ] **Step 3: Implement.**
  - The scroller sets `scroll-padding-inline: var(--row-fade)`, which also keeps a tile reached with Tab clear of the fades. `row-view.ts` reads that value, and takes from each side the smaller of it and how far the row goes on there, so the first and last tiles can stand at the ends.
  - A frame around the scroller has `position: relative; isolation: isolate`, and takes over the scroller's negative margin, so the two are the same size. It holds one fade per edge, `var(--row-fade)` wide and as tall as the scroller's `clientHeight`, so a classic scroll bar under the row is not faded. The sticky title, message and lane heads sit over it with `z-index: 1`; no ancestor between them and the frame may form a stacking context.
  - The edges are read again on `scroll`, when the width of the scroller or of what it holds changes (`bind:clientWidth` on the scroller, and on a wrapper of its own with `min-width: max-content` around `children`), and when `tileText` changes.
  - The effects move over from `Stage.svelte` with their behaviour unchanged.
- [ ] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass. Look at screenshots at 390 × 844 and 1440 × 900, with the arpeggiator on and off and a sheet open: the fade matches what is behind it on both layouts.
- [ ] **Step 5: Commit** `Fade the row where it goes on`.

### Task 3: Turn the page, and stay put

**Files:**
- Create: `src/ui/row-follow.ts`, `src/ui/row-follow.test.ts`, `src/ui/App-page-turn.test.ts` (turning, restart, Play and Stop, scrolled away, cards), `src/ui/App-page-hold.test.ts` (fingers and mouse, edits while playing, rotation), `src/ui/page-turn-fixtures.ts` (what the two share), so that each stays under 250 lines.
- Modify: `src/ui/row-view.ts`, `src/ui/StageScroller.svelte`.
- Test: also `src/ui/App-row.test.ts` (`the playing chord's tile is brought into the row's view` moves to `App-page-turn.test.ts` in its new form), `src/ui/App-stage.test.ts`.

**Interfaces:**
- Consumes: `inView`, `bringIntoView` (Task 2).
- Produces:
  - `turnPage(scroller: HTMLElement | undefined, index: number | null): void` in `row-view.ts`: the tile becomes the first whole one, or the row goes to its end.
  - In `row-follow.ts`:
    - `interface FollowedRow { view(index: number): InView; turnTo(index: number): void; bars(): number; cardOpen(): boolean }`
    - `class RowFollow`: `constructor(row: FollowedRow)`, `barChanged(bar: number | null): void`, `hold(): void`, `release(): void`.

A turn from the bar `from` to `bar` is **wanted** when all of these hold: no chord card is open; `from` is null (Play), or the tile of `from`, at most `bars() - 1`, is not `'none'` in view; and the tile of `bar` is not `'whole'`.

- `barChanged(bar)`, with `from` the bar it was given last: null forgets any due turn and does nothing more. If the turn is wanted, the row turns to `bar`; while held, it instead keeps `from` as the due turn's, unless one is due already.
- `release()`: with a turn due, asks again whether it is wanted, from the due turn's `from` to the latest bar, and turns if so. Either way nothing is due any more.

- [ ] **Step 1: Write the failing unit tests** in `row-follow.test.ts`, a table over a fake `FollowedRow` whose views the test sets: each clause of *wanted* on its own; a `from` past the end; held over one bar line, and over two (views: 5 whole, 6 and 7 none; bars 5, 6, 7; release turns to 7); held over a bar line that wanted no turn, then scrolled so that it would (release does nothing); held, then scrolled away (nothing); held from before Play; stopped while held (nothing); a card opened while held (nothing).
- [ ] **Step 2: Write the failing page tests** in `App-page-turn.test.ts` and `App-page-hold.test.ts`: 16 chords at 320 × 640, the clock moved with `s.at(START_DELAY + n * BAR + INTO_BAR)`, and helpers `whole(n)` and `firstWhole()` read from the tiles' boxes and the fades. Move the clock one bar at a time, waiting for the tile's `aria-current` each time.
  - `the page turns when the loop passes the edge`: the row does not move while the playing tile is whole; at the first bar past the edge, `firstWhole()` is that bar and the next two are whole too.
  - `the last page goes to the row's end`: at bar 16, `scrollLeft + clientWidth` is `scrollWidth`, within 1.
  - `the loop's restart returns to the first chord`: from bar 16 to bar 1, `scrollLeft` is 0.
  - `Play shows the first chord, and Stop leaves the row`: scrolled to the end, Play brings `scrollLeft` to 0; after a page turn, Stop does not change `scrollLeft`.
  - `a row scrolled away stays, and follows again once the playing chord is in view`: at bar 2 scroll to the end; through bar 5 `scrollLeft` does not change; scroll back so that bar 5 is whole; the row turns at the next edge.
  - `the loop coming round picks the row up again`: scrolled to the end at bar 2 and left there, the row stays until the loop reaches the tiles in view, plays them, and goes to 0 at the restart.
  - `an open chord card holds the row`: open chord 2's card, play through bar 9: `scrollLeft` does not change; chord 14's card, open before Play, keeps `scrollLeft` where it is, above 0. A part's sheet does not hold the row.
  - `closing a chord card does not move the row`: with the playing chord out of view it stays, at the next bar line too; with the playing chord in view it does not move mid-bar, even when that tile is partly out, and turns at the next edge.
  - `the position still tells where the loop is`: scrolled away, the page shows `Bar 5 of 16 · C`.
  - `chords added while the loop plays elsewhere stay in view`: 13 chords, playing bar 2; add one, move to bar 3, add another, move to bar 4: the last tile is whole each time. The same with the playing tile partly in view: adding does not turn the page.
  - `removing the playing last chord does not stop the following`: playing bar 16, remove chord 16 from its card, which closes; the row is at 0 once bar 1 plays.
  - `a shorter preset loaded while playing goes to the first chord and follows`: `scrollLeft` is 0, and nothing throws over the next loop.
  - `a finger on the row holds a turn until it lifts`: dispatch `touchstart` on the scroller, cross the edge: no move; `touchend` with no touches left: no move at once, and the page turns after `SETTLE_MS`. A `scroll` in between starts the wait again, and a new `touchstart` ends it. With the row scrolled away meanwhile, it does not move. `touchcancel` lifts too, and so does a `touchend` while a second `Touch`, whose target is outside the scroller, is still down.
  - `a mouse drag holds a turn until it ends`: the same with `pointerdown` (`pointerType: 'mouse'`) and `pointerup` on `window`, and again ending with a `pointermove` with `buttons: 0`.
  - `turning a tablet keeps the playing chord in view`: 834 × 1194, 16 `C · I`, playing bar 12, then 1194 × 834: chord 12 is whole.
  - `turning a tablet does not bring back a chord scrolled away from`: a saved row of F♯ major sevenths, which is wider than 834 px, playing bar 1; scroll to the end, then turn: chord 1 stays out of view. With chord 14's card open instead, chord 14 is whole.
  - `a row that fits never moves`: four chords at 1280 × 800 through a whole loop.
  - In `App-stage.test.ts`: `a scale that widens the names keeps the playing chord in view`, and `… leaves a row scrolled away from the playing chord where its first tile was in view`: while playing bar 1, scrolled to the end, change the scale: chord 1 stays out of view.
- [ ] **Step 3: Run** `npx vitest run src/ui/row-follow.test.ts src/ui/App-page-turn.test.ts src/ui/App-page-hold.test.ts src/ui/App-stage.test.ts`; the new ones fail.
- [ ] **Step 4: Implement** `RowFollow`, then in `StageScroller.svelte`:
  - An effect reads `current` and calls `barChanged` inside `untrack`. Tracked, what `barChanged` reads would run it again when a card closes or a chord is added, and turn the page mid-bar.
  - The component remembers whether the playing tile was in view, not `'none'`, read again after each bar change and on each `scroll`. When the scroller's width changes, or the progression or `tileText` does, that memory is from before the change: bring in `selected`, or, with none, `current` only if it was in view, then read the memory again, since such a change can show the tile with no `scroll`. `appended` and `replaced` stay as they are.
  - Touch and mouse listeners call `hold`, and `release` after `SETTLE_MS` with no `scroll`. The window's listeners and the timer go with the component.
- [ ] **Step 5: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 6: Commit** `Turn the page as the loop plays`.

### Task 4: The flow in every browser, and its speed

**Files:**
- Create: `tests/e2e/sixteen-chords.test.ts`.

**Interfaces:**
- Consumes: `MAX_CHORDS`, `NARROW`, `STORAGE_KEY`, `progressionChips`, `expectTouchTargets`, `horizontalOverflow`, `watchPage`, `tap`, `closeDetail` (`tests/e2e/helpers.ts`).

- [ ] **Step 1: Write the tests.**
  - `fills to sixteen, makes room and fills again, and keeps them`: tap `C · I` 16 times; `Full: remove a chord to add more.` shows and `Add a chord` is gone; remove chord 1; add `G · V`; reload; 16 tiles, the last `G · V, chord 16`.
  - `turns the page while playing`: saved F♯ major sevenths, 16 chords, 3/4 at 200 BPM (0.9 s a bar), so the row is longer than the stage in every project; Play; wait for the first tile wholly past the edge at the start to get `aria-current`; it and the tile after it are in the viewport with ratio 1, and the row's `scrollLeft` is above 0. Then scroll to the row's end: the `after` fade is gone (dense screens round differently).
  - `a tap at a bar line opens the tapped chord`, in the four touch projects: the same loop; tap the first tile while the last whole tile's bar gives way to the next, by holding a touch over the bar line where the driver allows it (Chromium, `Input.dispatchTouchEvent`) and by a plain `tap()` just before it in WebKit; the card that opens is the first tile's, and the row does not move.
  - `fits a narrow phone with sixteen sevenths`: at `NARROW`, `horizontalOverflow` is at most 0 and `expectTouchTargets` passes, with nothing open, with a chord card open, and with Explain and a part's Notes to copy open, whose 16th line can be scrolled into view.
- [ ] **Step 2: Run** `npx playwright test sixteen-chords --trace off`; all pass in the six projects. (The behaviour exists by now; check that the page-turn test fails with the `barChanged` call removed, then put it back.)
- [ ] **Step 3: Measure the speed** with a throwaway script, not committed: Chromium at 390 × 844 with the CPU slowed 4 times, sevenths, spread voicing, a 1/16 arpeggio over 3 octaves, at 200 BPM, playing one whole 16-bar loop (19.2 s), so that pages turn and the loop restarts, with 8 chords and then 16; then, still playing, remove a chord, add one and change the key. Record the 95th percentile of the time between frames and the longest task. With 16 chords the first is within 10% of that with 8, and no task is longer than 100 ms, the player's lookahead (`LOOKAHEAD`). If either fails, find what grows with the number of bars and fix it with a test before going on. Put the numbers in the pull request.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Test 16 chords in every browser`.
