# Sound and Notes Panels Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [x]`) syntax. Each task's commit ticks its own boxes.

**Goal:** A part's sound and its notes each have a panel of their own, opened from the part's lane and lying right under it.

**Architecture:** A part detail gets a side, `sound` or `notes`. Compact shows it in a new `Panel`, whose Svelte transition moves the panel and the page's scroll together, between two scroll positions recorded once when it opens, so that closing half way ends where the page was. The other details keep `Sheet` and the pinned stage. The envelope's drawing is a pure function used by the lane's button, the shape tiles and the curve.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest in Chromium, Playwright. No new packages.

**Spec:** `docs/adr/0036-separate-sound-from-notes.md`, over `docs/specs/2026-12-21-ui-redesign.md`.

**Branch:** the one of `docs/plans/2026-12-27-sound-shaping.md`, whose pull request (59) this joins: it changes controls that are not released yet.

## Readings of the ADR

- **Tapping what is open closes it.** With the notes open, the lane's sound button swaps the panel's content in place, and the lane swaps it back; the page does not move.
- **The page goes back to the scroll it had** when the panel opened.
- **The sound list lies over what is under it** and closes when a sound that is ready is chosen, on a tap elsewhere and on Escape, which then closes only the list. It stays open while a sound downloads or has failed.
- **One hint line** in the sound panel: the shape's, or that of the control last touched.
- **Off:** the panel opens as usual, with `Turn on` beside ✕ in the sound panel. The notes panel keeps its switch.
- **From the chord card,** whose sheet pins the stage, the pinned Chords lane still opens its panels: the sheet and the pinned stage go first, then the move starts from the page as it is.
- **Wide** has no `Turn on`: every lane's dot is in view.

## Global Constraints

- Copy, exactly: headings `Chord sound`, `Arp sound`, `Bass sound`, `Chord notes`, `Arp notes`, `Bass notes`; `Turn on`; `Close panel` (✕ in the panel) and `Back to the page` (✕ in the play bar); the sound button `Arp sound: Pluck, Long tail`; hint `Tap a lane for its notes, its curve for its sound.`; `Shape: how each note starts and fades. Drag the curve to make your own.`; `note ends`.
- Every target at least 44 by 44 px, none overlapping another except the curve's three handles, where the nearest to the finger is taken. Colours are tokens. No magic numbers. ESLint's limits hold.
- Every slider keeps a description of its own for screen readers, also while the hint line says another's.
- Opening a panel changes no position in the page but by one common scroll.
- The sound panel shows whole at 320×568, 375×667, 390×664, 390×844, 430×932 and 844×390, with a named shape and with Custom.

## Review Focus

1. **A second tap during the move:** it must not land on what slid under the finger, and closing half way must end where the page was. Task 3.
2. **A rotation, or a resize, with a panel open:** the lane stays at the top; compact to wide and back keeps the detail and the focus. Task 3.
3. **A page already scrolled, and Bass, the last lane:** it reaches the top, and closing returns to the exact scroll. Task 3.
4. **A long row of 16 chords, scrolled sideways, while playing:** the two buttons stay in place, over the fades. Task 1.
5. **Dragging a handle while a loop plays:** the envelope follows, no page scroll or text selection starts, nothing is arranged again. Task 4.

---

### Task 1: The lane's two buttons

**Files:** create `src/ui/envelope-path.ts` (+ test), `EnvelopeGlyph.svelte`, `LaneTool.svelte`, `LaneSound.svelte`; modify `LaneExpand.svelte`, `Lane.svelte`, `Stage.svelte`, `Theme.svelte`, `reveal.svelte.ts`, `part-copy.ts`, `stage-copy.ts`; tests `Lane.test.ts` and those that read the changed copy.

**Interfaces:**
```ts
// envelope-path.ts
export interface EnvelopePoints { startX; attackX; decayX; endX; releaseX; topY; sustainY; baseY } // all number
export interface PathBox { readonly width: number; readonly height: number; readonly padX: number; readonly padY: number }
/** How much of the width each part of the envelope takes: a small drawing exaggerates more. */
export interface Proportions { … } export const CURVE: Proportions; export const GLYPH: Proportions;
export function envelopePoints(envelope: Envelope, box: PathBox, proportions: Proportions): EnvelopePoints;
export function envelopePath(points: EnvelopePoints): string;
// reveal.svelte.ts
export const soundKey: (part: Part) => string; // `sound-${part}`
// part-copy.ts
export const soundButtonLabel: (part: Part, sound: string, shape: string) => string;
```
- [x] Tests first: `envelopePoints` keeps every x in order and inside the box at both ends of every range; sustain 1 is the top, 0 the base. A longer value moves its point right.
- [x] `EnvelopeGlyph({ envelope, quiet })`: a 28 by 14 svg, `aria-hidden`, in `--part`, muted when `quiet`.
- [x] `LaneTool`: a 48 by 44 target holding a 40 by 28 box, sticky at the right, in place 0 (⤢, at the edge) or 1 (sound). Test: on all lanes, on and off, with and without chords, both stand at the same x; hit testing finds each over its whole target; a long notice reaches under neither; focusing one does not scroll the row.
- [x] The sound button opens the part's sheet until Task 2 gives it a side of its own.
- [x] `npm run fix`, `npm run check`, commit.

