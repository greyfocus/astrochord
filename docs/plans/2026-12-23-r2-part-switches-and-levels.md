# R2: Part Switches and Levels Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** Every part, the chord part included, can be switched off and on, in its sheet or by a dot on its lane, and has a level against the others.

**Architecture:** Off means the part has no events in the one sequence, so sound, lanes, keyboard and notes follow by themselves. A level never touches the sequence: it goes from the state through the player to a gain on the part's own channel in the engine (ADR 0027). What the two part sheets share (switch, purpose, level, sound) moves into `PartSheet`, so the bass line (R3) gets it for free.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Tone.js (engine only), Vitest in Chromium, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-21-ui-redesign.md`, section 8.1, with 4.2, 4.4, 6.5 and 11. Decision: ADR 0027.

**Branch:** its own branch from `main`, one pull request, merged with a merge commit.

**Before starting:**
- The 16-chord work (`docs/plans/2026-12-23-sixteen-chords.md`) is merged. It moves the scroller out of `Stage.svelte` and changes `Lane.svelte`, `ProgressionRow.svelte` and several test files named here. This plan assumes its result.
- The owner has accepted ADR 0027; its status says so in a commit before Task 1. If another ADR took the number meanwhile, renumber it there and in this plan.

## Readings of the spec

- **All parts off, while playing:** the loop runs on in silence, with its playhead, so switching Chords off and then Arp on keeps the beat. Play starts such a loop too. So the player's `'empty'` comes to mean a loop of no bars, not one of no notes.
- **Taps and Hear** sound at full level whatever the chord part's switch and level say: they try a chord out, they are not the loop. They use the chord part's sound, as now.
- **Off keeps the settings.** The part's settings are disabled under the switch, as the arpeggiator's are now. Level and Sound stay in use, so a part can be prepared before it is heard.
- **The off label for the chords** is `Off · tap to add the chords`.
- **Notes to copy on wide screens** lists the chord part. With that part off it lists the first part in lane order that is on, and with every part off it is not shown. The keyboard, while stopped, outlines the notes of that same part, on both layouts.
- **The all-off line** takes the place of the hints in the stage's message line, and on wide screens of the position too, since both do not fit at 1024 wide. A preset's `Loaded "…". Undo` goes before it. Behind a sheet it is for screen readers only, in short windows too: the pinned lane says `Off` there.
- **The order in a part sheet** is the switch, the purpose, Level, the notice of a replaced sound, Sound, then the part's own settings. The notice moves down to what it is about.
- **Soft pad's distortion** (ADR 0027) is left to R3, whose spec covers it with every part at full. R2 makes nothing louder than it is today.
- **The dot is not "tapping a lane":** the lane hint stays until a lane is opened.
- **Level** is a percentage from 0 to 100 in steps of 5, and applies while the slider moves. `Start again` sets every level back to full, with Undo.

## File structure

| File | Job |
|---|---|
| `src/core/sound/level.ts` (new) | The `Level` type and its range |
| `src/playback/player/channels.ts` (new) | `Channel`, and the gain of a level |
| `src/ui/LevelSlider.svelte` (new) | The slider, its value and its hint |
| `src/ui/LaneSwitch.svelte` (new) | The dot at the start of a lane |
| `src/ui/PartSheet.svelte` | Takes over the switch, purpose, sound and disabled fieldset from both part bodies |
| `src/ui/ArpPartBody.svelte`, `ChordsPartBody.svelte` | Keep only the part's own settings |

## Global Constraints

- Copy, exactly: `All parts are off. Turn one on to hear the loop.` and `Level: how loud this part is against the others.`
- A part that is off is not drawn, not played and not listed in Notes to copy (ADR 0006, rule 7). A level changes no event: not its velocity, its length or its place.
- Defaults: chord part on, arpeggiator off, every level full. `SAVE_VERSION` stays 1; a saved state without the new fields loads with these.
- Every control is at least 44 by 44 px. No control inside another. Colours are theme tokens (ADR 0026). No magic numbers (ADR 0023). ESLint's limits hold.
- No new packages.

