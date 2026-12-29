# Saved Loops and Export Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. Each task's commit ticks its own boxes.

**Goal:** Keep any loop in two taps, come back to it, copy all loops to a file and back, and open a page with every part's piano roll to print or save as a PDF.

**Architecture:** One record of a loop, written and strictly read in `state/records`, serves the list in the browser's storage, the backup file and the page's address. Opening a loop is a whole-loop takeover like a new idea's, plus the levels. The page is a second HTML entry: `core/print` lays the player's own sequence out in lines and rolls, and `ui` draws them as SVG.

**Tech Stack:** Svelte 5 runes, TypeScript strict, Vitest, Playwright. No new packages.

**Spec:** `docs/specs/2026-12-27-saved-loops-and-export.md`, with `docs/adr/0033-export-a-page-to-print.md` and `docs/adr/0034-saved-loops-keep-settings.md`. Read all three. Section numbers below are the spec's.

**Branch:** a branch of its own from `main`, one pull request, merged with a merge commit.

## Global Constraints

- Names, hints and messages are word for word as the spec gives them. New copy goes in `src/ui/loops-copy.ts` and `src/ui/print-copy.ts`. Counts of one read `1 loop can't be read by this version.`, `Backed up 1 loop.`, `Added 1 loop. 1 was here already.`; others take the plural, `Added 0 loops.` included. Quotes in lines are straight.
- The working loop keeps its key, `astrochord`, its record and `SAVE_VERSION` 1. A saved state from `main` loads unchanged.
- No layer below `ui` reads a clock or draws an identity: `now` and `id` are passed in.
- `studio.svelte.ts` (245 counted lines of 250), `actions.ts` (249), `player.ts` (232), `Stage.svelte` (225) and `DetailView.svelte` (204) are near the file limit. Tasks 2 and 5 take code out of the first two before any is added.
- Every control is at least 44 by 44 px. A focused control never disappears without focus going where the task says.
- [Sound shaping](https://github.com/greyfocus/astrochord/pull/55) may be built first. Then a part's shape is one more setting: Tasks 1, 3 and 4 hold it without naming it, since they carry all of `Parts`; add it to their "every field" tests, and give `Player.replace` one object with levels and shapes. Built second, sound shaping does that.

## Review Focus

1. **Enter or Escape pressed to accept or drop a word in a Japanese or Chinese keyboard while renaming:** the name is not saved half typed, and the sheet does not close over it. Task 7.
2. **A tablet turned while a deleted loop can still be brought back:** its Undo is still there in the other layout. Task 7.
3. **A backup edited by hand, with one loop in it twice, or a list in storage with one identity twice:** it is added and shown once, and the page does not break. Task 3.
4. **A long name of emoji, cut to make room for a number:** no emoji is cut into a broken character. Task 3.
5. **Stop pressed while an opened loop still waits for its sound:** what still rings keeps its level, so a part that was silent does not sound up, and the next Play has the new levels. Task 5.

---

### Task 1: The record of a loop

**Files:**
- Create: `src/core/names/{names,index}.ts`, `src/state/records/{content,read,index}.ts`, `src/state/records/{content,read}.test.ts`
- Modify: `src/state/saved/{store,index}.ts`

**Interfaces:**
```ts
// $state/saved: what saveState writes, but for `keyboardOpen`; saveState uses it
export function recordOf(loop: Pick<SavedState, 'settings' | 'progression' | 'parts'>): Fields;
// also exports isRecord and Fields

// $state/records
/** What a loop is, apart from its name: the settings it is played from. */
export type LoopContent = Pick<SavedState, 'settings' | 'progression' | 'parts'>;
/** As it is kept: each sound named as the one that plays, each chord normalised. */
export function contentOf(loop: LoopContent, catalogue: SoundCatalogue): LoopContent;
/** Equal in every value. Both must come from `contentOf`. */
export function sameContent(a: LoopContent, b: LoopContent): boolean;
export type Reading =
  | { readonly status: 'read'; readonly content: LoopContent }
  | { readonly status: 'newer' | 'damaged' };
/** The name in a record: `Loop` when missing, null when it is not a string or is blank. */
export function nameIn(record: Fields): string | null;
/** Guesses nothing (ADR 0034). */
export function readRecord(json: unknown): Reading;
```
- **Strict reading** needs no second parser: read the record with `parseState`, then compare. Every field of the result that the record also has must hold the same value, objects field by field; a field the record lacks is a default and passes; `parts.levels` is not compared. The chords are compared by their number only, since `parseState` drops a bad one and normalises the others. So a field added to `Parts` later is covered.
- `newer`: `version` is a number above `SAVE_VERSION`. `damaged`: anything else that does not pass, no chords included.
- `sameContent` compares deeply too, with the same helper. `nameIn` serves the list and the address; its `Loop` is `PLAIN_NAME` of `$core/names`, which this task creates with only that constant.

- [x] **Step 1: Write the failing tests.**
  - There and back: `readRecord(JSON.parse(JSON.stringify(recordOf(content))))` gives `content` for one with no field at its default, over every setting and part.
  - Missing fields get defaults: a record with only `version`, `progression`; one from before Strum, Lift and levels, whose arpeggio of two bars has `lift: false`.
  - Damaged: null, an array, a string, no `version`, no `progression`, an empty one, a chord with degree 8, with no `seventh`, 17 chords, `scale: 'locrian'`, `parts: 3`, `parts.chords.pattern: 'unheard-of'`, `parts.bass.on: 'yes'`, `tempo: 300`. Version 2: `newer`.
  - `parts.levels.arp: 'loud'` reads as 100, and so does a missing one.
  - Fields it does not know, on top and in a part, do not stop it.
  - `contentOf`: a null sound becomes the part's default, an unknown one the fallback, a borrowed chord that the scale has itself is no longer borrowed; doing it twice changes nothing.
  - `sameContent`: false for each single field changed, levels and the settings of a part that is off included.
- [x] **Step 2: Run** `npx vitest run --project unit src/state/records`; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Read a kept loop without guessing`.

### Task 2: From settings to notes, in one place

**Files:**
- Create: `src/state/arranged/{arranged,index}.ts`, `src/state/arranged/arranged.test.ts`, `src/ui/{kept-loops-fixtures,kept-loops.test,studio-arranged.test}.ts`
- Modify: `src/ui/studio.svelte.ts`, `AGENTS.md`

**Interfaces, produced by `$state/arranged`:**
```ts
export type PartSounds = Readonly<Record<Part, SoundInfo>>;
export function voicingsOf(chords: readonly Chord[], part: ChordPartSettings, sound: SoundInfo): readonly (readonly VoicedNote[])[];
/** What the parts that are on play. */
export function sequenceOf(input: {
  readonly key: Key; readonly chords: readonly Chord[]; readonly voicings: readonly (readonly VoicedNote[])[];
  readonly meter: Meter; readonly parts: Pick<Parts, Part>; readonly sounds: PartSounds;
}): Sequence;
/** A loop worked out from its settings alone, as the studio would. */
export function arrangeLoop(loop: LoopContent, catalogue: SoundCatalogue): { readonly key: Key; readonly chords: readonly Chord[]; readonly sequence: Sequence };
```
- The studio's `voicings` and `arrange()` call the first two with the pieces they read today, never `this.parts`, so that a level or the tempo still builds no new sequence.
- **Kept loops** (ADR 0034): five records as JSON text and, for each, its notes, one text line per bar and part, `chords 1: C3 0+15 E3 0.5+14.5`. Between them: each time signature; Spread with Strum slow and with Strum fast; the chord rhythm Invent; the arpeggio's Random, Invent over four bars, Lift, and 1/16T with Hits; Walking with outside notes, and Push; a borrowed seventh; three parts on; and one record without the fields that Task 1's oldest record lacks. Write the notes out from `main` at the start of this task, never again after. The test reads them with `readRecord` and `arrangeLoop` over the real `SYNTH_CATALOGUE`, so that a changed range fails too; it is in `ui` because `state` may not import `playback`. A comment on the fixture says what a failure means and points to ADR 0034.
- `AGENTS.md`, a new architecture rule: settings saved before keep the notes they give; a rhythm, pattern, voicing rule, seed, range or default that is to sound different is a new option, sound or field, and old records read as the old behaviour (ADR 0034, with its two exceptions). Under Testing: `src/ui/kept-loops.test.ts` holds this, and its notes are never written anew to make it pass.

- [x] **Step 1: Write the failing tests:** the kept loops; `arrangeLoop` gives the `sequence` of a `Studio` with the same loop (`studio-arranged.test.ts`), with a part off and with an unknown sound; a part that is off has no events.
- [x] **Step 2: Run** `npx vitest run src/state/arranged src/ui/kept-loops src/ui/studio-arranged`; they fail. **Step 3: Implement.** The studio's own tests pass unchanged.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Pin the notes that kept loops play`.

### Task 3: The list and the backup

**Files:**
- Modify: `src/core/names/{names,index}.ts`
- Create: `src/core/names/names.test.ts`, `src/state/loops/{list,changes,backup,index}.ts`, `src/state/loops/{list,changes,backup}.test.ts`

**Interfaces:**
```ts
// $core/names
export const MAX_NAME_LENGTH = 60;            // in code points
export const PLAIN_NAME = 'Loop';            // from Task 1
/** The name without spaces at its ends; null when nothing is left or it is too long. */
export function cleanName(text: string): string | null;
/** `origin`, or `Loop` for null; with the next free number when taken. */
export function suggestedName(origin: string | null, taken: readonly string[]): string;

// $state/loops
export interface KeptLoop { readonly id: string; readonly name: string; readonly savedAt: string; readonly content: LoopContent }
export const LOOPS_KEY = 'astrochord-loops';
/** The records as stored, the last saved first; none unless ready. */
export interface LoopList { readonly status: 'ready' | 'newer' | 'damaged'; readonly records: readonly unknown[] }
export function loadList(store: KeyValueStore | null): LoopList;
/** The loops this version can read, each identity once, and how many records it cannot. */
export function loopsIn(records: readonly unknown[]): { readonly loops: readonly KeptLoop[]; readonly unreadable: number };
export type Change = (records: readonly unknown[]) => readonly unknown[];
/** Reads the list again, changes it and writes it. */
export function changeList(store: KeyValueStore | null, change: Change, now: Date): 'done' | 'no-room' | 'newer';
export function adding(loop: KeptLoop): Change;
export function renaming(id: string, name: string): Change;
export function deleting(id: string): Change;
export function puttingBack(record: unknown): Change;
export function mergeLists(records: readonly unknown[], file: readonly unknown[]): { readonly records: readonly unknown[]; readonly added: number; readonly here: number; readonly unreadable: number };
/** Indented JSON of the records that can be read, as stored. */
export function backupText(records: readonly unknown[]): string;
export function readBackup(text: string): { readonly status: 'read'; readonly records: readonly unknown[] } | { readonly status: 'newer' | 'not-loops' };
```
- **Stored list and file alike:** `{ "kind": "astrochord-loops", "version": 1, "loops": [ … ] }`. A loop's record is `recordOf` with `id`, `name` and `savedAt` (ISO) beside its fields. One function reads both: `newer` for a higher version; damaged, or `not-loops`, for bad JSON, another `kind` or `loops` that is no array.
- A record needs an `id`, a string that is not empty; without one it is damaged. A missing name is `Loop` and a missing date the oldest there is; a name that is not a string or is blank, or a date that is none, is damaged. A longer name is read and shown as it is.
- **`changeList`:** with no store, a read that throws or a write that throws: `no-room`, and nothing has changed. A `newer` list is never written. A damaged one is first written as it is under `astrochord-loops-damaged-<now, ISO>`, then the change starts from an empty list; if setting it aside fails, `no-room`. `loadList` itself writes nothing, and gives an empty ready list when there is no store or it throws.
- Every change passes the records it does not touch through by reference; `renaming` spreads the raw record. `renaming` and `deleting` act on every record with the identity, so that no second copy comes to light. `puttingBack` and `mergeLists` put a record before the first readable one saved earlier, else at the end; `puttingBack` does nothing when the identity is there.
- **`mergeLists`,** by identity: not in the list, added; in the list and readable or newer, `here`; in the list but damaged, the file's copy takes its place and counts as added; unreadable in the file, `unreadable`. A second copy in the file is `here`.
- **Numbers:** taken `Slow ballad` gives `Slow ballad 2`. A name ending in a space and up to six digits counts up from its own number, `Slow ballad 5` to `6`. What `suggestedName` gives never has more than 60 code points, numbered or not: what stands before the number is cut, between graphemes (`Intl.Segmenter`), so that no flag or joined emoji is broken, and loses a space it then ends with.

- [x] **Step 1: Write the failing tests.** Names: the rules above; `Loop` for null; numbers already taken are passed over; `7` alone gives `7 2`; 60 of `🎹` taken give 58 of them and ` 2`; 30 flags taken give 29 whole ones and ` 2`; an origin of 70 characters, not taken, is cut to 60; `cleanName` for blanks, 60 and 61. List: save, rename, delete, put back, each read again from the store; each with a field of a newer version on another record and on its own, still there; two stores' worth of changes one after the other on one store (two tabs) both hold; a quota error leaves the list as it was; each failure of section 6; a damaged list set aside unchanged, twice, under two keys; an identity stored twice is shown once, renamed as one and gone after one delete. Backup: there and back into an empty list, equal records in equal order; the same file twice adds 0; renamed and deleted since; an unreadable loop left out of the file and counted; one in the file left out and counted; a damaged one repaired in its place; a newer one not replaced; the order by date; the file twice the same loop; the text is indented.
- [x] **Step 2: Run** `npx vitest run --project unit src/core/names src/state/loops`; they fail. **Step 3: Implement.**
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Keep a list of loops and its backup`.

### Task 4: Opening a loop, and what a loop started from

**Files:**
- Create: `src/state/session/open.ts`, `src/state/session/{open,origin}.test.ts`
- Modify: `src/state/session/{session,undo,idea,index}.ts`, their tests where an `UndoPoint` or `Session` is written out (`session-undo.test.ts` has 243 counted lines of 250: new tests go in the new files), `src/ui/{studio.svelte,ideas}.ts`, `src/ui/{studio-idea,ideas}.test.ts`

**Interfaces, produced:**
```ts
// Session gains, never saved:
/** The name of what the loop started from in this visit; null when nothing names it. */
readonly origin: string | null;
// UndoPoint gains
readonly origin: string | null;
/** Whether opening a saved loop made it: opening another then leaves it. */
readonly opened: boolean;

// open.ts
export function openLoop(session: Session, name: string, content: LoopContent): Session;
// idea.ts and session.ts
export function applyIdea(session: Session, idea: Idea, origin: string): Session;
/** `to` is null after Roll chords. */
export function replaceProgression(session: Session, progression: Progression, to: { readonly scale: ScaleName; readonly origin: string } | null): Session;
// Studio
openLoop(name: string, content: LoopContent): boolean;
applyIdea(idea: Idea, origin?: string): boolean;     // the recipe's name when left out
readonly origin: string | null;
```
- `openLoop` replaces the settings, the chords (copied into new objects, as `replaceProgression` says why) and all of `parts`, levels included. Its point holds all of the earlier ones, so `pointAfter` takes it away after a changed level with no new code, and `holdsLoop` and `holdsParts` are true. When `session.undo?.opened`, that point stays.
- Every transition that replaces sets the origin, also when the saved state does not change: an idea its recipe's name, a preset its own, styled or not, an opened loop its name; Roll chords, `clear` and `startAgain` null. Edits keep it. `undo` puts the point's back.

- [x] **Step 1: Write the failing tests.** `open.test.ts`: every setting, chord and part, levels included, is the loop's, and `keyboardOpen` stays; one Undo brings all back; open A, open B, Undo gives the unsaved loop; the same with the tempo, a chord or a level changed between, where Undo gives the changed loop; New idea between, where Undo gives the idea; opening what is there already changes only the origin. By table, after opening: each `setLevel`, `setTempo`, `setMeter`, `setChordKind`, `setTonic`, `setScale`, `setChordPart`, `setArp`, `setBass`, `add`, `remove`, `move` takes the point away; `select` and `setKeyboardOpen` keep it. `origin.test.ts`: the origin after each transition above, after an edit, and after Undo of each.
- [x] **Step 2: Run** `npx vitest run --project unit src/state/session`; they fail. **Step 3: Implement.** The rules for ideas, presets and Start again do not change.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Open a kept loop with one undo`.

### Task 5: Levels change at the takeover

**Files:**
- Create: `src/ui/takeover.ts`, `src/playback/player/player-replace-levels.test.ts`, `src/ui/conductor-open.test.ts`
- Modify: `AGENTS.md`, `src/playback/player/{engine,player}.ts`, `src/playback/synth-sounds/engine.ts`, `src/playback/fake-engine/{fake-engine,fake-engine.test}.ts`, `src/ui/{loop-swap,conductor.svelte,actions}.ts`, `src/ui/sound-output.test.ts`, the tests that call `Player.replace` or expect its arguments (`git grep -lE "replace\)|\.replace\(" src/playback src/ui`)

**Interfaces, produced:**
```ts
// SoundEngine: `at`, when given, is when the change starts; a later call for the channel takes its place
setGain(channel: Channel, gain: number, at?: Seconds): void;
// Player: the levels change where the new loop starts
replace(sequence: Sequence, tempo: Bpm, levels: Readonly<Record<Part, Level>>): void;
// FakeSoundEngine
gainAt(channel: Channel, time: Seconds): number;      // gainOf stays: the last one set

// takeover.ts: what every replacement of the loop does, taken out of Actions
export class Takeover {
  constructor(studio: Studio, conductor: Conductor, reveal: Reveal, chooser: Pick<SoundChooser, 'forget'>);
  /** Drops the parts' downloads, applies, says `line` on the stage and hands the loop over. */
  run(apply: () => boolean, line: () => string): void;
  forgetLoads(): void;
  followSelection(): void;
  announce(text: string): void;
}
// Actions
readonly takeover: Takeover;
```
- The synth engine passes `at` to `linearRampTo`, which drops what was scheduled after it. Its two early branches keep to `at` too: a new channel with an `at` still ahead starts at full gain and changes then, and while the context's time is 0 the value is set at `at`, or at 0 without one, after `cancelScheduledValues` from there, so that a later call still takes an earlier one's place. The player gives `stepTime(timeline, next)`.
- **Conductor:** `LoopSwap` gives `replace` the studio's levels, and nothing else is needed. Play already sets every level first, and previews and pairs have a channel of their own at full gain (ADR 0027), so a stopped player is told nothing. `levelChanged` stays: a level dragged while a loop waits is heard at once, and the takeover brings the rest.
- **Accepted:** once a loop takes over, the old one's last notes fade at the new levels, since a channel has one gain. It can be heard only from a part that was silent or nearly so. The owner listens for it.
- `Actions` uses `Takeover` for ideas and presets, with no change in what they do.

- [x] **Step 1: Write the failing tests.** Player: with a replacement in the middle of a step, `gainAt` is the old level just before the next step and the new one from it; two replacements before that step give the second's; a `setLevel` between wins for its part; stopped, `replace` sets nothing. Conductor, with a studio that opens a loop with other levels: playing, nothing changes before the takeover and Undo does the same back; a sound still to load: the old levels until it arrives, then the new, and one takeover; stopped, while it waits or before it was opened, no gain changes until the next Play, which has the new levels; the same after a load that failed. `sound-output.test.ts`: a gain set for later leaves the sound before it as loud as without, and changes it after; a second call without a time, before the first one's, wins.
- [x] **Step 2: Run** the new files; they fail. **Step 3: Implement.** `AGENTS.md`, layer rule: `whose gain it sets, at once or at a given time`.
- [x] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Change levels when the new loop starts`.

### Task 6: The shelf

**Files:**
- Create: `src/ui/loop-shelf.svelte.ts`, `src/ui/loops-copy.ts`, `src/ui/loop-shelf.test.ts`

**Interfaces, produced:**
```ts
/** What only the browser can give; the page passes the real ones. */
export interface Keeper { readonly now: () => Date; readonly newId: () => string }

/** The kept loops as the page shows them, and what can be done with them. */
export class LoopShelf {
  constructor(studio: Studio, store: KeyValueStore | null, keeper: Keeper, takeover: Takeover);
  readonly status: LoopList['status'];
  readonly loops: readonly KeptLoop[];
  readonly unreadable: number;
  /** The kept loop that equals the working one, the first in the list. */
  readonly current: KeptLoop | null;
  /** The name of `current`, else the one Save would suggest. */
  readonly name: string;
  readonly canSave: boolean;                 // chords, not kept yet, and the list is not newer
  readonly deleted: string | null;           // the name of the loop Undo can bring back
  readonly notice: string | null;            // the last failure, or what a backup or restore did
  refresh(): void;
  /** The identity of the loop saved, or of the equal one there is; null when it could not. */
  save(): string | null;
  open(id: string): void;
  rename(id: string, name: string): boolean;
  delete(id: string): boolean;
  /** The identity brought back, or null. */
  putBack(): string | null;
  /** Null when there is nothing to back up. */
  backup(): { readonly name: string; readonly text: string; readonly done: string } | null;
  restore(text: string): void;
  say(notice: string): void;
  /** Your loops closed: its Undo and its notice go. */
  leave(): void;
}
```
- Every change ends with `refresh`, whatever came of it. One refused as `newer` sets no `notice`, since the message for `status` says it already. A change that works clears `deleted` (but for the delete itself) and `notice`; a restore then sets its counts.
- When a change set a damaged list aside, the damaged message stays as the notice until `leave`, before the restore's counts if there are any.
- `open` runs `takeover.run(() => studio.openLoop(…), () => openedLine(name))` with the content as kept, not `contentOf` it, so that a removed sound still gives today's notice.
- The file's date is the local one. `newId` is 16 random bytes in hex from `crypto.getRandomValues`, which works without https, unlike `randomUUID`.

- [ ] **Step 1: Write the failing tests:** section 5's names after a recipe, a preset with and without its style, an opened loop, Roll chords, and Undo; saving twice keeps one; a loop just saved is `current` with default sounds and with a removed one; each notice of section 6, word for word; `backup` with an unreadable loop; its file name is the local day, tested with a stand-in `Date` whose local day and UTC day differ, once each way; `deleted` ends as section 5 says; another tab's change shows after `refresh`; A opened, A deleted, B opened, Undo gives the loop before A.
- [ ] **Step 2: Run** `npx vitest run --project component src/ui/loop-shelf.test.ts`; they fail. **Step 3: Implement.**
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Save, open and restore loops`.

### Task 7: Your loops on the page

**Files:**
- Create: `src/ui/{LoopsCard,LoopRow}.svelte`, `src/ui/{LoopsCard,App-loops,App-loops-focus}.test.ts`
- Modify: `src/ui/{MenuCard,DetailView,Stage,App}.svelte`, `src/ui/{card-copy,reveal.svelte,app-fixtures}.ts`, `src/ui/{MenuCard,DetailView,App-sounds}.test.ts` (new required props), `src/main.ts`, `README.md`

**Interfaces:**
- `Detail` gains `{ kind: 'loops' }`, with the title `Your loops`. `App` gains the prop `keeper: Keeper`, which `renderApp` fills with a clock that moves on a minute at each call and counted identities.
- `Reveal` gains `landing: string | null`, the `data-focus-key` that takes the focus instead of the heading when the detail now opening has it; `DetailView`'s effect reads and clears it inside its `tick().then`, and scrolls there (`block: 'nearest'`). It is a plain field, as `opener` is: as `$state`, clearing it would run the effect again and move focus to the heading. `loopKey(id)` names a loop's.
- `App` derives `reveal.detail?.kind` and has one effect on that alone, its calls in `untrack`: `refresh()` when it becomes `menu` or `loops`, `leave()` when it stops being `loops`. So turning a tablet, which builds the card anew, loses nothing.
- **Menu:** the three entries first, then what is there today; Export comes with Task 10. `Your loops · 0` when there are none. An entry opens its card with the menu button as opener. `Save this loop` saves, sets `landing` and opens the list; when the save fails it opens the list with the notice.
- **Card, from the top:** the save button with its status region beside it (`Saved as "…".`, or `Add a chord first.`), filled after the card has mounted, since a region that arrives with its text is not read; the notice in a second one; `Deleted "…".` with `Undo`; the list or the empty text; the unreadable line; the storage hint; `Back up to a file` and `Restore from a file` with Task 8.
- **A list that is not ready:** whenever `status` is `newer` or `damaged`, its message of section 6 stands in place of the empty text, from the moment the card opens. With `newer` the save button is disabled; with `damaged` it works.
- **The menu's `Save this loop`** needs only chords, not `canSave`: for a loop kept already, or a newer list, it opens Your loops, which says so.
- **`loopLine(settings: Settings, key: Key): string`** in `loops-copy.ts` gives `A minor · 78 BPM · 4/4`, for the row and later the page's heading.
- **Row:** `li` with the name as `h3` (`tabindex="-1"`, the loop's focus key), the chords on one line with an ellipsis, the summary line, the buttons. Each button's accessible name ends with the loop's: `Open Slow ballad`. `Open now` is the same button with `aria-disabled`, so focus on it stays.
- **Renaming:** a form with the field, `Save name` and `Cancel`; the name selected. Submitting saves; no key handler looks for Enter, so one that an input method takes never saves. (A made-up key event cannot show this in a test: the owner's trial or a review checks that no such handler exists. Task 11 tries it with a real composition in Chromium.) Escape cancels with `preventDefault`. While `isComposing`, the field leaves Escape to the input method, and `App`'s `shortcut` returns at once for any key that is composing, so the sheet stays. `Save name` is disabled while `cleanName` is null. Both ways focus returns to the row's `Rename`.
- **Focus:** after Delete, the Undo; after that Undo, the loop's name; after Save, the loop's name.
- **Stage:** the line stays in view beside `loops` as beside `presets`, in the two conditions that name them.

- [ ] **Step 1: Write the failing tests.** Section 9's component list for loops: the menu with and without chords, at 320px with names of 60 wide characters and no overflow; order, summary (`A minor · 78 BPM · 4/4 · Chords, Bass`), `Open now` following the working loop; each message, those of a newer and a damaged list on opening the card and after `Save this loop` in the menu, each there once; renaming by keyboard, an empty name, Escape leaving the sheet open, also with `isComposing`, where the field stays too; focus after each action and on closing; a name of markup shows as text; a loop opened from an empty page, then Undo with the card still open: `Add a chord first.`, and nothing to save; turned from compact to wide with a deleted loop, then Undo; a short window with `Opened "…".` and its Undo in view; opening while playing hands the player one replacement, and a download of a part's sound is dropped.
- [ ] **Step 2: Run** the three files; they fail. **Step 3: Implement.** `main.ts` passes the real keeper. README: one line on keeping loops.
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Add Your loops to the menu`.

### Task 8: To a file and back

**Files:**
- Create: `src/ui/hand-over.ts`, `src/ui/hand-over.test.ts`, `src/ui/BackupRow.svelte`, `src/ui/BackupRow.test.ts`
- Modify: `src/ui/LoopsCard.svelte`, `README.md`

**Interfaces, produced:**
```ts
export type HandedOver = 'done' | 'cancelled' | 'failed';
/** Shares the file where a finger is the main pointer and the browser can share it, else downloads it. */
export function handOver(file: File, browser?: { readonly window: Window; readonly navigator: Navigator }): Promise<HandedOver>;
```
- Shared when `matchMedia('(pointer: coarse)')` matches and `navigator.canShare?.({ files: [file] })` is true. The call to `share` comes in the tap's own handler, with nothing awaited before it. An `AbortError` is `cancelled`; any other failure downloads.
- The download is a link with `download` and an object URL, clicked, removed, and the URL revoked a minute later; a throw is `failed`.
- `BackupRow` holds the two buttons, a hidden file input (`accept=".json,application/json"`), and says `done`, nothing, or `Couldn't make the file. Try again.` through `shelf.say`. The input is emptied after each choice, so that the same file can be chosen again. A file that cannot be read counts as not a backup.

- [ ] **Step 1: Write the failing tests,** with a stand-in browser: shared, cancelled (no notice, no download), failed then downloaded, cannot share, a mouse that can share downloads, a download that throws; the file's name, type and text. Component: disabled with nothing readable to back up; a restore through the input gives the counts, twice the same file too; a picture, a newer file and an empty file give their messages.
- [ ] **Step 2: Run** both files; they fail. **Step 3: Implement.** README: backup and restore.
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Back loops up to a file`.

### Task 9: The page's layout

**Files:**
- Create: `src/core/print/{layout,index}.ts`, `src/core/print/{layout,layout-all}.test.ts`, `src/core/readout/lines.ts`, `src/core/readout/lines.test.ts`
- Modify: `src/core/readout/index.ts`, `src/ui/RollNotes.svelte`, `src/ui/part-cells.ts`

**Interfaces, produced:**
```ts
// $core/readout: moved out of RollNotes, which uses it
export type GridLine = 'bar' | 'half' | 'count' | 'step';
/** The line before a cell of the loop, when a bar has `cells`. Only a 6/8 bar has one for its halves. */
export function gridLine(cell: number, cells: StepCount, meter: Meter): GridLine;

// $core/print; places in steps from the start of the line
export const BARS_PER_LINE = 4;
export interface PrintNote { readonly pitch: Midi; readonly from: Position; readonly to: Position }
export interface PrintRoll {
  readonly part: Part;
  readonly notes: readonly PrintNote[];
  readonly grid: readonly { readonly at: Position; readonly line: GridLine }[];
}
export interface PrintLine {
  /** The bars on it, from 0. */
  readonly bars: readonly number[];
  readonly length: StepCount;
  readonly rolls: readonly PrintRoll[];
}
export interface PrintLayout {
  /** The first line's length: the width every line is drawn against. */
  readonly width: StepCount;
  readonly parts: ReadonlyMap<Part, { readonly rows: MidiRange; readonly names: ReadonlyMap<Midi, PitchName>; readonly paces: readonly StrumPace[] }>;
  readonly lines: readonly PrintLine[];
}
export function printLayout(sequence: Sequence, meter: Meter, cells: Readonly<Record<Part, StepCount>>): PrintLayout;
```
- `part-cells.ts` gains `cellsOfParts(arp: ArpSettings, meter: Meter): Readonly<Record<Part, StepCount>>`, from `partCells`, for the third argument.
- Parts in the order of `PARTS`, those with events only; `rollRows`, `keyNames` and `strumPaces` over the whole loop give the parts. A bar is as wide on every line, so a last line of fewer bars ends early, and a loop of one to three bars fills the page's width. The grid closes with a `bar` line at the line's end.
- A note that crosses a line's end is cut there and goes on at 0 of the next.

- [ ] **Step 1: Write the failing tests.** `gridLine`: 4/4, 3/4 and 6/8 in sixteenths, triplets and 1/32. Layout, written out: 1, 4, 5 and 16 bars; a held chord over bars 4 and 5 (tied) is on both lines; a part off; Strum's own starts and its paces; rows and names alike on every line. `layout-all.test.ts`: over every time signature, rate, gate and Strum with three parts on, the notes of all lines, joined where cut, are exactly the sequence's events: pitch, start and end.
- [ ] **Step 2: Run** `npx vitest run --project unit src/core/print src/core/readout`; they fail. **Step 3: Implement.** `RollNotes`' tests pass unchanged.
- [ ] **Step 4: Run** `npm run fix && npm run check`. **Commit** `Lay every part out for paper`.

### Task 10: The page and its address

**Files:**
- Create: `print.html`, `src/print.ts`, `src/state/address/{address,index}.ts`, `src/state/address/address.test.ts`, `src/ui/{PrintPage,PrintRoll,PrintBar,ExportCard}.svelte`, `src/ui/print-copy.ts`, `src/ui/{PrintPage,PrintRoll,ExportCard}.test.ts`
- Modify: `src/ui/themes.ts`, `src/ui/themes.test.ts`, `scripts/theme-html.ts`, `scripts/theme-html.test.ts`, `vite.config.ts`, `vitest.config.ts`, `src/ui/{MenuCard,DetailView}.svelte`, `src/ui/{card-copy,reveal.svelte}.ts`, `src/ui/{MenuCard,DetailView}.test.ts`, `tests/lint/rows-groups.ts`, `AGENTS.md`, `README.md`

**Interfaces, produced:**
```ts
// $state/address
/** What follows the `#`: the record with its name, as JSON in base64url. */
export function addressOf(name: string, content: LoopContent): string;
/** Takes the text with or without its `#`. */
export function readAddress(hash: string): { readonly status: 'read'; readonly name: string; readonly content: LoopContent } | { readonly status: 'newer' | 'damaged' };

// themes.ts
/** The colours of a page: a theme, or the page to print, which is none (ADR 0033). */
export interface PageColours { readonly id: string; readonly scheme: 'dark' | 'light'; readonly themeColour: string; readonly colours: Readonly<Record<string, string>> }
export interface ThemeDef extends PageColours { /* id: ThemeId, name and the tokens as today */ }
export const PRINT_PAGE: PageColours;   // id 'print', tokens print-paper, -text, -muted, -black-row, -bar, -count, -step, -chords, -arp, -bass
```
- **Address:** UTF-8 through `TextEncoder`, so accents and emoji hold. The name is read with `nameIn`.
- **Entry:** `print.ts` finds `#page`, and mounts `PrintPage` with `{ catalogue: SYNTH_CATALOGUE, homeScreen }`: whether `navigator.standalone` is true, a property that TypeScript's DOM types lack, declared as `src/playback/audio-session/navigator.ts` declares its own. It imports no store, no player and no engine. It joins `COVERAGE_EXCLUSIONS`, and `build.rolldownOptions.input` names both pages. Links between them are relative: `./print.html#…` and `./`.
- **Colours and base styles:** `ThemeDef` gains `themeColour`, its `ink`, so that `themePage` and `applyTheme` take any `PageColours`. The page does not mount `Theme.svelte`, which paints it with the app's tokens: `PrintPage` has its own `:global` base styles (margins, font, body colours, a `visually-hidden` and one 44px button and link style). Its component tests apply `PRINT_PAGE` first and the default theme after, since `test-setup.ts` applies only that.
- **Theme plugin:** `themeHtml` takes a `PageColours` and the file's name for its errors; the plugin writes `DEFAULT_THEME` into `/index.html` and `PRINT_PAGE` into `/print.html`.
- **`PrintPage`** reads `location.hash` and again on `hashchange`; `arrangeLoop` and `printLayout` make the rest. No chords or no part on is the same as damaged. `document.title` is the name, or `Astrochord` under a message. Heading: the name, then `loopLine`; footer `C3 is middle C`. In a Home Screen app the button copies `location.href`, and a status says `Copied.` or `Couldn't copy the address.`
- **`PrintRoll`,** one SVG per part and line, measured in points at 538 wide, A4's width inside margins of 10mm: a row 8 high, the text 7.5, 31 for the key names at the left, 24 above for the part's label and the bars' titles (`barTitle`), 0.75 the least width of a note, notes set in 0.75 from their row's edges. Shading, notes and lines are SVG shapes, which print whatever the window says of backgrounds. Its size is `width: min(100%, calc(165mm * ratio))` with `break-inside: avoid`: the tallest roll found over all keys, scales, sounds, orders and lengths has 50 rows (D♭ major triads, `Fm D♭` repeated, Electric piano, Pedal over two bars, three octaves), 150mm on upright A4 and 154mm on Letter, so only sideways paper narrows it. `@page { margin: 10mm }`. On screen it has a least width of 36rem in a box that scrolls sideways, which takes the keyboard's focus and has the roll's name.
- Labels: `Arp · 1/16T, Short` from `fittedRate` and `ARP_GATE_LABELS`; the strum's from `GAP_NAMES`. Each SVG has `role="img"` and its `barTexts` in a hidden list, as the large roll has.
- **`ExportCard`,** detail kind `export`, title and third menu entry `Export`: the link follows the working loop, with `shelf.name` and `contentOf`. Without chords or with every part off a disabled button stands in its place, with its reason.
- `AGENTS.md`: `src/print.ts` in the wiring (it starts no app, opens no storage and makes no `AudioContext`); rule 8, the page's colours in `themes.ts`, which are no theme, and the plugin's two pages. A lint row proves that `src/print.ts` may not create an `AudioContext`.

- [ ] **Step 1: Write the failing tests.** Address: there and back, with accents, emoji, markup and 16 chords, under 3,000 characters; cut short by one and by half, a character that base64url lacks, a value changed by hand to one there is not, empty, a version 2. Page: what is on it for a strummed ballad and for three parts with 1/16T; every mark of the layout drawn; each message; a changed hash redraws; a name of markup as text; 320px with no overflow of the page; the Home Screen button, copied and refused; no `getItem` and no `AudioContext`; every text at least 7 points at A4's width, for the tallest roll. `themes.test.ts`: on `print-paper` and `print-black-row`, text and muted reach 4.5 and the parts' colours 3. Export card: the address opens the working loop, follows a change, carries the kept name or the suggested one; every part off, and on again; a loop rolled on an empty page, Export opened, then Undo with it open: `Add a chord first.`
- [ ] **Step 2: Run** them; they fail. **Step 3: Implement.** README: the page to print.
- [ ] **Step 4: Run** `npm run fix && npm run check && npm run build`; `dist/print.html` is there with its colours, and its scripts hold no Tone.js. **Commit** `Open a page with every roll to print`.

### Task 11: In every browser

**Files:**
- Create: `tests/e2e/{saved-loops,print-page,print-paper}.test.ts`

- [ ] **Step 1: Write the tests,** in all six projects, each file with `watchPage`:
  - Save a loop, change its key and a level, reload, open the saved one: key, lanes and level are its own; Undo brings the change back.
  - Back up (`waitForEvent('download')`), clear the storage, reload, restore the file: the same names in the same order.
  - Open the page: a new tab with the loop's name as title and a roll per part; reload it, the same; the app's tab, in front again, still plays, and made one `AudioContext`; the page made none.
  - The menu's three entries and Your loops at 320px: touch targets and no overflow.
  - Chromium: rename, with a composition under way through CDP's `Input.imeSetComposition`; the Enter that the input method takes (`Input.dispatchKeyEvent` with `{ type: 'rawKeyDown', key: 'Process', code: 'Enter', windowsVirtualKeyCode: 229 }`, then `Input.insertText` with the word) saves nothing, and `keyboard.press('Enter')` after it does. A plain Enter during the composition would submit, which no input method causes.
- [ ] **Step 2: Write `print-paper.test.ts`,** Chromium desktop only (`test.skip` with the reason): the 50-row arpeggio of Task 10 at 1/32, with 16 bars and three parts. For A4 and Letter, upright and sideways: with print media and the viewport at the paper's size inside its margins, no figure is higher than the page; and `page.pdf` gives the number of pages (`/Type /Page` in the file, not `/Type /Pages`) that filling pages with those whole figures, in order and with the heading and the footer, comes to.
- [ ] **Step 3: Run** `npx playwright test saved-loops print-page print-paper --trace off`, then `npm run check` and `npm run test:e2e -- --trace off`. Fix what fails. **Commit** `Test saved loops and the page in browsers`.

## After the tasks

- Branch review, looking first for what is missing between tasks: every row of section 6's table reaching the page; every field of `Parts` in the record, the address, equality and Undo.
- The pull request lists what the owner has to try (section 9's last paragraph, and from section 8: printing from Safari on a Mac and an iPhone, copying the address in the Home Screen app, whether an iPhone plays on behind the page; renaming with a Japanese keyboard in Safari; opening a loop where a part was silent), and says that `SoundEngine.setGain` gained an optional time, which ADR 0027's method did not have.