### Task 2: Two details for each part

**Files:** create `PartSound.svelte`, `PartNotes.svelte` (from `PartSheet.svelte`, which goes); modify `reveal.svelte.ts`, `actions.ts`, `DetailView.svelte`, `Stage.svelte`, `Lane.svelte`, `part-copy.ts`, `card-copy.ts`; tests.

**Interfaces:** `Detail` part: `{ kind: 'part'; part: Part; side: PartSide }`, `type PartSide = 'notes' | 'sound'`; `Actions.openLane(part, side, opener)`; `partTitle(part, side): string`. `switchPart`, `PARTS_LABEL`, `partRowLabel` go.
- [x] Tests first: each side shows its own controls and none of the other's; the row of parts is gone; the notice is on the lane only; `sameDetail` tells the sides apart; closing focuses the button that opened the side; closing the large notes never gives focus to something inert.
- [x] Commit.

### Task 3: The panel and its move

**Files:** create `Panel.svelte`, `panel-move.ts` (+ tests), `App-panel.test.ts`; modify `App.svelte`, `Shell.svelte`, `Stage.svelte`, `ProgressionRow.svelte`, `StartHere.svelte`, `DetailView.svelte`, `PlayBar.svelte`, `reveal.svelte.ts`.

**Interfaces:**
```ts
// panel-move.ts
/** Where the page was and where the lane is at the top; recorded once per opening, kept if reopened half way. */
export class PanelMove { … }
/** `out` starts from where the header was pulled to. Reduced motion: the page jumps first, the panel fades. */
export type PanelTransition = (options: { direction: 'in' | 'out' }) => TransitionConfig;
```
- `covered` stays for the other sheets; `paneled` is new: compact with a part open. Then nothing in the stage is hidden or pinned; all but the lane, the panel and the play bar is `inert`, except the stage's `role="status"`, which must still speak.
- `.room`, the scroll lock on `html` (with `scrollbar-gutter`) and the ignored taps last until the closing move has ended; `inert` goes at once, so that focus can return.
- Turning wide: no closing move, no scroll, and the pane's heading takes the focus, not the leaving panel's.
- The panel's top follows the lane's height (ResizeObserver); a resize, also during the move, brings the lane back to the top.
- The panel's header can be pulled down to close, past 48 px. `Turn on` gives its focus to the heading.
- A strip covers the safe area above the lane. `touch-action: pan-x` on the lane and the play bar.
- ✕ in the play bar never makes the bar taller, at 320 px with the paused and the failed status too.
- 844×390: the panel's header is a column at the right, its heading for screen readers only.
- [x] Tests first, at 390×844, 320×568 and 844×390, for all parts, from scroll 0 and from a scrolled page: the lane at the top, the panel within 6 px under it and down to the play bar; every other element moved by the scroll alone; closing restores the scroll and the focus; closing during the opening move and opening during the closing one; inert behind; reduced motion; resize; rotation to wide and back; pulling; the play bar's ✕; opening from the chord card.
- [x] Tests that change because the decision does: `App-short` (lanes as openers, the pinned arp, the lines behind a lane's sheet: now the chord card's), `App-lanes` (switching parts, the 320×568 lane). `App-page-hold` and `App-focus` stay as they are.
- [x] Commit.

### Task 4: Tiles, the curve and Custom's values

**Files:** create `ShapeTiles.svelte`, `EnvelopeCurve.svelte`, `curve-drag.ts` (+ tests), `EnvelopeValues.svelte`; modify `ShapeField.svelte`, `SoundPicker.svelte`, `PartSound.svelte`, `SliderField.svelte`, `LevelSlider.svelte`, `shape-copy.ts`, `shape-scale.ts`; delete `EnvelopeSlider.svelte`.

**Interfaces:**
```ts
// curve-drag.ts
export type Handle = 'attack' | 'decay' | 'release';
export function nearestHandle(points: EnvelopePoints, at: { x: number; y: number }): Handle;
/** The envelope once `handle` has been dragged by this much from where the drag began. */
export function dragged(from: Envelope, handle: Handle, by: { x: number; y: number }, box: PathBox): Envelope;
```
The decay handle also sets sustain, up and down. A press that moves less than 3 px changes nothing.
Sound and Level stand side by side; on 844×390 the curve has a column of its own. Under 600 px high the word `Shape` is for screen readers only and the tiles are lower. The curve has a fixed height in the wide pane. Its handles are hidden from screen readers and are not buttons; a drag ends on `pointercancel` and ignores a second pointer. The sound list is never taller than the panel; Escape on it is caught before the page's own.

- [x] Tests first: a drag there and back gives the first envelope; every result stays in range; a drag of a named shape calls `onchange` with an envelope; the value chosen follows the handle; the values' slider works by keyboard; nothing above the values moves when Custom is chosen; the panel does not scroll at the sizes of the constraints, for all parts.
- [x] Commit.

### Task 5: In every browser, and the docs

- [x] `tests/e2e/`: helpers for the two panels; the flows of `sound-shapes`, `short-windows`, `stage`; one new test with a real drag of the curve while playing.
- [x] `README.md` and `AGENTS.md` where they name what changed.
- [x] Full `npm run check` and `npm run test:e2e`; branch review by a fresh reviewer; findings fixed; push.