## Review Focus

1. **Both parts in one sound, one of them silent:** the other plays all its notes. Tasks 1 and 4.
2. **The last part switched off while playing, then another on:** the loop keeps its beat and never stops. Task 2.
3. **A tap on the dot:** it never opens the sheet, scrolls the row or moves focus elsewhere. Task 3.
4. **A level set before the first Play, or before audio is connected anew:** it holds from the first note. Task 4.
5. **Switching the sheet from one part to the other** with the Sound list open or a download running: nothing of the first part's list shows or is announced in the second. Task 2.
6. **Dragging the slider while a dense loop plays:** no clicks, no note cut or struck again. Tasks 4 and 5.

---

### Task 1: Each part on its own channel

**Files:**
- Create: `src/playback/player/channels.ts`.
- Modify: `src/playback/player/engine.ts`, `ledger.ts`, `schedule.ts`, `player.ts`, `index.ts`; `src/playback/fake-engine/fake-engine.ts`; `src/playback/synth-sounds/engine.ts`; `src/core/arrangement/damper.ts`; `AGENTS.md`.
- Test: `src/playback/player/{ledger,player,player-parts,player-shown}.test.ts`, `src/playback/fake-engine/fake-engine.test.ts`, `src/core/arrangement/damper.test.ts`, `src/ui/App-parts.test.ts`, `App-views.test.ts`, and any other test that builds a `SoundNote` or a ledger entry. Create `src/playback/player/player-channels.test.ts`: `player-parts.test.ts` is 4 lines short of the 250 allowed, so its block `Player with one sound for both parts` moves there.

**Interfaces:**
- Produces, from `$playback/player`:
  - `type Channel = Part | 'preview'` (in `channels.ts`)
  - `SoundNote.channel: Channel`
  - `SoundEngine.setGain(channel: Channel, gain: number): void`
  - `SoundEngine.releaseAll(time: Seconds, channel?: Channel): void`
- Produces, on `FakeSoundEngine`: `gainOf(channel: Channel): number`, 1 until set.

- [x] **Step 1: Write the failing tests.**
  - `ledger.test.ts`: entries carry a `channel`. `ignores another pitch, another sound or another channel`; `releaseAll with a channel returns and ends only that channel's notes`, with both channels in one sound.
  - `fake-engine.test.ts`: `releaseAll with a channel ends only that channel's notes`; `setGain is kept per channel, before any sound is loaded`: `gainOf('arp')` is 1, then 0.25 after `setGain('arp', 0.25)`, and `gainOf('chords')` is still 1.
  - `damper.test.ts`: with one sound for both parts, `leaves a chord note the arpeggio also plays` (pitch 76 keeps length 16) and `keeps both notes when both parts start one on the same step` (pitch 77 is there from both). The two tests they replace said the opposite. Add `damps a repeated pitch within a part`: hand-built events of one part and sound at steps 0 (length 4) and 2 give the first a length of 2, and two on one step leave the later one.
  - `player.test.ts`: `a loop note's channel is its part, and a preview's is preview`; `a tapped chord leaves the loop's same chord ringing`: after `play(loop(C, G))` at 10 and `preview(tap(C))` at 11, `sounding(11.1)` is each pitch of C twice. The two tests on a tap cutting the loop go. `changing the loop ends a preview`: after the same start, `setSequence(loop(G, C))` at 11.2 leaves only G's pitches sounding once the next step has come.
  - `player-channels.test.ts`, with one sound for both parts: `changing the arpeggio leaves the chord ringing` replaces the one where the chord is released too; `plays a note both parts share once for each`: over the pitches 69, 72 and 77 it is 72 that both strike at step 0 (the old test looked at 77, which only the chord part plays), so 72 is handed over twice, once per channel; `plays exactly the notes of the sequence` loses its line about the shortened note. In `player-parts.test.ts`, `ignores a respelled note` drops the half about a note moved to the other part. New, in `player-channels.test.ts`: `a part that changes its sound but not its notes is released and joins in the new sound`, with the other part in the old sound still ringing.
  - `player-shown.test.ts`: the case in the chord sound compares part by part, by `channel` instead of by sound, and is named `…, the arpeggio in the chord sound`.
  - `App-views.test.ts`: `the piano roll still equals the engine when both parts share a sound`: its last assertion becomes that the roll's total length is the same as with two sounds, and its name loses `and the damper fires`.
  - `App-follow.test.ts` stays as it is, and passes only if a change of scale ends the tapped chord.
  - `App-parts.test.ts`: `releaseAll` is expected with `'arp'` and with `'chords'` instead of the sounds' ids.
