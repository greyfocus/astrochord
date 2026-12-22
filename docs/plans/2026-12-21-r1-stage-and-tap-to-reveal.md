# R1: Stage and Tap to Reveal Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). With Claude Code, use superpowers:subagent-driven-development (or superpowers:executing-plans) to carry out this plan task by task. Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks that task's boxes.

**Goal:** Rebuild the page around the stage: the progression and its part lanes always on screen, the chord buttons and Play beside them, and every detail (a chord, the progression, a part, the key, the presets, the menu) one tap away in a bottom sheet on compact screens or a right pane on wide ones. Every current feature stays, each in the place section 9 of the spec gives it.

**Architecture:** Almost all of the work is in `ui`. Two small classes hold what is not saved: `Layout` says whether the page is wide (a Svelte `MediaQuery`), and `Reveal` says which detail is open, what opened it and the visit-only choices (the chord card's tab, the hints already dismissed, the More rows, the preset style, the preset just loaded). `App.svelte` keeps the wiring and places five regions: `TopBar`, `ChordButtons`, `Stage`, `DetailView` (inside a `Sheet` on compact, the right pane on wide) and `PlayBar`. The cards reuse today's leaf components (`WhereNext`, `ChordBuild`, `StepGrid`, `PianoRoll`, `NoteList`, `Keyboard`, `RhythmFields`, `SeedField`, `ToggleGroup`, `Switch`); the section wrappers they sat in (`ProgressionStrip`, `Explorer`, `Explanation`, `Settings`, `ChordPartControls`, `ArpControls`, `WhatPlays`, `Transport`, `FunctionLegend`, `ProgressionTools`, `Presets`, `SoundField`) are replaced and deleted in the task that replaces each. `core/readout` gains `partSequence`, so a lane and a part's Notes to copy show exactly that part's events. `state` gains the saved keyboard row and Start again's undo. Choosing a sound that must download goes through a new `SoundChooser` that uses the engine's existing progress and cancel (ADR 0022).

**Tech Stack:** As in package 5 (Node 24, TypeScript 6.0, Svelte 5, Vite 8, Vitest 5, Playwright 1.66, Tonal, Tone.js 15). **No new dependencies:** the viewport query is Svelte's own `MediaQuery` (`svelte/reactivity`), the sheet's drag is pointer events.

**Spec:** `docs/specs/2026-12-21-ui-redesign.md`, R1 (section 10): sections 1 to 7, 9, 11, 12, 13 and 14. Sections 8.1 to 8.5 are later packages; R1 only leaves them room. Decisions: ADRs 0004, 0006, 0007, 0011, 0012, 0013, 0018, 0021, 0022, 0023, 0024 and the proposed **ADR 0025** (sounds describe their character, amending ADR 0022), added with this plan.

**Branch:** `r1-stage`, created from `main` once this plan's PR has merged (or the branch the agent environment requires, as for earlier packages).

## Preconditions

- The owner has approved this plan, accepted ADR 0025 (an accepting commit in this PR sets its status and adds `character` to the `SoundInfo` fields listed in `AGENTS.md`) and answered the questions in its PR (listed under "Questions for the owner"). The plan is written for the recommended answers; a different answer changes only the tasks named next to the question.

## Readings of the spec

- **Wide or compact** (3): wide is `(min-width: 1024px) and (orientation: landscape)`; CSS `landscape` is "wider than tall", so a square window is compact. `Layout.wide` is the only switch: components get `wide` as a prop where they differ, and `App.svelte` sets `data-layout="wide|compact"` for the grid. Rotating changes only that flag, so `Reveal` keeps what is open.
- **The selected chord is the open chord card.** Opening a tile's card selects that chord in the session (`studio.select`), as tapping a chip does now, so Where next, Hear the pair, Add, Move and Remove keep working on "the explored chord" unchanged. The chord detail carries no index; `studio.selected` is it. Closing the chord card (✕, Escape, tapping its tile again) calls `select(null)` through `Actions.closeDetail()`, so the tile's `aria-expanded` and the bar the step grid shows follow. When the selection becomes null otherwise (Remove, Clear, a preset, a roll, Undo, Start again), the chord card closes. After Remove, focus moves to the tile now at that index, else the last tile, else the `+` tile. After Add in Where next, the card follows the inserted chord, as the explorer does now.
- **Focus fallback:** `Reveal.close()` focuses the opener when it is still in the document, else the progression heading (`id="progression-title"`), so focus never falls to `body`.
- **Escape** is a `window` key listener in `App.svelte`, so it works wherever focus is, the non-modal pinned stage included; it ignores an event already `defaultPrevented` (an open `select`).
- **Wide with nothing open** shows the progression card in the right pane; its ✕ is hidden there, since there is nothing to return to. Compact with nothing open shows no sheet.
- **The pinned stage** (3.1): while a compact sheet is open, the stage shows only the progression row and the lane the detail concerns: a part sheet its part's lane, the chord and progression cards the Chords lane, the key, presets and menu no lane. The keyboard row and the hints hide; the `Loaded "…". Undo` line stays, since the presets card stays open after loading. The chord buttons stay rendered below the stage, behind the sheet. The `+` tile closes an open sheet first, then scrolls the chord buttons into view.
- **The sheet** (6.1): three heights, `half` (60% of the dynamic viewport), `full` and closed. A grab handle is a button (`Expand sheet` / `Shrink sheet`) for keyboard and screen-reader users, and is also dragged: released more than `SHEET_SNAP` (48 px) above where it started goes up a height, more than that below goes down one (from half, that closes). The sheet is not modal: no backdrop, no focus trap, the pinned stage stays tappable. Its motion is off under `prefers-reduced-motion`.
- **Tiles and lanes share one time axis:** the stage is one CSS grid with a column per bar; tiles sit one per column, each lane spans the bar columns, the `+` tile takes an extra column after them. With 8 bars on a 320 px phone each column stays at least the touch target (the row scrolls sideways inside the stage if needed, never the page).
- **The lanes** reuse `PianoRoll` on `partSequence(sequence, part)`, each with its own pitch span. A lane is a button-like region: the whole lane is a `button` (`Chords ▸`, `Arp ▸` as its visible label) with `aria-expanded` when its sheet is open; the roll inside is decorative (`aria-hidden`), since the part sheet's step grid and Notes to copy carry the same notes as text.
- **Position and status on wide** (9, 7.2): the position line (`Bar 2 of 4 · Am`) sits in the stage under the progression row, and the audio status in the top bar next to Play.
- **Today's per-part notice** moves: `studio.soundNotices` becomes `studio.soundNoticeOf: Record<Part, string | null>`, using the spec's copy `${name} is playing instead.`, shown in the part's lane and at the top of its sheet.
- **Steps in one bar** keeps today's rule for the bar shown: the playing bar while playing, else the selected chord's bar, else bar 1.
- **The arp's Order** (6.5): the five Basic modes (Up, Down, Up and down, Down and up, Up and down ends twice, as `ARP_MODE_LABELS` names them) as a toggle group; a `More ▾` select beside it holds the other groups as now (Shapes, Classic figures, Generated). Choosing from either sets the mode; the select shows `More ▾` while a Basic mode is chosen and the chosen mode's name otherwise (`SelectField` gains an optional `placeholder` option shown when `selected` is -1). See question 4.
- **The parts' dice** (6.5, item 6, "Roll a new feel"): each keeps today's label, which says what it rolls: `Roll voicing and pattern` for the chord part, `Roll again` for the arpeggiator, shown as now only in the seeded modes (Random, Invent), since the arp's dice draws a new seed and other modes have none. The Seed editor moves into More, shown there only in the seeded modes, as now. See question 7.
- **The chords sheet's item 1** in R1 is its purpose line only; the switch comes in R2.
- **More's summary** (6.6): `More ▸` alone when Hits, Rotate and Seed are at their defaults, else `More ▸ · ` and the changed ones joined by ` · `: `${fitted} of ${steps} rhythm` when the fitted hits are fewer than the steps, `rotated ${n}` when the rhythm is rotated and not `All`, `seed ${n}` when the seed is not `ARP_SEED` and the mode is seeded.
- **The chord buttons when full** (5): the spec says they "still play the chord … as now", but today they are disabled. This plan follows the spec's words: a tap plays the chord as How it's built voices it, adds nothing, and the hint line becomes `Full: remove a chord to add more.` See question 3.
- **Undo** (3.1, 3.2): always shown, disabled when there is nothing to undo; compact in the line under the chord buttons, wide in the top bar. It is today's one level, plus Start again. See question 5.
- **Start again** (6.7) clears the progression and resets both parts to `DEFAULT_PARTS`, keeping key, scale, tempo, meter and chord kind. Its undo point also holds the parts, so Undo brings both back; the other undo points (preset, roll, Clear) keep not touching the parts. A part change after Start again drops its undo point, so Undo never throws away a part change made since.
- **`Loaded "Axis". Undo`** (6.8) shows on the stage, under the progression row, while the undo point that loading made is still the session's undo point: `Reveal.loaded` holds `{ preset, point }`, with `point` the `UndoPoint` loading created (`Studio.undoPoint`), and the line shows only while `studio.undoPoint === reveal.loaded.point`. So Clear, a roll or another preset after it (each a new point), any change that drops the point, and Undo itself all end it. Its Undo is the same action as the Undo button.
- **The position** (3.1): playing, `Bar 2 of 4 · Am` (the chord's display symbol); stopped with chords, `4 bars` (`1 bar`); empty, nothing.
- **Sounds and loading** (7.2): the Sound control is a button showing the part's sound that expands a list in place (a disclosure, not a popup). A row's size shows when `downloadBytes > 0` and the sound is not loaded, as `4.2 MB` (decimal megabytes, one decimal place). A sound needing no download, or already loaded, is applied at once, as now. Otherwise `SoundChooser` loads it with progress and an `AbortSignal`; the part keeps its sound until the load ends, and then the choice goes through `Actions.changeChordPart` or `changeArp`, so the player hears of it (`conductor.partsChanged()`) as for any part change; Cancel aborts; choosing a third sound cancels the second; a failed load says so with Try again. Today every sound is synthesised, so these states are reached in tests with a slow test engine (`GatedEngine` in `src/ui/conductor-fixtures.ts`: `load` resolves or rejects when the test says and reports progress). Before audio has started there is no engine to ask: a sound with `downloadBytes === 0` counts as loaded, any other as not loaded, and choosing it first starts audio (the tap is the gesture). See question 2.
- **A sound's character** (7.2, "the catalogue's"): `SoundInfo` has no such field, so ADR 0025 adds `character: string`. See question 1.
- **Sounds and credits** (6.7): each catalogue sound with its name, character and credit (`By ${author}, ${source}, ${licence}.`), or `Made in your browser. Nothing to credit.` for a sound with no credit.
- **About Astrochord** (6.7): `Astrochord is a toy for finding chord progressions and ways to play them, made for hobby producers with little music theory. Everything runs in your browser.` and a link `Source code on GitHub` to `https://github.com/greyfocus/Astrochord` (ADR 0010).
- **The wide top bar** (3.2): Key and Scale as selects (the twelve keys spelled for the scale, as now), with the scale's hint as a small line under the bar, tempo as a narrow slider with `−`, the value and `+` (each a step of `TEMPO_STEP`, 1 BPM, for fine changes; the slider for large ones), meter as a toggle group. The compact key and tempo sheet (6.4) has the twelve key buttons, six scale buttons, the slider with `−` and `+`, and the meter buttons, each with today's hints. See question 6.
- **Space** (7.3) toggles Play when the key event's target is not `input`, `textarea`, `select`, `button`, `a`, `summary`, `[contenteditable]` or an element with role `switch`, `slider`, `tab`, `radio` or `checkbox`, and no modifier key is held; it prevents the page scroll when it does.
- **Today's other hints** (ADR 0012; spec 9 removes nothing): the Triads/Sevenths hint, the Roman numeral hint and the progression dice hint open from an ⓘ button (`About these chords`, `aria-expanded`) beside the `Chords in C major` heading; the borrowed hint (`Borrowed: taken from the parallel …`) shows under the Borrowed row when it is expanded; the presets hint heads the presets card; the key hint, scale hint, tempo hint and meter hint stay in the key and tempo sheet. See question 8.
- **Preset rows** keep today's scale tag: the chords line is `presetChords(preset, tonic)` (the preset's chord symbols in its own scale on the current home note, joined by ` · `), followed by ` · ${scale}` when the preset's scale is not the current one, as `presetLabel` does now.
- **The hints shown once per visit** (`Tap a chord to explore it.`, `Tap a lane to change how it plays.`) live in `Reveal`, so a reload shows them again; nothing new is saved for them.
- **Saved state** (11) adds `keyboardOpen: boolean` to `SavedState`, default `false`. The record stays `version: 1`: an older save without the field opens with the keyboard row closed and everything else kept.
- **Size limits.** `App.svelte` stays the wiring only: about 120 lint-counted lines after Task 2. `conductor.svelte.ts` is near its limit, so sound choosing is a new class rather than conductor methods.
- **Not in this package:** the chord part's on/off switch and levels (R2), Shape (R4), Length and new rates (R5), My loops and Export (R6), dragging to reorder, a wizard, more than 8 chords (the owner chose to raise the limit to 16 after R1, with its own short spec for a stage that scrolls sideways).

## Questions for the owner

Asked in this plan's PR.

1. **ADR 0025 adds `character` to `SoundInfo`** so the sound list can say what each sound is like from the catalogue, as the spec asks (Task 5). The alternative keeps the words in `ui` copy keyed by sound id, with no ADR.
2. **Build sound loading now** (size, `Loading · 40%`, Cancel, Try again), tested with a slow test engine, though every current sound loads at once (Task 5). The alternative leaves the list showing names and characters only, and adds loading with the first sample sound.
3. **Full progression: the chord buttons play the chord and say `Full: …`,** following the spec's words, instead of today's disabled buttons (Task 6).
4. **The arp's Order:** the five Basic modes as buttons, the rest in a `More ▾` select (Task 4).
5. **Undo is always shown,** disabled when there is nothing to undo, and Start again's undo also brings back the parts (Tasks 1, 6).
6. **The wide top bar uses selects for key and scale** and a narrow tempo slider with `−` / `+`, so it fits on one line from 1024 px, with the scale hint under it; the compact sheet has the buttons and slider of 6.4 (Task 2).
7. **The parts' dice keep today's labels** (`Roll voicing and pattern`, `Roll again`) and the arp's stays in the seeded modes only, rather than one "Roll a new feel" in every sheet; a dice for the other arp modes would be a new music feature (Task 4).
8. **Today's chord hints sit behind an ⓘ** beside `Chords in C major` (Triads/Sevenths, Roman numerals, the dice), so the chord buttons stay uncluttered (Task 6).

## Global Constraints

- Everything in the earlier packages' Global Constraints still holds: strict TypeScript, no `any`, runes only, the layers and their allowed imports, flat modules with an `index.ts` entry and `$layer/<module>` imports, pure `core`, coverage per file (`ui` 80% lines, 70% branches), browser tests in all six projects, lint limits (functions 40 lines, complexity 10, 4 parameters, nesting 3, files 250 lines), the commit rules of ADR 0009, 0010 and 0016, Tonal only in `src/core/theory`, Tone.js only by deep path in `src/playback/*-sounds`, one `AudioContext` created in `src/main.ts`.
- **No new packages.** If a step seems to need one, stop and ask the owner (ADR 0013).
- **No magic numbers (ADR 0023)** in TypeScript: `SHEET_SNAP` (48, px) in `Sheet.svelte`; `BYTES_PER_MEGABYTE` (1 000 000) and `SIZE_DECIMALS` (1) in `sound-copy.ts`; `PERCENT` (100) in `sound-copy.ts`; `START_TILES` (3) in `ProgressionRow.svelte`; `WIDE_QUERY` is a string. CSS values repeated across components become custom properties in `Theme.svelte`: `--sheet-half: 60dvh`, `--left-pane: 18rem`, `--right-pane: 22rem`, `--page-max: 100rem`, `--selected` (the one accent for what is selected, `var(--accent)`).
- **Copy lives in `ui`** in copy modules (`stage-copy.ts`, `card-copy.ts`, `sound-copy.ts`, `menu-copy.ts`, and today's), verbatim from the spec: `Tap a chord to explore it.`; `Tap a lane to change how it plays.`; `Off · tap to add an arpeggio`; `Start here`; `Try a preset`; `Roll dice`; `Add chords to hear them here.`; `Add a chord to play.`; `Tap to hear it and add it to the end.`; `Full: remove a chord to add more.`; `Add chords to see why they work together.`; `Loaded "${name}". Undo`; `Borrowed ▸` / `Borrowed from ${parallel key name}`; `Chords in ${key name}`; `Keyboard ▸`; `Notes to copy ▸`; `More ▸`; `Middle C is C3, as in Ableton Live.`; `Loading · ${n}%`; `Couldn't load. Check your connection and try again.`; `Try again`; `Cancel`; `${name} is playing instead.`; the key button `${key} ${scale} · ${tempo} · ${meter} ▾` (`C major · 96 · 4/4 ▾`); the chord card header `${symbol} · ${numeral} · ${Function}. ${function hint}` and `Bar ${n} of ${count}`; tabs `Where next`, `How it's built`, `Why it's here`; footer `◂ Move`, `Move ▸`, `Remove`; menu `Start again`, `Sounds and credits`, `About Astrochord`.
- **Shown equals played (ADR 0006.7).** Lanes, step grids, the keyboard and Notes to copy all read `studio.sequence` (a lane and a part's notes through `partSequence`); a sound still loading is not shown as the part's sound.
- **Accessibility:** touch targets at least `--touch-target` (44 px); every opener carries `aria-expanded` and shows it is selected; opening a detail moves focus to its heading (`tabindex="-1"`); Escape closes it and returns focus to the opener; no control is reachable only by hover.
- Middle C is C3, MIDI 60 (ADR 0011). Standard terms with a one-line hint (ADR 0012).

## Review Focus

1. **Focus after Escape, ✕ and Remove** on both layouts: focus never lands on `body` or a removed element; with the opener gone it goes to the progression heading. Task 3 tests Remove; Task 2 tests Escape, ✕ and the fallback.
2. **Rotating or resizing with a detail open:** the same detail stays open and focused content stays in the DOM; wide with nothing open shows the progression card, compact shows no sheet. Task 2 tests the flag; Task 7 rotates an iPad.
3. **The lanes equal the sound:** each lane draws exactly its part's events, an off arp lane draws none, and a part's Notes to copy lists only its part. Task 4 tests these against the sequence.
4. **A small phone with a sheet open:** at 320 × 568 with a half sheet, the pinned row and lane stay visible and tappable, the page never scrolls sideways, and every control is at least 44 px. Task 7 tests this.
5. **Sound loads that overlap:** choosing a second sound while one loads cancels the first; Cancel and a failure leave the previous sound playing and shown; a load that ends after the part was reset (Start again) does not apply. Task 5 tests these.

---

## File structure

| Path | Responsibility |
|------|----------------|
| `src/core/readout/spans.ts` (or a new `parts.ts` there) | Adds `partSequence` |
| `src/core/sound/sound.ts` | `SoundInfo.character` (ADR 0025) |
| `src/playback/synth-catalogue/catalogue.ts`, `src/playback/fake-engine/doubles.ts` | Fill in `character` |
| `src/state/saved/` | `SavedState.keyboardOpen`, parsed with a default |
| `src/state/session/session.ts` | `setKeyboardOpen`, `startAgain`; `UndoPoint.parts` |
| `src/ui/layout.svelte.ts` | New: `WIDE_QUERY`, `Layout` |
| `src/ui/reveal.svelte.ts` | New: `Detail`, `ChordTab`, `Reveal` |
| `src/ui/shortcuts.ts` | New: `spaceTogglesPlay` |
| `src/ui/sound-chooser.svelte.ts` | New: `SoundLoad`, `SoundChooser` |
| `src/ui/TopBar.svelte`, `PlayBar.svelte`, `Sheet.svelte`, `DetailView.svelte` | New: the shell |
| `src/ui/Stage.svelte`, `ProgressionRow.svelte`, `Lane.svelte` | New: the stage |
| `src/ui/ChordButtons.svelte` | New: palette, legend heading, borrowed row, Presets, Roll dice, Undo |
| `src/ui/KeyTempo.svelte`, `ProgressionCard.svelte`, `ChordCard.svelte`, `PartSheet.svelte`, `ChordsPartBody.svelte`, `ArpPartBody.svelte`, `MoreRow.svelte`, `SoundPicker.svelte`, `PresetsCard.svelte`, `MenuCard.svelte` | New: what opens |
| `src/ui/*-copy.ts` | The sentences above |
| Replaced and deleted, with their tests | `ProgressionStrip`, `Explorer`, `Explanation`, `Settings`, `KeyControls`, `ChordPartControls`, `ArpControls`, `WhatPlays`, `Transport`, `FunctionLegend`, `ProgressionTools`, `Presets`, `SoundField`, and `PartSection` if nothing uses it after Task 4 |
| Also modified | `src/ui/App.svelte`, `ChordPalette.svelte`, `Theme.svelte`, `studio.svelte.ts`, `actions.ts`, `conductor.svelte.ts`; `README.md` |
| `tests/e2e/stage.test.ts`, `tests/e2e/helpers.ts`, the other `tests/e2e/*.test.ts` | The spec's flows; the existing flows moved to the new layout |

---

### Task 1: Part sequences, the saved keyboard row and Start again

**Files:**
- Modify: `src/core/readout/` (`partSequence` and its test, exported from `index.ts`); `src/state/saved/parse.ts`, `store.ts`, `index.ts` and their tests; `src/state/session/session.ts`, `index.ts`, `session.test.ts`; `src/ui/studio.svelte.ts`, `studio.test.ts`

**Interfaces:**
- Consumes: `Sequence`, `Part` (`$core/arrangement`); `DEFAULT_PARTS`, `Parts` (`$state/parts`).
- Produces:
  - `partSequence(sequence: Sequence, part: Part): Sequence` (`$core/readout`): the same length, only that part's events, in order.
  - `SavedState.keyboardOpen: boolean`; `DEFAULT_STATE.keyboardOpen = false`.
  - `UndoPoint.parts: Parts | null`; `setKeyboardOpen(session: Session, open: boolean): Session`; `startAgain(session: Session): Session` (`$state/session`).
  - `Studio.keyboardOpen: boolean`, `Studio.setKeyboardOpen(open: boolean): boolean`, `Studio.startAgain(): boolean`, `Studio.undoPoint: UndoPoint | null` (the session's, read-only, for the `Loaded` line).

- [x] **Step 1: Write the failing tests**
  - `partSequence` of a chords-and-arp sequence keeps the length and returns only `chords` events, then only `arp` events; of a sequence with the arp off, `arp` gives no events.
  - `loadState` of a version-1 record without `keyboardOpen`, or with `'yes'`, gives `false` and keeps the progression; with `true` gives `true`; `saveState` then `loadState` keeps it.
  - `startAgain` from C–Am–F–G with the arp on and voicing Open gives no chords, `DEFAULT_PARTS`, the same key, scale, tempo, meter and chord kind, `selected` null; `undo` then restores the four chords, the arp on and voicing Open. From an empty progression with default parts it returns the same session.
  - `replaceProgression`, then a part change, then `undo`: the progression comes back and the part change stays (the point's `parts` is null).
  - `startAgain`, then `setArp({ on: true })`: the undo point is gone (`undo` returns the same session), so the part change is never thrown away.
  - `Studio.setKeyboardOpen(true)` saves `keyboardOpen: true` through the store; setting it again returns `false`.
- [x] **Step 2: Run to verify they fail.** `npx vitest run src/core/readout src/state` and `npx vitest run --project component src/ui/studio.test.ts`. Expected: FAIL.
- [x] **Step 3: Implement.** `startAgain` builds its point with the existing `undoPoint` plus `parts`; `undo` restores `point.parts` when it is not null; `setChordPart` and `setArp` drop a point whose `parts` is not null.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check`. Commit: `Save the keyboard row and add Start again`.

---

### Task 2: The shell, the sheet and the right pane, key and tempo, the play bar

**Files:**
- Create: `src/ui/{layout.svelte,reveal.svelte}.ts`, `shortcuts.ts`, `TopBar.svelte`, `PlayBar.svelte`, `Sheet.svelte`, `DetailView.svelte`, `KeyTempo.svelte`, `ProgressionCard.svelte`, `stage-copy.ts`, `card-copy.ts`, each with its test (`App-layout.test.ts` for the layouts)
- Modify: `src/ui/App.svelte`, `Theme.svelte`, `TempoControl.svelte` (gains `−` and `+`), `actions.ts`, the App tests that read the moved sections, `tests/e2e/helpers.ts`, `theory-and-keys.test.ts`, `walking-skeleton.test.ts`, `smoke.test.ts`
- Delete: `Settings.svelte`, `KeyControls.svelte`, `Transport.svelte`, with their tests (their checks move to `KeyTempo` and `PlayBar`). `Explanation.svelte` stays in the middle column until Task 3 brings the ⓘ that opens the progression card on compact.

**Interfaces:**
- Produces:
  - `WIDE_QUERY = '(min-width: 1024px) and (orientation: landscape)'`; `class Layout { readonly wide: boolean }` (constructed with no arguments; a `MediaQuery` inside).
  - `type ChordTab = 'next' | 'built' | 'why'`; `type Detail = { kind: 'chord' } | { kind: 'progression' } | { kind: 'part'; part: Part } | { kind: 'key' } | { kind: 'presets' } | { kind: 'menu' }`.
  - `class Reveal` with `$state` fields `detail: Detail | null`, `chordTab: ChordTab` (`'next'`), `tileTapped: boolean`, `laneTapped: boolean`, `moreOpen: Record<Part, boolean>`, `presetStyle: PresetStyle` (`'pop'`), `loaded: Preset | null`; methods `open(detail: Detail, opener: HTMLElement | null): void`, `toggle(detail, opener): void` (closes when the same detail is open), `isOpen(detail: Detail): boolean`, `close(): void` (focuses the opener when it is still in the document).
  - `spaceTogglesPlay(event: KeyboardEvent): boolean` by the rule under "Readings".
  - `Sheet.svelte` props `{ label: string; onclose: () => void; children: Snippet }`; `DetailView.svelte` props `{ studio: Studio; conductor: Conductor; actions: Actions; reveal: Reveal; sounds: readonly SoundInfo[]; wide: boolean }` (the class instances; leaf components below it keep plain props; Task 5 adds `chooser: SoundChooser`); `KeyTempo.svelte` props `{ settings: Settings; wide: boolean; ontonic; onscale; onmeter; ontempo }`; `TopBar.svelte` props `{ studio; conductor; actions; reveal; wide: boolean; status: string }` (Task 6 adds Undo and ☰ to it); `PlayBar.svelte` props `{ playing; disabled; position: string; status: string; ontoggle }`; `ProgressionCard.svelte` props `{ key; chords; explanation; preset; onclear }`.
  - `new Actions(studio, conductor, reveal)`; `Actions.closeDetail(): void` (closes `reveal`, and for a chord detail also `select(null)`). Task 5 adds a fourth argument, the `SoundChooser`.
  - `keyButtonLabel(settings: Settings, key: Key): string`, `positionLabel(bar: number | null, chords: readonly Chord[]): string` in `stage-copy.ts`.

What the page holds after this task: the top bar (name; compact: the key button; wide: KeyTempo inline, Play and the audio status), the left pane or the column under the stage with today's palette, legend, presets and tools, the middle with today's strip, explorer, explanation, part sections and views, the right pane (wide, the progression card) or the sheet (compact, the key and tempo sheet for now) with `DetailView`, and the compact play bar. The page grows to `--page-max` and centres; on wide the top bar stays put and each pane scrolls on its own.

- [x] **Step 1: Write the failing tests**
  - `App-layout.test.ts`: at 1280 × 800 the page has `data-layout="wide"`, three panes and the progression card in the right pane with no ✕; at 1023 × 800, at 834 × 1194 and at 393 × 852 it is `compact` with no sheet. With the key sheet open at 834 × 1194, resizing to 1194 × 834 keeps `reveal.detail` as `key` (shown inline in the top bar, no sheet); back to 834 × 1194 the key sheet is open again.
  - Wide: the left, middle and right panes each have `overflow-y: auto`, and scrolling the middle pane to its end leaves the top bar in view. With `reveal.detail` set to `key` on wide, the controls are inline and the right pane shows the progression card.
  - `Reveal`: `open` then `close` focuses the opener; `close` with a detached opener focuses the progression heading; `toggle` of the open detail closes it; `isOpen` compares part details by part.
  - `Sheet`: opens at half height; `Expand sheet` makes it full and the button reads `Shrink sheet`; ✕ calls `onclose`; a pointer drag of 60 px down from half calls `onclose`, 30 px down does not; no element outside it gets `inert` or `aria-hidden`.
  - `DetailView`: opening a detail focuses its heading; Escape closes it and focuses the opener.
  - `KeyTempo` compact: twelve key buttons spelled for the scale (`B♭` in F major, `A♯` nowhere), six scale buttons with today's hints, `−` at 40 BPM and `+` at 200 BPM disabled; choosing applies at once and keeps the numerals. Inline: Key and Scale selects, `−` value `+`, meter toggle.
  - `PlayBar`: `Play` disabled with `Add a chord to play.`; with four chords stopped, `4 bars`; playing bar 2 of C–Am–F–G, `Bar 2 of 4 · Am`; the status line shows the audio status. Wide: the top bar shows Play and the audio status, and there is no play bar.
  - `spaceTogglesPlay`: true on `body` and a `div`; false on a button, a range input, a `[role=switch]`, with Ctrl held, and for a key other than Space. `App`: Space on `body` starts and stops the loop.
  - `keyButtonLabel` gives `C major · 96 · 4/4 ▾`; `ProgressionCard` with no chords says `Add chords to see why they work together.` and has no Clear; with chords it lists today's explanation and Clear.
- [x] **Step 2: Run to verify they fail.** `npx vitest run --project component src/ui`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** Move the moved sections' checks from the old App tests into the new components' tests, so no behaviour loses its test. Update `tests/e2e/helpers.ts` with `openKey(page)` (the key button on compact, nothing on wide) and `play(page)`, and the e2e tests that change the key, scale, tempo or meter or press Play.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check` and `npm run test:e2e`. Commit: `Place the page in a shell with a sheet and a pane`.

---

### Task 3: The progression row and the chord card

**Files:**
- Create: `src/ui/Stage.svelte` (the row only, for now; lanes come in Task 4), `ProgressionRow.svelte`, `ChordCard.svelte`, with tests
- Modify: `src/ui/DetailView.svelte`, `App.svelte`, `card-copy.ts`, `stage-copy.ts`, `explorer-copy.ts` (`whyHere`), App tests, `tests/e2e/walking-skeleton.test.ts`, `explorer-and-presets.test.ts`, `theory-and-keys.test.ts` (reorder)
- Delete: `ProgressionStrip.svelte`, `Explorer.svelte`, `Explanation.svelte`, with tests (the pair-staleness checks move to `ChordCard.test.ts`, the explanation's to `ProgressionCard.test.ts`)

**Interfaces:**
- Consumes: `Reveal`, `Detail`, `ChordTab` (Task 2); `WhereNext`, `ChordBuild`, `explanation.into` and `.back` (today).
- Produces:
  - `ProgressionRow.svelte` props `{ chords; current: number | null; selected: number | null; full: boolean; showHint: boolean; onopen: (index: number, opener: HTMLElement) => void; onexplain: (opener: HTMLElement) => void; onplus: () => void }`; each tile has `aria-expanded={selected === index}`.
  - `ChordCard.svelte` props `{ key; kind; sound; chord: Chord; index: number; count: number; next; builtVoicing; explanation; full; tab: ChordTab; ontab; onadd; onhear; onmove; onremove }`.
  - `whyHere(key: Key, explanation: Explanation, index: number): readonly string[]` in `explorer-copy.ts`: the reason for the move into this chord (none for the first) and out of it (to the next, or back to the first for the last), each with its cadence name and hint when it has one, built with today's `reasonOf`.

- [x] **Step 1: Write the failing tests**
  - Row: C–Am–F–G shows four tiles `C · I` … `G · V` with `data-function`, then `+`; with 8 chords no `+`; tapping `Am · vi` calls `onopen(1, …)`; the playing tile has `aria-current`; the hint `Tap a chord to explore it.` shows while `showHint`; the Explain button is named `Explain the progression`.
  - Card: the header reads `Am · vi · Tonic. Tonic: home, stable and resolved.` and `Bar 2 of 4`; Where next is the default tab and lists today's Strong, Smooth and Twist with Hear and Add; Add inserts after this chord; How it's built shows today's intervals; Why it's here for F in C–Am–F–G names the move from Am and the move to G; for G it includes the perfect cadence back to C with its hint.
  - Footer: `◂ Move` disabled on the first chord, `Move ▸` on the last; moving keeps the card on the moved chord; `Remove` removes it, closes the card and focuses the tile now at that index (or the last tile, or `+`).
  - The chosen tab stays when another tile is opened; tapping the open tile again closes the card.
  - App, compact: opening a tile shows the sheet and pins the row (the hints and today's views below it are hidden; the chord buttons stay rendered); wide: the right pane shows the card and its ✕ returns to the progression card.
  - Closing the card by ✕, by Escape or by tapping its tile clears the selection: the tile's `aria-expanded` is false and the step grid shows bar 1.
  - Explain (ⓘ) opens the progression card in the sheet (compact) or the right pane (wide).
  - Wide: the stage shows the position line under the row (`4 bars`, `Bar 2 of 4 · Am` while playing).
  - The `+` tile: compact scrolls the chord buttons into view (`scrollIntoView` called on their section), closing an open sheet first; wide focuses the first chord button.
- [x] **Step 2: Run to verify they fail.** `npx vitest run --project component src/ui`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** Move Explorer's "heard pair" state, with its staleness rule, into the card's Where next tab unchanged. Update the e2e helpers (`openChord(page, label)`, `openExplain(page)`) and the e2e tests that select, move, remove, explore or explain a chord.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check` and `npm run test:e2e`. Commit: `Open a chord card from the progression`.

---

### Task 4: The lanes, the part sheets and More

**Files:**
- Create: `src/ui/Lane.svelte`, `PartSheet.svelte`, `ChordsPartBody.svelte`, `ArpPartBody.svelte`, `MoreRow.svelte`, with tests
- Modify: `src/ui/Stage.svelte` (lanes, keyboard row, Notes to copy on wide), `DetailView.svelte`, `NoteList.svelte` (a `part` prop), `SelectField.svelte` (a `placeholder`), `studio.svelte.ts` and `studio.test.ts` (`soundNoticeOf`), `part-copy.ts` (`moreSummary`, `PART_PURPOSES`, the notice), App tests, `tests/e2e/parts-and-visuals.test.ts`, `explorer-and-presets.test.ts` (seed, roll)
- Delete: `ChordPartControls.svelte`, `ArpControls.svelte`, `WhatPlays.svelte`, with tests; `PartSection.svelte` if unused

**Interfaces:**
- Consumes: `partSequence` (Task 1); `studio.keyboardOpen`, `setKeyboardOpen` (Task 1); `Reveal.moreOpen`, `laneTapped` (Task 2); `SoundField` stays until Task 5.
- Produces:
  - `Lane.svelte` props `{ part: Part; sequence: Sequence; meter; position; on: boolean; notice: string | null; expanded: boolean; onopen: (opener: HTMLElement) => void }`.
  - `PartSheet.svelte` props `{ part: Part; studio; conductor; actions; reveal; wide: boolean; onpart: (part: Part) => void }`: the part row (`Chords`, `Arp · on` / `Arp · off`, as a tab-like toggle group), then items 1, 2, 4, 5, 6, 7, 8 of spec 6.5 (Shape is R4).
  - `moreSummary(settings: ArpPartSettings, steps: number, fitted: number): string` in `part-copy.ts`, by the rule under "Readings" (`fitted` is `fittedHits(settings.hits, steps)`).
  - `NoteList.svelte` gains `part: Part` (today it always lists `chords`); wide's Notes to copy under the keyboard is today's list, the chord part's; a compact part sheet passes its own part.
  - `SelectField.svelte` gains `placeholder?: string`, shown as a disabled first option while `selected` is -1.
  - `Studio.soundNoticeOf: Readonly<Record<Part, string | null>>`, replacing `soundNotices`.
  - `PART_PURPOSES: Record<Part, string>`: arp `Play an arpeggio. The chord's notes one at a time, in a pattern.`; chords `The chords themselves, struck in a rhythm.`

- [x] **Step 1: Write the failing tests**
  - Lanes: with C–Am–F–G and the arp on, the Chords lane's roll draws as many notes as the sequence has `chords` events and the Arp lane as many as `arp` events; with the arp off the Arp lane draws none and its label reads `Off · tap to add an arpeggio`; the playhead crosses both lanes at the same left offset; tapping a lane opens its sheet with `aria-expanded` on it; `Tap a lane to change how it plays.` hides after the first lane tap.
  - With no chords the lanes say `Add chords to hear them here.`.
  - Compact with the Arp sheet open: the stage shows the row and the Arp lane only; with the Chords sheet open, the row and the Chords lane.
  - A replaced saved sound shows `Electric piano is playing instead.` in its lane and at the top of its sheet.
  - Keyboard row (compact): `Keyboard ▸` is collapsed by default; opening it shows the lit keyboard and saves `keyboardOpen`; a reload with it saved opens it. Wide: the keyboard and the full Notes to copy show under the lanes with no row.
  - Part sheets: switching from Chords to Arp in the part row keeps the sheet open; the Chords sheet shows Sound, Voicing, Voice leading with its hint, Rhythm, Steps in one bar for the shown bar, Roll voicing and pattern, and (compact) `Notes to copy ▸` listing chord notes only; the Arp sheet shows the switch with its purpose, Sound, Order, Rate, Octaves, Gate, Steps in one bar, Roll a new feel in Random, More, and Notes to copy with arp notes only.
  - Order: the five Basic modes are buttons; choosing `Converge` from `More ▾` selects it and no Basic button is pressed.
  - More: collapsed by default; open, it shows Hits and Rotate with today's pattern row and, in Random, the Seed; its summary reads `More ▸` at defaults, `More ▸ · 5 of 16 rhythm` at 5 hits of 16, `More ▸ · 3 of 8 rhythm · rotated 1` with rotate 1 at 1/8, and adds `seed 42` in Random with seed 42. Opening it survives closing and reopening the sheet (`reveal.moreOpen`) but not a reload.
- [x] **Step 2: Run to verify they fail.** `npx vitest run --project component src/ui`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** The lanes reuse `PianoRoll`; if it needs a prop to hide its own legend or heading, add one rather than copying it. Move the deleted components' checks into the new ones' tests. Update the e2e helpers (`openLane(page, part)`) and the part e2e tests.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check` and `npm run test:e2e`. Commit: `Show the parts as lanes that open their sheets`.

---

### Task 5: The sound list and loading (ADR 0025)

**Files:**
- Create: `src/ui/SoundPicker.svelte`, `sound-chooser.svelte.ts`, `sound-copy.ts`, with tests
- Modify: `src/core/sound/sound.ts`; `src/playback/synth-catalogue/catalogue.ts`; `src/playback/fake-engine/doubles.ts`; every test fixture building a `SoundInfo`; `src/ui/conductor-fixtures.ts` (`GatedEngine`); `src/ui/ChordsPartBody.svelte`, `ArpPartBody.svelte`, `PartSheet.svelte`, `DetailView.svelte`, `App.svelte`, `actions.ts`. (ADR 0025 and its line in `AGENTS.md` are accepted in the plan's PR, before this task.)
- Delete: `SoundField.svelte` with its test

**Interfaces:**
- Consumes: `AudioLink.get()`, `SoundEngine.load(id, { onProgress, signal })`, `isLoaded` (today); `Actions.changeChordPart`, `changeArp` (today), which tell the conductor.
- Produces:
  - `SoundInfo.character: string`. Synth values: Electric piano `Warm and bell-like, for chords.`; Soft pad `Slow and airy, a wash behind the music.`; Pluck `Short and bright, for arpeggios.`
  - `interface SoundLoad { readonly sound: SoundId; readonly status: 'loading' | 'failed'; readonly fraction: number }`.
  - `class SoundChooser` constructed with `(link: AudioLink, apply: (part: Part, sound: SoundId) => void)`, where `App.svelte` passes an `apply` that calls `actions.changeChordPart({ sound })` or `actions.changeArp({ sound })`; `$state` `loads: Readonly<Record<Part, SoundLoad | null>>`; `choose(part: Part, sound: SoundInfo): void`; `cancel(part: Part): void`; `retry(part: Part): void`; `forget(part: Part): void` (drops a load without applying it, for Start again); `isLoaded(sound: SoundInfo): boolean` (by the rule under "Readings").
  - `new Actions(studio, conductor, reveal, chooser)`; `DetailView` and `PartSheet` gain `chooser: SoundChooser`.
  - `soundSize(bytes: number): string` (`4.2 MB`), `loadingLabel(fraction: number): string` (`Loading · 40%`) in `sound-copy.ts`.
  - `SoundPicker.svelte` props `{ sound: SoundInfo; sounds: readonly SoundInfo[]; load: SoundLoad | null; isLoaded: (id: SoundId) => boolean; onchoose; oncancel; onretry }`.

- [x] **Step 1: Write the failing tests**
  - Picker: collapsed it shows `Sound: Pluck` with `aria-expanded`; expanded, one row per sound with name and character, the current one marked; a 4 200 000-byte sound not loaded shows `4.2 MB`, loaded shows no size; a synth sound shows none.
  - Chooser, with a test engine whose `load` resolves when the test says and reports progress: choosing a synth sound applies at once; choosing a downloaded sound leaves the part's sound unchanged, shows `Loading · 40%` after progress 0.4 and applies on success, after which the fake engine plays the arp's next notes in the new sound; Cancel aborts (the signal is aborted) and keeps the old sound; a rejected load shows `Couldn't load. Check your connection and try again.` and Try again loads again; choosing a second downloaded sound aborts the first; `forget` then the first load resolving applies nothing; while the loop plays, the old sound keeps sounding until the new one is applied (fake engine notes).
  - `soundSize(4_200_000)` is `4.2 MB` and `soundSize(400_000)` is `0.4 MB`; `loadingLabel(0.4)` is `Loading · 40%`.
  - The catalogue test checks every synth sound has a non-empty `character` ending in a full stop.
- [x] **Step 2: Run to verify they fail.** `npx vitest run src/playback` and `npx vitest run --project component src/ui`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** `Actions.startAgain` (Task 6) calls `forget` for both parts; until then nothing calls it but its test.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check` and `npm run test:e2e`. Commit: `Choose sounds from a list that shows their loading`.

---

### Task 6: Chord buttons, presets, the menu and the empty state

**Files:**
- Create: `src/ui/ChordButtons.svelte`, `PresetsCard.svelte`, `MenuCard.svelte`, `menu-copy.ts`, with tests
- Modify: `src/ui/ChordPalette.svelte` (no `disabled`; the Borrowed row; the legend in its heading), `ProgressionRow.svelte` (the empty state), `Stage.svelte` (the loaded line), `TopBar.svelte` (Undo, ☰), `DetailView.svelte`, `actions.ts` (`startAgain`, `loadPreset` sets `reveal.loaded`), `conductor.svelte.ts` (`hearChord`), `studio.svelte.ts` (`tapVoicing`), `function-copy.ts`, `preset-copy.ts`, App tests, `tests/e2e/explorer-and-presets.test.ts`, `theory-and-keys.test.ts`
- Delete: `FunctionLegend.svelte`, `ProgressionTools.svelte`, `Presets.svelte`, with tests

**Interfaces:**
- Consumes: `Studio.startAgain`, `canUndo`, `undo` (Task 1 and today); `SoundChooser.forget` (Task 5); `Reveal.presetStyle`, `loaded` (Task 2).
- Produces:
  - `ChordButtons.svelte` props `{ studio; conductor; actions; reveal; wide: boolean }`; its section has `id="chord-buttons"` (the `+` tile's target).
  - `Studio.tapVoicing(chord: Chord): readonly VoicedNote[]` (as How it's built voices a chord); `Conductor.hearChord(chord: Chord): void` previews it without adding.
  - `Actions.startAgain(): void`; `Actions.tap` plays only (via `hearChord`) when the progression is full.
  - `PresetsCard.svelte` props `{ tonic; scale; style: PresetStyle; onstyle; onload }`; each row is one button: name, then `presetChords(preset, tonic)` (`C · G · Am · F`) with today's scale tag when the preset's scale differs, then the note.
  - `presetChords(preset: Preset, tonic: PitchClass): string` in `preset-copy.ts`; `presetLabel` goes if nothing else uses it.
  - `Reveal.loaded: { readonly preset: Preset; readonly point: UndoPoint } | null`, set by `Actions.loadPreset` from `studio.undoPoint` after loading.
  - `TopBar` gains Undo (wide) and ☰ (both layouts).

- [x] **Step 1: Write the failing tests**
  - Chord buttons: `About these chords` (ⓘ) beside the heading shows the Triads/Sevenths hint, the Roman numeral hint and the dice hint; the expanded Borrowed row shows the borrowed hint; the presets card starts with the presets hint.
  - Chord buttons: the heading `Chords in C major` with a legend of Tonic, Subdominant, Dominant; tapping `Tonic` shows `Tonic: home, stable and resolved.` (`aria-expanded`); compact shows `Borrowed ▸` collapsed, opening it in place; wide shows `Borrowed from C minor` expanded; the hint reads `Tap to hear it and add it to the end.`; with 8 chords a tap plays the chord (fake engine notes equal `tapVoicing`) and adds nothing, and the hint reads `Full: remove a chord to add more.`; the line under the buttons is Presets, Roll dice, Undo (compact), and Presets, Roll dice in the left pane with Undo in the top bar (wide); Undo is disabled with nothing to undo.
  - Presets: Pop is preselected; choosing Jazz then closing and reopening keeps Jazz; the Axis row reads `Axis`, `C · G · Am · F` and its note; tapping it loads it, the card stays open, and the stage shows `Loaded "Axis". Undo`; Undo brings the old progression back and the line goes; adding a chord also removes the line; loading Axis then pressing Clear removes the line (the undo point is Clear's now); Dorian presets show their scale tag in C major.
  - Menu: `Start again` empties the progression and resets the parts, Undo brings both back; `Sounds and credits` lists each sound with its character and `Made in your browser. Nothing to credit.`, or `By A, S, CC-BY-4.0.` for a credited test sound; `About Astrochord` shows the paragraph and the link to `https://github.com/greyfocus/Astrochord`.
  - Empty state: no chords shows `Start here` across three tiles' width with Try a preset (opens the presets) and Roll dice (four chords); the lanes say `Add chords to hear them here.`; Play is disabled with `Add a chord to play.`; nothing else shows in the stage.
- [x] **Step 2: Run to verify they fail.** `npx vitest run --project component src/ui`. Expected: the new tests FAIL.
- [x] **Step 3: Implement.** Update the e2e tests for presets, dice, Undo, Clear and the full progression.
- [x] **Step 4: Verify and commit.** `npm run fix && npm run check` and `npm run test:e2e`. Commit: `Add the menu, the presets card and the empty stage`.

---

### Task 7: The browser flows of the new layout

**Files:**
- Create: `tests/e2e/stage.test.ts`
- Modify: `tests/e2e/helpers.ts`, every other `tests/e2e/*.test.ts` whose "fits a narrow phone" test needs a sheet open; `README.md` (the layout in a sentence, if it describes the page)

**Interfaces:**
- Consumes: the helpers of Tasks 2 to 4 (`openKey`, `play`, `openChord`, `openLane`).

- [x] **Step 1: Write the tests** (all six projects):
  - First visit: Roll dice, then Play: the loop plays (the position reads `Bar 1 of 4 · …`, in the play bar on compact and in the stage on wide) within two taps from load.
  - Tap `Am · vi` in the chord buttons to add it, open its tile, add a Strong suggestion from Where next, then `Move ▸` it; the row shows the expected order.
  - Open the Arp lane, switch the arp on, choose `Down`: the lane draws notes and its sheet's step grid shows them.
  - Load the Axis preset and Undo it.
  - Change the key to D in the key sheet (compact) or the top bar (wide): the tiles read `D · I` etc.
  - iPad projects: with the Arp sheet open in portrait, rotate to landscape (`setViewportSize` to the device's height × width): `data-layout` is `wide` and the Arp sheet shows in the right pane; rotate back: the sheet is open.
  - At 320 × 568 with each detail open in turn: the pinned row is visible, no horizontal overflow, every visible button at least 44 × 44 px.
  - Escape closes an open detail and focus returns to its tile or lane.
- [x] **Step 2: Run** `npm run test:e2e`; the new tests pass, and every flow the old tests covered still has a test.
- [x] **Step 3: Commit.** `npm run fix && npm run check`. Commit: `Test the new layout's flows in every browser`.
- [x] **Step 4: Branch review, then the pull request.** A fresh reviewer reviews the whole branch against the spec, looking for pieces missing between tasks; every finding is fixed (ADR 0017). Then push, wait for CI's `checks` and `browser-tests`, and open the PR: a **merge commit** (seven commits), and a list of what the owner should try on a phone, on an iPad in both orientations and on a desktop.

---

## Self-review against the spec

- Sections 3.1 and 3.2: Task 2. 4.1: Task 3. 4.2, 4.3, 4.4: Task 4. 5: Task 6. 6.1: Task 2. 6.2: Task 3. 6.3: Task 2. 6.4: Task 2. 6.5, 6.6: Task 4. 6.7, 6.8: Task 6. 7.1: Task 6. 7.2: Tasks 4 and 5. 7.3: Task 2. 9: every row is placed by the task named; nothing is removed. 11: Task 1. 12: component tests in each task, layout in Task 2, flows in Task 7. 13: Global Constraints. 8: nothing built; the part row, the sheet order and the menu leave room.
