# R4: Sound Shaping Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** Each part can be made shorter, softer or longer-ringing with one tap, or shaped by hand with attack, decay, sustain and release.

**Architecture:** A shape is state beside the levels, and like a level it never touches the sequence. The player turns each part's shape and the note's sound into an envelope and puts it on the note; the engine plays what the note says. `core` owns the shapes, so every engine and the sliders share one table.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Tone.js (engine only), Vitest in Chromium, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-21-ui-redesign.md`, section 8.2, with 6.5, 6.6 and 11, and `docs/adr/0032-notes-carry-their-envelope.md`. Read both.

**Branch:** its own branch from `main`, one pull request, merged with a merge commit.

**Before starting:**
- The New idea dice (`docs/plans/2026-12-27-new-idea-dice.md`) are merged. This plan builds on `Player.replace`, `run.ts`, `LoopSwap`, `applyIdea`, the `UndoPoint` that holds `Partial<Parts>`, and `SoundInfo.family`. Where what was built differs from that plan, keep to what was built.
- The owner has accepted ADR 0032; its status says so in a commit before Task 1.
- The owner has tried the shapes in the [listening page](https://claude.ai/artifact/GyxXtHeU6aGYTeQvUs9C69). Values they change there replace those of Task 1.

## Readings of the spec

- **Named shapes adjust the sound's own envelope,** so each keeps what makes the sound itself: a pad with a long tail still fades in. They always differ from Natural, for every sound.
- **Custom holds absolute values.** It stays the same when the part's sound changes; the named shapes follow the new sound.
- **Tapping Custom changes nothing you hear:** it takes the values of the shape before it and shows the sliders. That is how a slider "starts from a named shape". Tapping a named shape hides the sliders and drops the custom values. Both are saved changes like any other, so they take an idea's Undo away.
- **A shape is heard from the part's next note.** A chord held for a bar takes it at the next strike (ADR 0032).
- **Tapped chords and Hear** use the chord part's shape, also with that part off.
- **The dice:** a part an idea uses gets Natural, as any setting its recipe leaves out gets its default (dice spec, section 3); a part left off keeps its shape. Undo brings the shapes back, and a changed shape takes an idea's Undo away, as a changed setting does. Only levels are exempt there. Roll chords and the parts' own dice leave the shape alone.
- **Shape works while the part is off,** like Level and Sound: it sits outside the disabled fieldset, straight after Sound.
- **Soft with a very fast arpeggio is quiet,** since the notes end before they are at full loudness: about a quarter at 1/32 and 200 BPM. That is what a slow attack does, and Attack is there to change it.

## Global Constraints

- Copy, exactly: names `Natural`, `Short`, `Soft`, `Long tail`, `Custom`; `Shape: how each note starts and fades.`; `Attack: how fast the note starts.`; `Decay: how fast it drops to the held level.`; `Sustain: how loud it stays while held.`; `Release: how long it rings after it ends.`
- Natural sounds as it does on `main`: same envelope, same tails.
- A shape changes no event and builds no new sequence.
- `SAVE_VERSION` stays 1; a saved state without shapes loads with Natural for every part.
- Every control is at least 44 by 44 px. Colours are theme tokens (ADR 0026). No magic numbers (ADR 0023). ESLint's limits hold: `player.ts`, `studio.svelte.ts`, `conductor.svelte.ts` and `actions.ts` are near the file limit, so new code goes beside them where it can. `studio.svelte.ts` had 245 counted lines of 250 before the dice: if `setShape` does not fit, move a plain helper out, as the dice plan did with `walkingPitches`.

## Review Focus

1. **Long tail on a dense loop on a phone:** no stutter, as the voices stay bounded. Tasks 3 and 7.
2. **A new idea while the old loop still sounds, or waits for a sound:** the old notes keep the old shapes to the end. Tasks 2 and 5.
3. **Dragging a slider while a loop plays:** no click, no note struck twice, nothing arranged again. Tasks 2 and 5.
4. **The arrow keys on a slider at the fast end,** where a step is a fraction of a millisecond: every press moves it. Task 6.
5. **A saved shape that is damaged or out of range:** Natural, and the rest of the state loads. Task 4.

---

### Task 1: Envelopes and shapes

**Files:**
- Create: `src/core/sound/shape.ts`, `src/core/sound/shape.test.ts`
- Modify: `src/core/sound/{sound,index}.ts`, `src/playback/synth-catalogue/{catalogue,catalogue.test}.ts`, `src/playback/fake-engine/doubles.ts`, every test and fixture that writes out a `SoundInfo` (`git grep -l downloadBytes src`), `AGENTS.md`

**Interfaces, produced by `$core/sound`:**
```ts
/** How loud a note is over its life. */
export interface Envelope {
  readonly attack: Seconds;
  readonly decay: Seconds;
  /** The held level, from 0 to 1 of the peak. */
  readonly sustain: number;
  readonly release: Seconds;
}
export const NAMED_SHAPES = ['natural', 'short', 'soft', 'long-tail'] as const;
export type NamedShape = (typeof NAMED_SHAPES)[number];
/** A named shape, or an envelope of the user's own. */
export type Shape = NamedShape | Envelope;
export const DEFAULT_SHAPE: NamedShape;                       // 'natural'
/** What each value of a custom envelope may be. */
export const ENVELOPE_RANGES: Readonly<Record<keyof Envelope, { readonly low: number; readonly high: number }>>;
export function isEnvelope(value: unknown): value is Envelope; // four finite numbers, each in range
export function sameShape(a: Shape, b: Shape): boolean;        // envelopes by value
/** Held within ENVELOPE_RANGES, whatever the sound's own envelope. */
export function envelopeOf(shape: Shape, own: Envelope): Envelope;
// SoundInfo gains
/** How the sound was made to start and fade (ADR 0032). */
readonly envelope: Envelope;
```

| Shape | Attack | Decay | Sustain | Release |
|---|---|---|---|---|
| Natural | own | own | own | own |
| Short | own, at most 0.005 | own, at most 0.15 | 0 | own, at most 0.08 |
| Soft | own + 0.15 | own | own | own + 0.5 |
| Long tail | own | own + 0.8 | own | own + 1.5 |

| Range | Low | High |
|---|---|---|
| Attack | 0.001 | 2 |
| Decay | 0.02 | 3 |
| Sustain | 0 | 1 |
| Release | 0.02 | 3 |

- The sounds' own envelopes (attack, decay, sustain, release) are those of `voices.ts` today: electric piano 0.005, 0.8, 0.35, 1.2; soft pad 0.6, 0.4, 0.35, 1.5; pluck 0.002, 0.25, 0, 0.15; round bass 0.008, 0.4, 0.5, 0.12. `synthSound` takes the envelope. The three test sounds get one that differs from each of these; `TEST_SOUND_2`'s differs from `TEST_SOUND`'s.
- `core/sound` importing `$core/time` for `Seconds` must make no cycle: `core/time` imports no sound today.
- `AGENTS.md`, layer rule: the catalogue's list gains `envelope` and ADR 0032. Rule 9: values only one engine needs are now `(envelopes of brightness, tuning)`, and a sound's own envelope is in the catalogue (ADR 0032).

- [x] **Step 1: Write the failing tests.** `shape.test.ts`: the first table for a pad-like and a pluck-like envelope, written out as numbers; a custom envelope comes back as it is; a sound's own attack of 0 or release of 2.5 s gives, in every shape, an envelope that `isEnvelope` accepts; `isEnvelope` takes both ends of each range and refuses a value past either, `NaN`, a string, a missing field, null; `sameShape` for equal and different envelopes and names. `catalogue.test.ts`: the four envelopes above; for every sound, every named shape gives an envelope inside the ranges, and any two named shapes differ.
- [x] **Step 2: Run** `npx vitest run --project unit src/core/sound src/playback/synth-catalogue`; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Describe how a sound starts and fades`.