- [x] **Step 2: Run** `npx vitest run src/playback src/core/arrangement src/ui/App-parts.test.ts`; the new ones fail.
- [x] **Step 3: Implement.**
  - `toNote` takes the channel as part of its input (keep to four parameters: pass `{ event, channel }`); the loop passes `event.part`, `Player.preview` passes `'preview'`.
  - `setSequence` calls `releaseAll(now, 'preview')` right after `cancelFrom(now)`.
  - `changedSounds` becomes `changedParts(before, after, steps): ReadonlySet<Part>`, and `run.joined` is filtered by channel. The signature keeps the sound in it: that is what notices a part that only changed its sound.
  - The damper's and the ledger's keys are channel (or part), sound and pitch. `forget(sound)` stays by sound, for `unload`.
  - `synth-sounds/engine.ts`: one `Gain` per channel, made when first used, connected to `setup.output`, disposed in `dispose`; voices connect to their note's channel. `loaded` keeps only the voice factory, so `unload` disposes voices, not gains. `setGain` calls `gain.linearRampTo(gain * OUTPUT_GAIN, GAIN_RAMP_SECONDS, context.currentTime)` with a ramp of 0.02 s. The start time is given because Tone's own "now" is 0.1 s ahead of the clock. `OUTPUT_GAIN` is 0.6, and its comment says why (ADR 0027).
  - `AGENTS.md`, Architecture 1: the engine "can release one sound's notes without the others, ADR 0024" becomes "plays each part on its own channel, whose gain it sets and whose notes it can release without the others', ADR 0024, 0027". Testing: "releasing one sound" becomes "releasing one channel, channel gains", with ADR 0027 in its list.
- [x] **Step 4: Measure** with a throwaway script, not committed: Chromium, an `AnalyserNode` before the destination, 20 s for each case in parallel pages, on `main` and on this branch: the electric piano and Soft pad, each for both parts, sevenths, Spread, Pulse, 1/16 over 3 octaves with a long gate, with and without tapping two different chords in turn twice a second. No case peaks higher than on `main`, and none with the electric piano goes past 1. If one does, lower `OUTPUT_GAIN` until none does. Put the numbers in the pull request.
- [x] **Step 5: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [x] **Step 6: Commit** `Give each part its own channel in the engine`.

### Task 2: Switch any part off

**Files:**
- Modify: `src/core/arrangement/arrange.ts`; `src/playback/player/player.ts`; `src/state/parts/parts.ts`; `src/state/saved/parse-parts.ts`; `src/ui/studio.svelte.ts`, `actions.ts`, `part-copy.ts`, `stage-copy.ts`, `PartSheet.svelte`, `ArpPartBody.svelte`, `ChordsPartBody.svelte`, `Lane.svelte`, `Stage.svelte`, `Keyboard.svelte`, `App.svelte`; the fixtures `src/core/arrangement/arrange-fixtures.ts` and `src/playback/fake-engine/fixtures.ts`, whose `arranged` and `loopWithArp` get an option for no chord part.
- Test: `arrange.test.ts`, `player.test.ts`, `player-channels.test.ts`, `Keyboard.test.ts`, `App-short.test.ts`, `parts.test.ts`, `parse-parts.test.ts`, `studio.test.ts`, `part-copy.test.ts`, `PartSheet.test.ts`, `ArpPartBody.test.ts`, `ChordsPartBody.test.ts`, `Lane.test.ts`; create `src/ui/App-switches.test.ts`.

