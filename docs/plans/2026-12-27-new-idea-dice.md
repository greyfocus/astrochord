# New Idea Dice Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** One tap gives a whole loop whose chords, tempo, rhythms, voicing and sounds suit each other, presets sound like their style, and one Undo brings back what was replaced.

**Architecture:** A new module, `core/ideas`, holds the recipes as data and turns one into an `Idea`: plain values with nothing left open. `state/session` applies an idea to the saved state in one transition, with an Undo point that says which settings it holds. The player gets one call that starts another loop at another tempo at the next step, and the conductor uses it for ideas, presets in their style and their Undo.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-25-new-idea-dice.md` and `docs/adr/0030-sounds-belong-to-a-family.md`. Read both.

**Branch:** `claude/project-thread-tg26mx` (the only branch this cloud environment may push), one pull request, merged with a merge commit.

## Global Constraints

- Names, hints and lines are word for word as the spec gives them. New copy goes in `src/ui/idea-copy.ts`.
- `randomProgression`, behind Roll chords, gives the progressions it gives on `main` for the same random numbers.
- Saved sessions load unchanged, and nothing new is saved.
- The sound engine's interface does not change.
- Levels are never set by an idea, a preset or their Undo.
- `studio.svelte.ts` (245 counted lines of 250), `player.ts` (220), `actions.ts` (212) and `conductor.svelte.ts` (202) are near the file limit: put new code beside them, as each task says.
- [More ways to play chords](2026-12-26-more-ways-to-play-chords.md) is on `main`, and gave `ChordPartSettings` a `strum` and a `seed`. An idea sets them by spreading `DEFAULT_PARTS.chords`, never by naming them. No recipe uses the new rhythms or Strum: the spec's table does not, and adding them is a later change to it.

## Review Focus

1. **Editing the tempo, the meter or a part while a new idea waits for a sound:** the old loop keeps its own tempo, and then the edited idea starts, once, from its first bar. Task 6.
2. **Stop, then Play, while a new idea waits:** the loop does not start over a moment after it began. Task 6.
3. **New idea tapped several times within a step while playing:** only the last one is heard, nothing hangs, and nothing is struck twice. Task 5.
4. **A tapped chord or a pair still waiting for its sound when New idea is tapped:** it is not struck over the new loop and does not stop it, also when its sound fails. Task 6.
5. **New idea with a part's saved sound missing from the catalogue:** a part the idea uses gets a sound that exists, and one it leaves off keeps its settings. Task 4.

---

### Task 1: Families of sounds

**Files:**
- Modify: `src/core/sound/{sound,index}.ts`, `src/playback/synth-catalogue/catalogue.ts`, `src/playback/fake-engine/doubles.ts`, every test and fixture that writes out a `SoundInfo` (`git grep -l downloadBytes src`), `AGENTS.md`
- Test: `src/playback/synth-catalogue/catalogue.test.ts`

**Interfaces, produced by `$core/sound`:**
```ts
/** What a sound is good at; it restricts nothing (ADR 0030). */
export type SoundFamily = 'keys' | 'pad' | 'pluck' | 'bass';
// SoundInfo gains
readonly family: SoundFamily;
```
- Electric piano is `keys`, Soft pad `pad`, Pluck `pluck`, Round bass `bass`. `synthSound` takes the family. `TEST_SOUND` is `keys`, `TEST_SOUND_2` `pluck`, `TEST_BASS` `bass`.
- `AGENTS.md`, layer rule: the catalogue of `SoundInfo` holds `(family, range, articulations, pedal, download size, credit, character, ADR 0025, 0030; …)`.

- [x] **Step 1: Write the failing test:** the four synth sounds have the families above.
- [x] **Step 2: Run** `npx vitest run --project unit src/playback/synth-catalogue`; it fails. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Give every sound a family`.

### Task 2: Loops for ideas

**Files:**
- Create: `src/core/harmony/loops.ts`, `src/core/harmony/loops.test.ts`
- Modify: `src/core/harmony/{dice,index}.ts`, `src/core/harmony/dice.test.ts`