### Task 2: The player shapes the notes

**Files:**
- Create: `src/playback/player/shapes.ts`, `src/playback/player/player-shapes.test.ts`
- Modify: `src/playback/player/{engine,handover,run,player,index}.ts`, `src/playback/player/handover.test.ts`, `src/ui/{conductor.svelte,loop-swap}.ts` (the calls whose signature changes), `src/ui/sound-loops-fixtures.ts` (its `SoundNote`s get their sound's own envelope), and every test that writes out a `SoundNote` or calls `preview` or `replace` (`git grep -lE "articulation: |\.preview\(|\.replace\(" src`; `player.test.ts` and the dice's `player-replace*.test.ts` among them)

**Interfaces, produced by `$playback/player`:**
```ts
// SoundNote gains
/** How the note starts and fades; it keeps it to its end (ADR 0032). */
readonly envelope: Envelope;

// shapes.ts
export type Shapes = Readonly<Record<Part, Shape>>;
/** The envelope an event is played with in this shape, by the sound it names. */
export function envelopeFor(sounds: readonly SoundInfo[], event: NoteEvent, shape: Shape): Envelope;

// Player
/** Each part's shape, for the notes handed over from now on; playing or stopped. Natural until set. */
setShapes(shapes: Shapes): void;
preview(sequence: Sequence, tempo: Bpm, shape: Shape): PlayOutcome;
replace(sequence: Sequence, tempo: Bpm, shapes: Shapes): void;
```
- `Loop` in `handover.ts` gains `envelopeOf: (event: NoteEvent) => Envelope`, which `stepNotes` and `joiningNotes` use, and `toNote`'s first argument gains `envelope`. The run's `envelopeOf` reads the player's current shapes, so `setShapes` changes one field and hands nothing over again.
- `replace` sets its shapes only after the rest of the old loop's step is handed over. The notes in `tail` and `joined` are finished `SoundNote`s, so a second hand-over keeps their envelopes with no further work.
- The conductor passes `'natural'` and Natural shapes until Task 5.