**Interfaces:**
- Produces:
  - `arrangeProgression({ chordPart: ChordPartInput | null, … })`: null plays no chord part. `length` is one bar per chord either way.
  - `ChordPartSettings.on: boolean`, default `true`.
  - `Studio.partsOn: Readonly<Record<Part, boolean>>`
  - `Studio.listedPart: Part | null`: the first part in `PARTS` that is on. `Keyboard` gets it as the prop `outlined: Part | null`, and `NoteList` as its `part`.
  - `Actions.togglePart(part: Part): void`
  - In `part-copy.ts`: `OFF_LANE_NOTES: Readonly<Record<Part, string>>` (for `OFF_LANE_NOTE`), `partRowLabel(part: Part, on: boolean): string`. In `stage-copy.ts`: `ALL_OFF_NOTE`.
  - `ArpPartBody` and `ChordsPartBody` without `picker`, switch, purpose and fieldset.

- [x] **Step 1: Write the failing tests.**
  - `arrange.test.ts`: `with the chord part off only the arpeggio plays, unchanged`: the events equal the `arp` events of the same input with the chord part on. `with both parts off there are no events, and the loop keeps its length`.
  - `player.test.ts`: `a loop with bars but no notes plays on in silence`: `play` returns `'started'`, `isPlaying()` is true and `currentPosition()` moves on; a sequence of length 0 is still `'empty'`.
  - `player-channels.test.ts`: `every part off, then one on, keeps the beat`: both parts playing, at `t(3.1)` set the sequence with none, at `t(6.1)` one with the arpeggio: still playing, `currentStep()` is 6, and the first arpeggio note handed over is at step 7 or later, on the old grid.
  - `parse-parts.test.ts`: `chords.on` false is kept, `1` falls back to true, and a record without it is on.
  - `studio.test.ts`: with the chord part off no event has the part `chords`, `voicings` are as before, and `partsOn` is `{ chords: false, arp: false }`.
  - `part-copy.test.ts`: `Chords · on`, `Chords · off`, `Arp · on`, `Arp · off`.
  - `PartSheet.test.ts`, for each part: the switch (`Chord part`, `Arpeggiator`) comes first, then the purpose, then Sound; switching it reaches the studio; off, the part's settings are disabled, Sound is not, and there are no steps or notes. The tests of these in the two body files move here. `a replaced sound is said above the Sound control` replaces the one that has it at the top. `an open Sound list closes when the sheet switches parts`, and nothing is announced. `the Sound list sits in each part and a choice reaches that part` stays as it is, and so does `a download can be cancelled while the arpeggiator is off` in `App-sounds.test.ts`.
  - `Keyboard.test.ts`: stopped, it outlines the bar's notes of `outlined`, and none for null.
  - `App-short.test.ts`: at 568 by 320, switching the last part off in its sheet puts the all-off line in a status region that is rendered (not `display: none`), and the stage is no taller for it.
  - `Lane.test.ts`: the off chord lane says `Off · tap to add the chords`.
  - `App-switches.test.ts`, over the four-chord loop with the arpeggiator on:
    - `switching the chord part off while playing leaves the arpeggio sounding`: from the next step the engine gets notes of the channel `arp` only, the Chords lane has no `rect`, and Stop still shows.
    - `with every part off the loop plays on and the stage says so`: the all-off line is in the message line's status region, no hint shows beside it, the playhead moves, Play is enabled after Stop and starts it again; switching a part on removes the line.
    - `a tapped chord is heard with every part off`: the engine gets its notes on the channel `preview`.
    - `with no chords the all-off line does not show`.
    - `a loaded preset's line goes before the all-off line`.
    - `wide: Notes to copy lists the part that is on`: at 1280 by 800, `C · I: C4 E4 G4` with the chord part off (the voicing and rate of `PartSheet.test.ts`), and no list with both off.
    - `the all-off line fits its line`, at 1024 by 600 and 320 by 640, with 16 sevenths in D♭ major, the last `G♭maj7 · IVmaj7`, while bar 16 plays: its text is no taller than the line and is not cut off. On wide the position is not shown beside it, and is back once a part is on.
    - `the chord part's switch is kept for the next visit`.
