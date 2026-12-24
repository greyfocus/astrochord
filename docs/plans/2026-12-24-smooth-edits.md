# Smooth Edits Implementation Plan

> **For agentic workers:** Follow the phases in `AGENTS.md` (ADR 0014). Steps use checkbox (`- [ ]`) syntax. The task's commit ticks its boxes.

**Goal:** No task longer than 100 ms when the chords or the key change while a loop plays on a slow phone.

**Architecture:** A generic `VoiceStock` beside the synth engine keeps voices for reuse and builds a few ahead. `engine.ts` takes voices from it and gives them back; `voices.ts` says how a Tone voice is reset. `damped` in `core` becomes one pass. The `SoundEngine` interface does not change.

**Spec:** `docs/specs/2026-12-24-smooth-edits.md`.

**Branch:** `claude/project-thread-5zoi2a`, the name the cloud environment requires.

## Global Constraints

- Values: 12 spare voices per sound, one built every 20 ms, 32 notes per voice, all named constants (ADR 0023).
- Only Tone's public API, by deep path (ADR 0022). No new package.
- `voice-stock.ts` imports no Tone, is unit-tested and is not a coverage exclusion.
- `SoundEngine`, `NoteLedger` and the player do not change.

## Review Focus

- A voice in the stock is never still sounding, and is never in the stock twice.
- `load` runs again on every tap: it must not drop or double the spares.
- A cancelled note followed by an earlier one on the same voice: Tone's timelines refuse to go back in time unless they were cleared.
- No timer survives `dispose`, and a `load` that arrives after it starts none.
- The reset, where Tone has two traps. An envelope's `cancel` must be given a time above Tone's own tolerance (`EPSILON`, 1e-6), or it also drops the value set at 0, and Tone then believes the envelope stands at 1 and skips the attack. A pitch signal left at the last note's pitch shifts the phase of the next: drop all its events and set its first value again at 0.

---

### Task 1: One pass in the damper

**Files:** Modify `src/core/arrangement/damper.ts`, `damper.test.ts`.

- [ ] **Step 1: Write tests** that pin the rule on hand-made events: a run of three on one pitch, two that start together followed by a third, and the same pitch in another part or sound left alone; and one that fails today: damping 4,000 events of one bar's shape reads each event's `pitch` a bounded number of times (count with a getter), not once per pair.
- [ ] **Step 2: Run** `npx vitest run --project unit src/core/arrangement`; only the last fails.
- [ ] **Step 3: Implement** one pass from the end with a map from part, sound and pitch to the next event. An index loop: `toReversed` is not in the ES2022 library.
- [ ] **Step 4: Run** `npm run fix && npm run check`; all pass.
- [ ] **Step 5: Commit** `Damp repeated notes in one pass`.

### Task 2: Use voices again

**Files:** Create `src/playback/synth-sounds/voice-stock.ts`, `voice-stock.test.ts`. Modify `engine.ts`, `voices.ts`, `src/ui/sound-output.test.ts`.

**Interface:**

```ts
interface StockedVoice { reset(): void; dispose(): void }
class VoiceStock<K, V extends StockedVoice> {
  add(key: K, create: () => V): void;        // again for a known key, or after dispose: nothing
  take(key: K): V;                           // throws for an unknown key
  giveBack(key: K, voice: V): void;          // resets, or disposes of a worn or orphaned voice
  remove(key: K): void;
  dispose(): void;
}
```

- [ ] **Step 1: Write the failing unit tests** with fake timers: takes the voice given back last, and one built ahead only after the used ones; resets it first; builds when empty; builds ahead to 12, one per 20 ms, the emptiest key first, then has no timer pending; starts again after a take; disposes of a voice on its 32nd return; `add` twice keeps the spares; a voice given back after `remove` is disposed of; `remove` and `dispose` dispose of the spares and leave no timer; `add` after `dispose` starts none.
- [ ] **Step 2: Write the rendered tests** in `sound-output.test.ts` for each sound of the catalogue: (a) a note plays out, the context is suspended after its release, the fake timers run, then another pitch plays; (b) a note at 0.5 s is cancelled and another pitch plays at 0.3 s; (c) as (a), but suspended in the middle of the note. Each matches the same second note from a new engine to within 0.001, and the count of `createConstantSource` calls, read after the timers have run, does not rise for the second note. The count fails today. The loops of that file move to `sound-loops-fixtures.ts`, to stay within the file limit. Update its comment on timers and the file's description in `AGENTS.md`.
- [ ] **Step 3: Run** both files; the new tests fail as expected.
- [ ] **Step 4: Implement** the stock; each voice factory makes a typed voice with its own `reset` (no `any`); voices are created unconnected and connected to their channel in `play`; `disposeVoice` disconnects and gives back; `unload` removes the sound's stock before its active notes go; `dispose` disposes of the stock.
- [ ] **Step 5: Run** `npm run fix && npm run check`, and `npm run test:e2e` in all six projects; all pass.
- [ ] **Step 6: Commit** `Use synth voices again instead of building each`.

### Task 3: Measure

- [ ] **Step 1: Measure** as the spec's section 5 says, three runs or more of each build, interleaved. No task of any run is longer than 100 ms, for playing with no edit, removing, adding or changing the key; report the median too. If one is, find the cause and fix it with a test.
- [ ] **Step 2: Render the reuse tests in WebKit** once with a throwaway Vitest configuration, since the component project runs only in Chromium and iPhones run WebKit.
- [ ] **Step 3: Put the numbers in the pull request**, and tick the boxes.