- [x] **Step 1: Write the failing tests** in `player-shapes.test.ts`, against the fake engine:
  - with nothing set, every note has its sound's own envelope, two parts in two sounds each their own;
  - `setShapes` before `play`: each part's notes have its shape, two parts in one sound included;
  - `setShapes` in the middle of a held chord: no note is cancelled, released or struck again (`struck` before the call is unchanged), and the notes of the next tick have the new shape;
  - `setSequence` with another sound for a part: Natural gives the new sound's envelope, a custom one stays;
  - `setTempo` after `setShapes`: what is struck again has the new shape;
  - `replace` in the middle of a step, with a note of the old loop between the call and the next step: that note keeps the old envelope, also after a second `replace` and a `setSequence` before the step, and the new loop's first notes have the new one;
  - `preview` uses the shape given, whatever `setShapes` said, and leaves the loop's alone.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.** Existing expectations change only by the added envelope.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Hand each note its envelope`.

### Task 3: The engine plays the envelope

**Files:**
- Modify: `src/playback/synth-sounds/{engine,voices}.ts`, `src/ui/sound-output.test.ts`, `src/ui/sound-loops-fixtures.ts`, `eslint.config.js`, `tests/lint/rows-groups.ts`, `AGENTS.md`
- Create: `src/ui/sound-shapes.test.ts`, `src/ui/sound-render-fixtures.ts` (the helpers of `sound-output.test.ts` that both need; it makes no context itself, but takes one or a function that makes one)