- [x] **Step 2: Run** `npx vitest run src/core/arrangement src/playback/player src/state src/ui`; the new ones fail.
- [x] **Step 3: Implement.**
  - `Player.refusal` returns `'empty'` for `sequence.length === 0`. `play`'s and `setSequence`'s comments say what empty means.
  - `PartSheet` renders, for either part: `Switch` (label `PART_CAPTIONS[part]`, calling `actions.togglePart`), the purpose, the notice, Sound, then `<fieldset disabled={!on}>` around the part's body with its steps. The fieldset's styles move here from `ArpPartBody`, with the comment on why Sound is outside. The Sound control goes in `{#key part}`: its list, and what it has announced, belong to one part.
  - `studio.voicings` stays as it is with the chord part off: previews and the chord card use it.
  - `App.svelte` leaves `NoteList` out when `studio.listedPart` is null.
  - In a short window behind a sheet, the message line becomes `visually-hidden` where it is `display: none` now.
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [x] **Step 5: Commit** `Switch any part off, the chords included`.

### Task 3: A switch on each lane

**Files:**
- Create: `src/ui/LaneSwitch.svelte`.
- Modify: `src/ui/Lane.svelte`, `Stage.svelte`, `part-copy.ts`, `Theme.svelte` (`--dot-size: 0.75rem`).
- Test: `src/ui/Lane.test.ts`, `App-switches.test.ts`, `App-fades.test.ts` (from the 16-chord work).

**Interfaces:**
- Consumes: `Actions.togglePart`, `Studio.partsOn` (Task 2).
- Produces: `LaneSwitch.svelte` with props `{ part: Part; on: boolean; ontoggle: () => void }`; `Lane` gets `ontoggle: () => void`; in `part-copy.ts`, `LANE_SWITCH_LABELS: Readonly<Record<Part, string>>` = `Chords lane`, `Arp lane`. The names differ from the sheet's switches because both can be on screen at once.

- [x] **Step 1: Write the failing tests.**
  - `Lane.test.ts`: `the dot is a switch of its own`: role `switch`, name `Arp lane`, `aria-checked` as `on`; a click calls `ontoggle` once and `onopen` not at all; it is not inside the lane's button, and comes before it in Tab order. `a tap anywhere else opens the lane`: `elementFromPoint` on the name, the roll's middle and its far end is in the lane's button. `the dot is at least 44 by 44 pixels, inside its lane, and clear of the name`, at lane heights of 4rem and 2.5rem. `the dot is filled when on and an outline when off`, so that colour is not the only difference.
  - `App-switches.test.ts`: `the dot switches a part while playing and opens nothing`: no sheet, focus stays on the dot, the row's `scrollLeft` and `window.scrollY` do not change, the lane hint stays, and the lane's height is the same on and off. `Space on the dot switches the part, not Play`. `over a part's sheet the dot and the sheet's switch stay in step`. `with 16 chords the dot stays in view as the row scrolls`, at both ends, at 320 by 640.
  - `App-fades.test.ts`: in the test of what stands over the fade, the dots take the lane names' place, each sampled within the first 1.5rem: the names now start past the fade.
- [x] **Step 2: Run** `npx vitest run src/ui/Lane.test.ts src/ui/App-switches.test.ts src/ui/App-fades.test.ts`; the new ones fail.
- [x] **Step 3: Implement.**
  - The lane becomes a `div` that is a grid of one cell. It takes over the grid column, `hidden`, `contain`, the margins and the background. In that cell lie the lane's button, as large as the lane, and the dot, at the start, both siblings, the dot first. The button keeps `data-focus-key`, `aria-expanded`, the head, the roll and the outlines.
  - The dot is `position: sticky; left: 0` and over the fade, like the head. Its target is `--touch-target` square; the mark in it is `--dot-size` across, level with the name. The head's left padding becomes `--touch-target`, so no part of the name is under the dot's target.
  - On, the mark is filled with the part's colour (`--chord-part`, `--arp-part`); off, it is an outline in `--muted`. Focus shows with the page's usual outline.
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass. Look at screenshots at 390 by 844, 568 by 320 and 1440 by 900, each with a part off and with a sheet open.
- [x] **Step 5: Commit** `Put an on/off dot on each lane`.