**Interfaces, produced by `$core/harmony`:**
```ts
export type LoopLength = 2 | 4 | 8;
export const FOUR_CHORDS = 4;
export const EIGHT_CHORDS = 8;
/** A loop by the rules of the New idea dice, spec section 4. Throws a RangeError when the key and kind have no such loop. */
export function ideaLoop(key: Key, kind: ChordKind, length: LoopLength, random: Random): readonly ChordRef[];
```
- **No drawing over and over:** list every loop that keeps the rules, each with the chance today's dice would give it, and draw one with `weightedPick`. The chance is the product over its steps of (the group's weight among the groups with a chord) × (one over that group's chords). `GROUP_WEIGHTS` moves to where both files can import it. A step's choices leave out the home chord and diminished triads before the weights are taken, and the last step's are only those whose move to the home chord is `strong`.
- **Eight chords:** for each four, each other last chord that may follow the third chord and leads home, by the same weights with the first last chord left out.
- **Two chords:** the scale's own chords whose move to the home chord is `strong`, each equally likely.
- **The scale's note,** in semitones above the home note: Dorian 9, Mixolydian 10, Lydian 6, Phrygian 1.
- **Starting elsewhere:** four chords only, after the loop is drawn: one time in three, at one of the other three chords, each equally likely.
- Classify each pair of chords once per call. Tried as throwaway code: it lists 35 to 1,446 loops of four or eight chords for the recipes' scales, the same in every key, no loop has more than 15% of the chance, and the slowest call took 10 ms on this machine, its first run. Build only the drawn loop, not an array for each of the 1,446.

- [x] **Step 1: Pin Roll chords:** in `dice.test.ts`, `randomProgression` for seeds 1 to 5 in C major triads, A minor sevenths and D Dorian triads equals the progressions written out from `main`. It passes before and after.
- [x] **Step 2: Write the failing tests,** seeds 0 to 199 in every key, for each scale, kind and length that a recipe allows (spec section 3; write them out as rows, split with `it.each`):
  - the length asked for; no diminished triad; at most one borrowed chord in each group of four;
  - in the four modes, a chord besides the home chord that is the scale's own and has the note above;
  - four chords, turned back to begin at the home chord: each move has a group, the last one leads home, and the home chord comes once;
  - eight chords: the first is the home chord, chords 5 to 7 are 1 to 3, chords 4 and 8 differ, and both lead home;
  - two chords: the home chord, then an own chord that leads home; Phrygian triads give ♭II and ♭vii and nothing else;
  - over 3,000 seeds in C major, between 30% and 37% of four-chord loops start away from the home chord;
  - the same seed gives the same loop.
- [x] **Step 3: Run** them; they fail. **Step 4: Implement.**
- [x] **Step 5: Run** `npm run fix && npm run check`. **Commit** `Draw loops by the new idea's rules`.

### Task 3: Recipes and ideas

**Files:**
- Create: `src/core/ideas/{types,recipes,sounds,idea,index}.ts`, `src/core/ideas/{recipes,idea,arranged}.test.ts`
- Modify: `src/core/random/{random,index}.ts`, `src/state/parts/rolls.ts`

**Interfaces, produced:**
```ts
// $core/random: moved from the arithmetic in rollSeed, which keeps its behaviour
export function randomSeed(random: Random): number;

// $core/ideas, types.ts
/** The values of a table cell: one is drawn, or the first taken. */
export type OneOf<T> = readonly [T, ...T[]];
export type RecipeId = 'bright-pop' | 'slow-ballad' | 'driving-rock' | 'slow-six-eight'
  | 'walking-trio' | 'jazz-waltz' | 'slow-groove' | 'warm-pads' | 'late-night-keys'
  | 'drifting-notes' | 'dance-arpeggio' | 'club-stabs';
export interface Recipe {
  readonly id: RecipeId;
  readonly name: string;                   // as in the spec: `Slow ballad`
  readonly style: PresetStyle;
  readonly meter: Meter;
  readonly tempo: { readonly low: Bpm; readonly high: Bpm };  // both even
  readonly scales: OneOf<ScaleName>;
  readonly chordKind: ChordKind;
  readonly lengths: OneOf<LoopLength>;
  readonly chords: { readonly patterns: OneOf<PatternId>; readonly voicings: OneOf<VoicingStyle>; readonly family: SoundFamily };
  /** Null leaves the part off. Settings left out are the defaults. */
  readonly arp: { readonly modes: OneOf<ArpMode>; readonly settings: Partial<Omit<ArpSettings, 'mode'>>; readonly family: SoundFamily } | null;
  readonly bass: { readonly patterns: OneOf<BassPattern>; readonly rhythms: OneOf<BassRhythm>; readonly family: SoundFamily } | null;
}
/** A sound is null for the part's default. */
export interface Idea {
  readonly recipe: Recipe;
  readonly tonic: PitchClass;
  readonly scale: ScaleName;
  readonly meter: Meter;
  readonly tempo: Bpm;
  readonly chordKind: ChordKind;
  readonly progression: readonly ChordRef[];
  readonly chords: { readonly pattern: PatternId; readonly voicing: VoicingStyle; readonly voiceLeading: true; readonly sound: SoundId | null };
  readonly arp: (ArpSettings & { readonly sound: SoundId | null; readonly seed: number }) | null;
  readonly bass: (BassSettings & { readonly sound: SoundId | null; readonly seed: number }) | null;
}
/** What the last idea was, for the next to differ from. */
export type LastIdea = { readonly recipe: RecipeId; readonly pattern: PatternId };

// recipes.ts
export const RECIPES: readonly Recipe[];   // the spec's order
/** Each style's main recipe, and the tempo a preset plays it at. */
export const MAIN_RECIPES: Readonly<Record<PresetStyle, { readonly recipe: RecipeId; readonly tempo: Bpm }>>;

// idea.ts
export interface IdeaDice {
  readonly random: Random;
  readonly last: LastIdea | null;
  /** The catalogue's sounds that can play without a download, in its order. */
  readonly playable: readonly SoundInfo[];
}
export function newIdea(dice: IdeaDice): Idea;
export function styleIdea(style: PresetStyle, dice: IdeaDice): Idea;
/** The preset in its style's main recipe, with nothing drawn. */
export function presetIdea(preset: Preset, tonic: PitchClass, playable: readonly SoundInfo[]): Idea;
```
- `newIdea` leaves out recipes of the last one's style and those whose only pattern is the last one's; from a recipe with more patterns it draws one of the others. `styleIdea` leaves out only the last recipe.
- `presetIdea` takes chords, scale and chord kind from the preset (each preset's chords are all of one kind), the first value of every cell, the first playable sound of the family, `ARP_SEED` and `BASS_SEED`.
- Walking has a rhythm of its own, so its cell holds `DEFAULT_BASS.rhythm`. The lint allows `bpm(…)` and plain numbers as object properties, but not inside an array: the lengths 4 and 8 get names in `loops.ts`, beside `LoopLength`, exported through `$core/harmony`.

- [x] **Step 1: Write the failing tests:**
  - `recipes.test.ts`: the whole table of spec section 3, written out as rows of the test; two recipes a style; at least eight left after any recipe, by style and rhythm; the main recipes and tempos of section 5, each tempo inside its recipe's range; any two main recipes differ in at least two of chord rhythm, voicing, chord sound family, arpeggio (off, or its settings) and bass.
  - `idea.test.ts`: the same seed gives equal ideas; 2,000 ideas in a row never repeat the style or the pattern of the one before; the tempo is even and in range, and both ends come up; every scale, length, mode and home note comes up; `styleIdea` takes turns between two recipes and draws either when `last` is of another style; a recipe with two patterns, made in the test, never gives the last one (test the draw through an unexported-from-`index` function that takes the table); `presetIdea` for one preset per style equals the values of section 5 written out; Gospel gives triads in Slow groove.
  - Sounds: with two `keys` sounds playable both are drawn, and `presetIdea` takes the first; with none the sound is null.
  - `arranged.test.ts`: every recipe, in every key, scale and length it allows, is voiced and arranged without error with ranges written out as numbers (core may not import playback), and every part that is on has notes. Split with `it.each`; give it 30 seconds, as `catalogue.test.ts` does.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Write the recipes ideas are made from`.

### Task 4: Ideas and Undo in the session

**Files:**
- Create: `src/state/session/undo.ts`, `src/state/session/idea.ts`, `src/state/session/idea.test.ts`
- Modify: `src/state/session/{session,index}.ts`, `src/state/session/session-undo.test.ts`, `src/ui/{actions,studio.svelte}.ts`, `src/ui/actions.test.ts`

**Interfaces, produced by `$state/session`:**
```ts
/** What one Undo puts back; what it does not hold stays as it is. */
export interface UndoPoint {
  readonly progression: Progression;
  readonly settings: Partial<Settings>;
  readonly parts: Partial<Parts>;
}
/** Whether it puts back a part's settings, so that a download must not land on them. */
export function holdsParts(point: UndoPoint): boolean;
/** Whether it puts back a whole idea: the player then starts it anew. */
export function holdsLoop(point: UndoPoint): boolean;      // it holds a tempo
export function applyIdea(session: Session, idea: Idea): Session;
// Studio gains
applyIdea(idea: Idea): boolean;
```
- **One rule for what takes the Undo away:** a change to a setting or a part's settings drops the point if the point holds that key; the home note, scale and progression drop any point, as today. So the points are: replace and Clear `{ settings: { scale }, parts: {} }`; Start again `{ settings: { scale }, parts }` with the levels; an idea all five settings and `{ chords, arp, bass }`, without the levels. `setLevel` then keeps an idea's Undo and drops Start again's, as spec section 7 asks.
- `applyIdea`: a part the idea uses becomes `{ ...DEFAULT_PARTS[part], ...values, on: true }`; one it leaves off becomes `{ ...current, on: false }`. Levels stay. The progression is copied, as in `replaceProgression`. No chord is selected. If every value is equal already it returns the same session.
- `studio.svelte.ts` has five lines left: `walkingPitches` moves to `src/ui/bass-pitches.ts` as a plain function to make room.
- `undo` spreads the point over the current settings and parts.
- `actions.undo` uses `holdsParts`, and so does the assertion in `actions.test.ts` that `parts` is not null, which could no longer fail.

- [x] **Step 1: Write the failing tests** in `idea.test.ts`, starting from a session with every setting and part different from the idea's:
  - every value of the idea lands; an arpeggio left off keeps its settings, sound and seed with `on` false; the levels stay;
  - Undo gives back every value of section 7, `saved` equal to the one before; a level changed in between is kept;
  - a table over every setter: `setTonic`, `setScale`, `setMeter`, `setTempo`, `setChordKind`, `setChordPart`, `setArp`, `setBass`, `add`, `insert`, `remove`, `move` drop an idea's Undo; `setLevel`, `setKeyboardOpen` and `select` keep it; a setter given the current value keeps it;
  - the same table after `replaceProgression`, `clear` and `startAgain` gives what `main` gives, with `setLevel` dropping only Start again's;
  - the idea applied twice returns the same session the second time; with one part changed in between, it applies and Undo gives the change back;
  - a chord sound the catalogue lacks is replaced by the idea's, and one on a part left off stays saved.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.** `session.test.ts` passes unchanged but for the points' shape.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Let one Undo hold a whole idea`.

### Task 5: The player starts another loop

**Files:**
- Create: `src/playback/player/run.ts`, `src/playback/player/{player-replace,player-replace-random}.test.ts`
- Modify: `src/playback/player/player.ts`, `src/playback/fake-engine/{oracle,tempo-map}.ts`

**Interfaces, produced:**
```ts
// Player
/**
 * Starts `sequence` at `tempo` from its first step at the next step of the loop playing now, which
 * keeps its own time until then and is released there. Stopped, it does nothing; with no bars, or a
 * sound not loaded, it stops.
 */
replace(sequence: Sequence, tempo: Bpm): void;

// run.ts: takes `Run` from player.ts, which has no room for more
export interface Run {
  // …as today, and
  /** The notes of the loop before, cut to end where this one starts: a cancel before then hands them over again. */
  readonly tail: readonly SoundNote[];
}
export function runFrom(sequence: Sequence, timeline: Timeline, tail: readonly SoundNote[]): Run;
/** The notes of the tail still to come at `now`. */
export function tailFrom(run: Run, now: Seconds): readonly SoundNote[];

// Oracle, in fake-engine
/** From the next step on, `loop` sounds from its step 0 at `tempo`; until then the loop before it does. */
replace(time: number, loop: Sequence, tempo: Bpm): void;
```
- In order: catch up as `setSequence` does; `cancelFrom(cancelPoint(now))`; release the preview; set `nextStep` to the first step at or after now, whose time is T; hand over what is still to come in the current step, cut to end at T; release everything at T; start a run there. Without the new `nextStep`, a call exactly on a step would hand over that step of the old loop too.
- The new timeline is anchored at step 0 on T, with the new step length, and `lead` the old one's step length.
- **The tail.** Between the call and T the new run has no current step, so `handRest` gives nothing back, and any cancel there would drop the old loop's notes still to come. So `replace`, `setSequence` and `setTempo` each play `tailFrom(run, now)` straight after their `cancelFrom`, and a second `replace` before T carries it over. A review of this plan reproduced the loss with 1/32 notes; strummed notes would meet it more often.
- Until T `currentPosition` is null, as before the first note of a Play.
- `Oracle.edit` keeps the place in the loop and mutes changed parts, so it cannot say what `replace` does; and an `edit` or a new tempo before T changes the loop that waits.

- [x] **Step 1: Write the failing tests,** against the fake engine, from a loop at 96 BPM in 4/4 to one at 140 BPM in 6/8 with other sounds:
  - called in the middle of a step in bar 3: the first note of the new loop is on the next step's old time and is its step 0; every later note is at its time by the new tempo; no note of the old loop starts at or after that step, and none sounds past it; nothing is struck twice (`doubles(engine.struck)`, since a cancelled note is rightly handed over again);
  - an arpeggio note of the old loop between now and that step (1/16T) is still struck at its old time;
  - called exactly on a step, that step is the new loop's first;
  - a held chord and a bass note ring until the step and end there; the same pitch in the same sound is struck again;
  - after a gap between ticks of two bars it still starts at the next step; and when the first tick after the call comes two bars late, the new loop is where it should be, with nothing hanging;
  - a second call in the same step, with a 1/32 note of the old loop between it and T: that note is struck once, at its time, for each of `replace`, `setSequence` with another loop, `setSequence` with the same one, and `setTempo`; the loop that starts at T, from step 0, is the last one given, at the last tempo given;
  - back again half a bar later, as Undo does: the first loop starts from its first step, at its tempo;
  - stopped it does nothing; an empty sequence stops and releases; one with a sound not loaded stops.
  - `player-replace-random.test.ts`, in the way of `player-between-random.test.ts`: 200 seeds of `replace`, `setSequence` and `setTempo` at random times, often several within a step, over loops with notes between steps: at every tick what sounds is what the oracle gives, nothing is struck twice, and `stop` leaves nothing.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.** If `releaseAll` at a later time and a following `cancelFrom` do not leave the notes released, stop and tell the planner: the engine's interface stays.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Start another loop at the next step`.

### Task 6: The conductor takes an idea over

**Files:**
- Create: `src/ui/loop-swap.ts`, `src/ui/conductor-idea.test.ts`
- Modify: `src/ui/conductor.svelte.ts`

**Interfaces:**
```ts
// Conductor gains
/** The whole loop was replaced, tempo and all: it starts from its first bar once its sounds are ready. */
loopReplaced(): void;
```
- `swap`, `finishSwap`, `composeFollow`, `swapTicket` and `queuedFollow` move to a `LoopSwap` class in `loop-swap.ts`, which keeps one more thing: whether a replacement is pending. Behaviour without one is unchanged, and the conductor tests of today pass unedited.
- `loopReplaced` with nothing playing makes nothing pending. Playing, a replacement is pending until it is handed over, the loop stops or a Play starts; it also counts as dropped once `rig.player.isPlaying()` is false, since `AudioLink` can stop a dead rig's player by itself. While it is:
  - every later edit waits with it, and `player.replace(studio.sequence, studio.settings.tempo)` is called once, instead of `setSequence`, with the `follow` maps dropped;
  - `tempoChanged` does not reach the player;
  - `poll` shows no position, since the views already show the new idea while the old loop sounds.
- Stopping, starting a Play and `stopPlayer` drop what is pending, so a load that ends later does not start the loop over.
- `loopReplaced` also counts up `latestTap` and `latestPair`, so that a tapped chord or a pair still waiting for its sound neither strikes nor stops the new loop; and `latestPlay` when the progression is empty, as `arrangementChanged` does.
- In `previewChange`, a tap that something overtook no longer needs the tapped chord's own sound: when that load fails and the ticket is stale, the loop's own sounds decide, not the lost one.

- [x] **Step 1: Write the failing tests** with `studio.applyIdea` and the fake rig:
  - playing with every sound loaded: `replace` is called once, `setSequence` and `setTempo` never, and `conductor.currentBar` is 0 after the next step;
  - stopped: nothing starts;
  - with a sound that waits (`deferLoadOf`): the old loop's notes go on at the old tempo, `position` is null, and on arrival `replace` is called once;
  - Review Focus 1: while it waits, a new tempo, a new meter and a part setting; then one `replace` with all three;
  - Review Focus 2: while it waits, Stop and Play; the sound arrives; `play` is called once and `replace` never;
  - Review Focus 4: a tapped chord waiting for its sound, then the idea: no preview is heard; the same for a pair (the chord part off, so its sound was never loaded); and when the tapped chord's sound then fails, and the idea does not use it, the new loop plays on;
  - a second idea while the first waits: only the second is handed over;
  - the sound fails: the player stops, as after any failed load today;
  - a Play still waiting plays the idea, at its tempo;
  - the Undo of an idea calls `replace` with the first loop and its tempo; to an empty progression it stops.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Hand a whole new loop to the player`.

### Task 7: New idea and Roll chords

**Files:**
- Create: `src/ui/ideas.ts`, `src/ui/idea-copy.ts`, `src/ui/ideas.test.ts`, `src/ui/App-idea.test.ts`
- Modify: `src/ui/{actions,reveal.svelte,preset-copy,studio.svelte}.ts`, `src/ui/{ChordButtons,ChordPalette,StartHere,ProgressionRow,Stage}.svelte`, tests that name Roll dice (`git grep -l "Roll dice" src tests`), `tests/e2e/helpers.ts`

**Interfaces, produced:**
```ts
// ideas.ts: draws ideas and gives them to the studio; remembers the last one for the visit
export class Ideas {
  constructor(studio: Studio, chooser: Pick<SoundChooser, 'isLoaded'>);
  /** Each returns whether the saved state changed. `last` is the idea last applied. */
  roll(): boolean;
  rollStyle(style: PresetStyle): boolean;
  loadPreset(preset: Preset): boolean;
  readonly last: Idea | null;
}
// Studio.random becomes public and readonly
// Actions gains newIdea(): void; it makes its Ideas in the constructor
// reveal.svelte.ts: Loaded.preset gives way to the line itself
export interface Loaded { readonly text: string; readonly point: UndoPoint; readonly settings: Settings; readonly parts: Parts }
export const START_IDEA_KEY = 'start-idea';
// idea-copy.ts
export const NEW_IDEA_LABEL = 'New idea';
export const ideaLine = (name: string): string;           // `New idea: Slow ballad.`
```
- `last` is kept by every one of the three, also when nothing changed, and by no Undo or edit.
- `newIdea` forgets the parts' downloads first (`forgetLoads`), then rolls, sets `reveal.loaded`, calls `conductor.loopReplaced` and follows the selection, as `loadPreset` does. `undo` calls `loopReplaced` instead of `arrangementChanged` when `holdsLoop` says so.
- **The stage's line** stays while the point and the settings are the same objects and so are `parts.chords`, `parts.arp` and `parts.bass`: a level leaves it, for a loaded preset too.
- `Stage.svelte` is near the file limit too. Whether the line still holds is decided by a helper in `reveal.svelte.ts`.
- **Buttons:** `New idea`, `Presets`, `Roll chords`, and Undo on compact. Wide keeps the two columns, with New idea across both. They wrap and keep `--touch-target`, with `white-space: nowrap`, so none is narrower than its words.
- **Empty progression:** `New idea`, then `Try a preset`. `remove` focuses `START_IDEA_KEY` after the last chord, and the test in `App-cards.test.ts` that expects Try a preset there changes. New idea there moves focus to the progression's heading, as `roll` in `Stage.svelte` does now for Roll dice, which goes from there.
- **Hints:** both under About these chords, New idea's first, then Roll chords' in place of today's.

- [x] **Step 1: Write the failing tests:**
  - `ideas.test.ts`: two rolls in a row differ in style and rhythm, also with an Undo or an edit in between, and after a preset in its style; the playable sounds are those `isLoaded` allows; a sound arriving is not used.
  - `actions.test.ts`: `newIdea` forgets a download of each part, and one that ends afterwards changes nothing; it closes a chord card and leaves a part's sheet open.
  - `App-idea`: the buttons in order at 320, 414 and 1280 px, inside the page, each at least 44 px high and as wide as its words; New idea in the empty progression gives chords and focuses the heading; the last chord removed focuses it; the line and its Undo; a level leaves the line and the Undo, a tempo change takes both away; the key button and the lanes change; the two hints; Undo brings back the tempo and the part switches; an open bass sheet shows the new values.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`. **Commit** `Roll a whole new idea`.

### Task 8: Presets in their style

**Files:**
- Modify: `src/ui/{PresetsCard,DetailView}.svelte`, `src/ui/{actions,reveal.svelte,idea-copy}.ts`, tests that load a preset (`git grep -lE "loadPreset|Presets" src tests`)
- Test: `src/ui/PresetsCard.test.ts`, `src/ui/App-preset-style.test.ts` (create)

**Interfaces:**
```ts
// Reveal gains: kept for the visit, not saved
presetStyled: boolean = $state(true);
// Actions gains
newStyleIdea(style: PresetStyle): void;
// PresetsCard gains props
styled: boolean; onstyled: () => void; onidea: () => void;
// idea-copy.ts
export const PLAY_IN_STYLE_LABEL = 'Play it in its style';
export const PLAY_IN_STYLE_HINT = 'Also sets the tempo, time signature, rhythms and sounds to suit the style.';
export const styleIdeaLabel = (style: PresetStyle): string; // `New Jazz idea`, from STYLE_LABELS
```
- `loadPreset` goes through `Ideas.loadPreset`, `forgetLoads` and `loopReplaced` when `presetStyled` is on; off, it is today's code. The line is `Loaded "Axis".` either way.
- **The card,** from the top: today's hint, the switch (`Switch.svelte`), its hint while it is on, the styles, the style's button, the presets. So with the switch off the words are today's.
- `newStyleIdea` is `newIdea` with `rollStyle`. The card stays open, and the button keeps focus.
- **Tests that load a preset to look at something else** (the tempo kept, the swap in place, Undo after a tempo change) turn the switch off first, or set `reveal.presetStyled = false`. Do not loosen what they check.

- [x] **Step 1: Write the failing tests:**
  - On: Axis sets 112, 4/4, Threes, Push and the rest of section 5 and keeps the home note; Turnaround sets 136 and Walking; while playing it starts from its first bar.
  - Axis tapped again changes nothing and keeps the Undo; after a tempo change it applies the style again, and Undo gives that tempo back; loaded with the switch off, then turned on: nothing changes until the tap.
  - Off: only the chords and scale change, as on `main`, and the loop swaps in place.
  - The switch survives closing the card, and is on after a reload.
  - `New Jazz idea` twice gives Walking trio and Jazz waltz in one order or the other; the card is still open and the button has focus; the label for each style.
- [x] **Step 2: Run** them; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check` and `npm run test:e2e`. **Commit** `Play presets in their style`.

### Task 9: Speed, browsers and README

**Files:**
- Create: `tests/e2e/new-idea.test.ts`
- Modify: `README.md`

- [x] **Step 1: Browser tests,** all six projects: on a first visit New idea, then Play, and a position shows; New idea again while playing gives another key button or time signature, other lanes and another line, and the position moves on from bar 1; Undo gives back the first idea's key button and chords; reload finds them still; at 320 px nothing overflows sideways. Rolled ideas are random: compare what the page shows before and after, and tap again, up to three times, if the key button is the same by chance.
- [ ] **Step 2: Measure** as section 5 of `2026-12-24-smooth-edits.md` says, by a throwaway script: a Dance arpeggio playing at 132 BPM, replaced by an eight-chord idea in sevenths (Walking trio, then Jazz waltz) by one tap of New idea, twenty taps each, with a `random` that gives them. No task over 100 ms. If one is, look first at listing the loops (Task 2). The numbers go in the pull request.
- [x] **Step 3: README.** In the line that begins `Start from one of thirty presets in six styles`: tap New idea for a whole loop, with chords, tempo, rhythms and sounds that suit each other; presets play in their style, or change only the chords; Roll chords changes only the chords; Undo brings back what any of them replaced.
- [x] **Step 4: Run** `npm run check` and `npm run test:e2e`; all six projects pass. **Commit** `Test new ideas in every browser`.

**Before merging:** the owner rolls ten ideas in a row on the preview and finds that they do not sound like one loop with other chords (spec section 9).