**Interfaces:**
```ts
// Voice
attack(note: { readonly frequency: number; readonly time: number; readonly gain: number; readonly envelope: Envelope }): void;
/** Ends the note at `time`; a `fade` in seconds takes the place of its release. */
release(time: number, fade?: number): void;
```
- `attack` sets the four values on `instrument.envelope`, the envelope of loudness, before `triggerAttack`. Tone reads them when it is triggered, so a voice used again takes the next note's. The FM voices' `modulationEnvelope` and the bass's `filterEnvelope` stay as they are.
- The voices no longer set an `envelope` of their own, and `VoiceFactory.releaseSeconds` goes: the time a voice stays out is the note's release.
- **The takeover (ADR 0032)** concerns an active note of the same channel, sound and pitch as a new one, whose envelope's release is longer than the sound's own. The fade is the new note's attack, held between 0.1 and 0.4 seconds.
  - *Ended before the new note starts, and still ringing then:* it is released again at the new start with the fade. One that would be silent sooner anyway is left alone.
  - *Still held when the new note starts:* the ledger already releases it there. That release uses the fade too. This is a chord tapped again quickly.
  - *Once a note has a fade, it keeps it:* every later release of that note (Stop, an edit) uses the fade for the envelope and for the timer that takes the voice back. Tone stops the oscillator at the end of the first fade and ignores a later stop, so the note's own release would be cut off with a click. Whether a release counts as long is always judged by the note's envelope, never by its fade.
  - A later cancel of the new note does not bring the tail back, as in `NoteLedger.cancelFrom`.
- The first case was tried as throwaway code with all four sounds: a tail is silent 0.2 seconds after the new strike, with no click. The reviewer of this plan measured the click of the third case, and none with the fade kept. The patch, `sound-shaping/demo/source/prototype.patch` in the project files, has only the first case; do not copy it.
- **Lint:** `eslint.config.js` allows `new OfflineAudioContext` in `src/ui/sound-output.test.ts` alone. `src/ui/sound-shapes.test.ts` joins it by exact path (ADR 0032), with rows showing that it passes and that a file beside it, `sound-render-fixtures.ts` included, does not. `AGENTS.md` names both files where it names the one.
- `AGENTS.md`: the engine rule says that a note has its own envelope too, and that a repeated pitch takes over a long tail (ADR 0032); the testing section names `src/ui/sound-shapes.test.ts` and what it measures.