### Task 4: A level for each part

**Files:**
- Create: `src/core/sound/level.ts`, `level.test.ts`; `src/playback/player/channels.test.ts`; `src/ui/LevelSlider.svelte`, `LevelSlider.test.ts`; `src/ui/App-levels.test.ts`.
- Modify: `src/core/sound/index.ts`; `src/playback/player/{channels,player,index}.ts`; `src/state/parts/{parts,index}.ts`; `src/state/session/{session,index}.ts`; `src/state/saved/parse-parts.ts`; `src/ui/{studio.svelte,conductor.svelte,actions,part-copy}.ts`, `PartSheet.svelte`; `scripts/lint/magic-numbers.ts`, `tests/lint/rows-numbers.ts` and `AGENTS.md` rule 9 (the constructor `level`).
- Test: also `player.test.ts`, `parts.test.ts`, `parse.test.ts` (its round trip gets levels that are not the default), `session.test.ts`, `session-undo.test.ts`, `parse-parts.test.ts`, `studio.test.ts`, `conductor.test.ts`, `PartSheet.test.ts`.

**Interfaces:**
- Consumes: `SoundEngine.setGain`, `Channel` (Task 1); `PartSheet`'s shared top (Task 2).
- Produces:
  - From `$core/sound`: `type Level = Brand<number, 'Level'>`; `level(n: number): Level`, which throws a `RangeError` for anything but a multiple of 5 from 0 to 100, so that a saved level always has a place on the slider; `isLevel(value: unknown): value is Level`; `SILENT_LEVEL = level(0)`, `FULL_LEVEL = level(100)`, `LEVEL_STEP = 5`.
  - In `channels.ts`: `levelGain(level: Level): number`, the level as a fraction, squared.
  - `Player.setLevel(part: Part, level: Level): void`
  - `Parts.levels: Readonly<Record<Part, Level>>`, beside `chords` and `arp`; `setLevel(session: Session, part: Part, level: Level): Session`; `Studio.setLevel(part: Part, level: Level): boolean`.
  - `Conductor.levelChanged(part: Part): void`; `Actions.changeLevel(part: Part, level: Level): void`.
  - `LevelSlider.svelte` with props `{ level: Level; onchange: (level: Level) => void }`; `LEVEL_LABEL = 'Level'` and `LEVEL_HINT` in `part-copy.ts`.

- [x] **Step 1: Write the failing tests.**
  - `level.test.ts`: 0, 55 and 100 are levels; -5, 105, 57, 1.5, `NaN` and `'50'` are not, and `level` throws for the numbers among them.
  - `channels.test.ts`: the gain of 100 is 1, of 50 is 0.25, of 0 is 0.
  - `player.test.ts`: `setLevel sets its part's gain alone and hands over no note`, while playing: `gainOf('arp')` is 0.25 after a level of 50, `gainOf('chords')` and `gainOf('preview')` are 1, and `engine.played` has not grown and nothing was released.
  - `session.test.ts`: a new level changes `parts.levels` and leaves `parts.chords` and `parts.arp` the same objects; the same level returns the same session. `session-undo.test.ts`: `startAgain` with only a level changed still starts again, sets it to full, and `undo` brings it back; a level changed after that drops the undo point.
  - `parse-parts.test.ts`: levels are kept; `-5`, `105`, `57`, `'50'` and a missing one become 100, each on its own; a record without `levels` gives all 100.
  - `studio.test.ts`: `a level leaves the sequence the same object` (`toBe`) and is saved.
  - `conductor.test.ts`: `Play sets every level before the first note`: with levels changed while no audio is connected, the gains are set by the time `play` is called; `a rig connected after one was dropped gets the levels`; `a level changed while playing reaches the engine at once, without a new sequence` (spy on `setSequence`).
  - `LevelSlider.test.ts`: a `slider` named `Level` from 0 to 100 in steps of 5, showing `80%` and with `aria-valuetext` `80%`, its hint under it; it calls back while it moves, not only when let go; ArrowLeft goes down by 5.
  - `PartSheet.test.ts`: Level stands under the purpose in both parts, stays in use while the part is off, and changes its own part.
  - `App-levels.test.ts`: `a silent part is still drawn, lit and listed`: with the arpeggiator at 0 its lane, the lit keyboard and Notes to copy are as at 100. `with one sound for both parts, a silent arpeggio leaves every chord note playing`: the notes on the channel `chords` are the ones played with the arpeggiator off. `a tapped chord is heard with the chord part silent`: `gainOf('preview')` is 1. `the levels are kept for the next visit`.