- [x] **Step 1: Write the failing tests** in `sound-shapes.test.ts`, for every sound, with fake timers as in `sound-output.test.ts`:
  - every envelope is written out whole, as attack, decay, sustain, release, since the sounds' own values would change the result;
  - 0.01, 0.15, 0, 0.08: a note of 0.5 s is under a thousandth of its peak at 0.5 s; with sustain 1 it is over half its peak there;
  - 0.4, 1, 0.5, 0.1: the loudest sample of the first 0.1 s is under a third of the note's peak;
  - 0.01, 1, 0.5, 3: a note of 0.3 s is still over a hundredth of its peak 0.4 s after its end;
  - **the takeover:** that note, then one of the same pitch and envelope at velocity 0, once 0.2 s after its end and once 0.1 s before it: silent (under 0.001) from 0.2 s after the second one starts. With another pitch, or in another channel, it still rings then. With the sound's own release it is, sample by sample, as without the second note;
  - **a release after a takeover:** that note ending at 0.4 s, a second one at 0.42 s, then at 0.38 s (the context suspended there) `cancelFrom` and `releaseAll`: silent 0.2 s later, and no jump between two samples in the fade larger than the largest one while the note was held;
  - a voice used again after a long, slow envelope sounds like a new one in Natural, to within 0.001 (the reuse test's way);
  - the voices are bounded: at 1/32 and 200 BPM, with release 3 s, the loop played by a real `Player` over an `OfflineAudioContext` suspended every 25 ms, timers advanced along, for 4 s, never has more than 60 electric piano voices out at once. Count them by spying on `VoiceStock.prototype.take` and `giveBack`, not by what is built, which includes the spares and replacements for worn voices. The reviewer measured 51, and 90 in Natural, so the test fails without the takeover. It takes about 4 s: give it `RENDER_TIMEOUT_MS`.
- [x] **Step 2: In `sound-output.test.ts`,** the notes get their sound's own envelope, and `no loop goes past full scale` runs three more: the default sounds, Electric piano at 1/32 and Soft pad at 1/32, each with attack 0.001, decay 3, sustain 1 and release 3 for every note. Soft pad at 1/32 was the loudest of all the loops when measured, at 0.92, and the test allows 0.95. Everything there today passes unchanged.
- [x] **Step 3: Run** both files; the new tests fail. **Step 4: Implement.**
- [x] **Step 5: Run** `npm run fix && npm run check`. **Commit** `Play every note with its own envelope`.

### Task 4: Shapes in the state

**Files:**
- Modify: `src/state/parts/{parts,index}.ts`, `src/state/saved/parse-parts.ts`, `src/state/session/{session,idea,index}.ts`
- Test: `src/state/saved/parse-shapes.test.ts`, `src/state/session/session-shapes.test.ts` (create both: `parse-parts.test.ts` and `session-undo.test.ts` are within seven lines of the file limit)

**Interfaces, produced:**
```ts
// Parts gains, with DEFAULT_SHAPE for every part in DEFAULT_PARTS
/** Beside the settings, like the levels: a shape changes no note, so nothing is arranged again. */
readonly shapes: Readonly<Record<Part, Shape>>;
// $state/session
export function setShape(session: Session, part: Part, shape: Shape): Session; // the same session when sameShape
```
- `parseParts` keeps a named shape or one that `isEnvelope` accepts, copying only its four fields; anything else is Natural, for that part alone.
- `applyIdea` sets Natural for each part the idea uses and keeps the others' shapes; its Undo point holds `shapes` too. The rule that a change drops a point holding its key then covers `setShape`, and `startAgain` compares and resets the shapes.

- [x] **Step 1: Write the failing tests:**
  - an old saved state loads with Natural; each name and a custom envelope survive saving and loading; an unknown name, an attack of 5, a missing release, an array: Natural for that part, the others kept;
  - `setShape` with an equal envelope returns the same session;
  - an idea sets Natural on the parts it uses and keeps the shape of one left off; applied twice it returns the same session, and with one shape changed in between it applies; Undo gives back every shape; Custom taken from Natural, with equal values, drops an idea's Undo too;
  - `setShape` drops the Undo of an idea and of Start again, and keeps that of Roll chords, Clear and a preset with the switch off;
  - Start again with only a shape changed resets it, and Undo brings it back.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Save a shape for each part`.

### Task 5: A shape reaches the player

**Files:**
- Modify: `src/ui/{studio.svelte,actions,conductor.svelte,loop-swap,reveal.svelte}.ts`
- Test: `src/ui/conductor-shapes.test.ts` (create), `src/ui/{actions,reveal}.test.ts`

**Interfaces:**
```ts
// Studio
setShape(part: Part, shape: Shape): boolean;
// Actions
changeShape: (part: Part, shape: Shape) => void;
// Conductor
/** A shape needs no new sequence: the part's next notes have it. */
shapesChanged(): void;
```
- The player gets the shapes where it gets the levels, before each `play`; in `shapesChanged`; and in each `replace`. While a replacement is pending, `shapesChanged` does not reach the player, as `tempoChanged` does not: the shapes go with the `replace`.
- Every preview, tapped, inserted or paired, gets `studio.parts.shapes.chords`, read when it is asked for, as its notes are.
- The stage's line after an idea or a preset goes when a shape changes, as for any setting: its helper in `reveal.svelte.ts` compares `parts.shapes` with the three parts.

- [x] **Step 1: Write the failing tests** with the fake rig: a shape set before the first Play, and before audio connects anew, holds from the first note; one changed while playing calls `setShapes` once and never `setSequence`, and `studio.sequence` is the same object; a tapped chord, an inserted one and a pair have the chord part's shape, with that part off too; an idea waiting for a sound leaves the old loop its shapes, and one `replace` brings the new; a shape changed meanwhile goes with it; Undo of the idea replaces with the old shapes; the line goes on a shape and stays on a level.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Tell the player each part's shape`.

### Task 6: The Shape control

**Files:**
- Create: `src/ui/ShapeField.svelte`, `src/ui/EnvelopeSlider.svelte`, `src/ui/shape-copy.ts`, `src/ui/shape-scale.ts`, `src/ui/{ShapeField,shape-copy,shape-scale}.test.ts`
- Modify: `src/ui/PartSheet.svelte`, `src/ui/PartSheet.test.ts`

**Interfaces:**
```ts
// ShapeField props
shape: Shape; own: Envelope; onchange: (shape: Shape) => void;   // own: the envelope of the part's sound
// EnvelopeSlider props
field: keyof Envelope; value: number; onchange: (value: number) => void;
// shape-scale.ts: a slider goes from 0 to 100 in whole steps
export const SLIDER_END = 100;
export function valueAt(field: keyof Envelope, place: number): number;
export function placeOf(field: keyof Envelope, value: number): number;
// shape-copy.ts
export const SHAPE_LABEL = 'Shape';
export const SHAPE_HINT: string; export const SHAPE_NAMES: Readonly<Record<NamedShape | 'custom', string>>;
export const ENVELOPE_LABELS: Readonly<Record<keyof Envelope, string>>; export const ENVELOPE_HINTS: …;
export function envelopeValue(field: keyof Envelope, value: number): string; // `5.0 ms`, `250 ms`, `1.2 s`, `35%`
```
- Times are on a logarithmic scale, `low × (high ÷ low)^(place ÷ 100)`, since a few milliseconds matter at one end and tenths of a second at the other; sustain is even. `valueAt` does not round, or neighbouring places at the fast end would give one value and the arrow keys would stick. Only the text rounds: a tenth of a millisecond below 10 ms, so that each press of an arrow key shows, whole milliseconds below a second, and a tenth of a second from there.
- `ShapeField` is a `ToggleGroup` with the five names, the hint, then with Custom the four sliders in the order attack, decay, sustain, release. Custom chosen from a name gives `onchange` a copy of `envelopeOf(shape, own)`; tapped while chosen, it does nothing. A slider changes its own value only: the others keep theirs exactly, unrounded.
- `EnvelopeSlider` is built like `LevelSlider`: label, value, range input with `aria-valuetext`, hint. What the two share in markup and style moves to one component if it can without options that only one of them uses.
- In `PartSheet`, straight after the `SoundPicker` and outside the fieldset, inside the `{#key part}` block, so that a drag cannot carry over to another part.

- [x] **Step 1: Write the failing tests:**
  - scale: `placeOf(valueAt(p)) === p` for every whole place of every field; both ends give the range's ends exactly; every catalogue envelope and shape lands within 0 to 100;
  - copy: the constraint's words; `1.0 ms`, `5.0 ms`, `10 ms` (also for 9.96 ms), `999 ms`, `1.0 s`, `3.0 s`, `0%`, `35%`, and 0.9996 s reads `1.0 s`;
  - field: the buttons in order with the current one pressed; Custom from Soft on the pad hands over Soft's values for the pad and shows the four sliders; a slider moved by an arrow key at place 0 of Attack changes the value and its text; moving Release leaves the attack's 0.002 as it was; a named shape hides the sliders;
  - sheet: Shape comes after Sound, for all three parts, and works with the part off; switching parts shows the other part's shape; at 320 px nothing overflows, and every button and slider is at least 44 px high.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Choose a shape for each part`.

### Task 7: Browsers, phone load and README

**Files:**
- Create: `tests/e2e/sound-shapes.test.ts`
- Modify: `README.md`

- [ ] **Step 1: Browser tests,** all six projects: with a loop playing, open the arpeggio's sheet, choose Long tail, then Custom, and move Release with the keyboard; the position moves on; reload and find Custom with the same value; choose Natural and the sliders are gone; New idea, then Undo, brings a changed shape back.
- [ ] **Step 2: Measure** with a throwaway script, as section 5 of `2026-12-24-smooth-edits.md` says: chords on Pulse and an arpeggio at 1/32, both on the electric piano, at 200 BPM, for 20 seconds, in Natural and then with Custom at release 3 s; and dragging Release across its range during it. No task over 100 ms, and no more voices with the long release than in Natural. The numbers go in the pull request.
- [ ] **Step 3: README.** After the line on switching parts and levels: give each part a shape, from short and dry to a long tail, or set attack, decay, sustain and release yourself.
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e`; all pass. **Commit** `Test the shapes in every browser`.

**Before merging:** the owner plays a loop on a phone with Long tail on the chords and the arpeggio, and hears no crackling; and moves Release slowly up from Natural on a fast arpeggio, to judge the step that ADR 0032 describes.