- [x] **Step 2: Run** `npx vitest run src/core/sound src/playback src/state src/ui tests/lint`; the new ones fail.
- [x] **Step 3: Implement.**
  - `levels` sits beside the parts' settings, not in them, so that dragging the slider rebuilds nothing. For that, `Studio` reads `parts.chords` and `parts.arp` through a `$derived` of its own each, and `voicings`, `arrange` and the chosen sounds read those: an unchanged object stops there.
  - `startAgain`'s check for changed parts includes `levels`.
  - `Conductor` sets every part's level just before `player.play`, which covers a new rig, and one part's in `levelChanged` when there is a rig.
  - Add `level` to the lint rule's constructors, with a passing row (a const) and a failing one (passed on), like `position`'s.
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`; all pass.
- [x] **Step 5: Commit** `Give each part a level`.

### Task 5: The flows in every browser, heard

The engine is outside the coverage rules because it needs real audio, so this task listens to it.

**Files:**
- Create: `tests/e2e/switches-and-levels.test.ts`.
- Modify: `tests/e2e/helpers.ts`; `README.md` (what you can try now: any part on or off from its lane or sheet, and a level for each).

**Interfaces:**
- Produces, in `helpers.ts`:
  - `listen(page: Page): Promise<void>`, called before `page.goto`: an init script that wraps `AudioNode.prototype.connect`, so that whatever connects to `context.destination` goes through one `AnalyserNode` (`fftSize` 32768) first.
  - `peak(page: Page): Promise<number>`: the largest absolute sample the analyser holds, about the last 0.7 s.

- [ ] **Step 1: Write the tests,** each over a saved loop in the electric piano with the Rhythm `Pulse`, polling `peak` instead of waiting a fixed time.
  - `a level is heard at once, and silent is silent`: playing the chord part alone, `peak` is above 0.1; with Level at 0 (the slider's Home key) it falls to 0; at 100 (End) it is above 0.1 again.
  - `one part silent leaves the other, in one sound`: both parts in Electric piano; with the arpeggiator at 0 the peak stays above 0.1, and with the chord part at 0 too it falls to 0.
  - `a tapped chord is heard with every part off`: all off, playing: `peak` falls to 0; tap a chord button: above 0.1.
  - `switches parts from their lanes and keeps them`: tap both dots, see the all-off line and Stop still showing, set the arpeggiator's level to 50, reload, and find the switches and the level as they were.
  - `fits a narrow phone with every part off`: at `NARROW`, `horizontalOverflow` is at most 0 and `expectTouchTargets` passes, with nothing open and with each part's sheet open.
- [ ] **Step 2: Run** `npx playwright test switches-and-levels --trace off`; all pass in the six projects. Check that the first two fail with `setGain`'s body removed, then put it back.
- [ ] **Step 3: Listen:** drag Level up and down over a held Soft pad chord, on a phone and on a computer; there are no clicks. If no one can listen, say so in the pull request.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`; all pass.
- [ ] **Step 5: Commit** `Test part switches and levels in every browser`.
