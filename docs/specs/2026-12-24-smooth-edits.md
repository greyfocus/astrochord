# Smooth edits while a loop plays

- **Date:** 2026-12-24
- **Status:** Proposed; accepted when the pull request is merged
- **Note:** Frozen once approved, like every spec (ADR 0001).

## 1. Intent

On a slow phone, changing the chords or the key while a loop plays
hitches. The plans of [sixteen chords](../plans/2026-12-23-sixteen-chords.md)
and the [bass line](../plans/2026-12-23-bass-line.md) set a limit of
100 ms for the longest task, which is how far ahead the player hands over
notes (`LOOKAHEAD`), and both missed it. A longer task can also make
notes late.

**Goal:** with the bass plan's measurement (section 5), no task longer
than 100 ms while playing, removing a chord, adding one or changing the
key.

**Non-goals:** a different sound; another audio library.

## 2. Cause

Profiles of the edits (Chromium, processor slowed 4 times):

- **Building synths takes the most.** The engine builds a Tone.js synth
  for every note and disposes of it afterwards. One electric piano voice
  takes 4 to 6 ms, about half of it Tone merging its default options. An
  edit cancels the notes handed over ahead and plays them again, joins
  the held chord again and, for a tapped chord, adds a preview: often ten
  synths or more in one task. The same cost shows as a long task about
  once a bar with no edit at all.
- **`damped` in `core/arrangement`** compares every note of the loop with
  every later one, about 20 ms at 16 chords.
- **The lanes** know each note's mark by its step, pitch and part. Removing
  a chord moves every later note, so most marks are thrown away and built
  anew, about 15 to 20 ms.
- The rest is the browser's style and layout work, and closing the chord
  card. It stays.

## 3. Approaches

1. **Keep finished synths and use them again, with a few built ahead
   (chosen).** A note then costs a restart, about 1 ms. It stays inside
   the synth engine.
2. **Only build synths ahead.** Tried: a fast loop uses them up faster
   than a slow phone can spare the time to build them, and an edit then
   builds its own as before.
3. **Our own voices from plain Web Audio nodes.** Cheapest per note, and
   Tone.js could go. But ADR 0005 chose Tone's synths over this, and the
   sounds would have to be matched by ear. Not needed for the goal.

## 4. Behaviour

- Nothing the user sees or hears changes, except that the hitch goes. A
  note from a used voice sounds the same as one from a new voice.
- **A voice stock** in the synth engine (`voice-stock.ts`, which knows
  nothing of Tone) keeps silent voices per loaded sound:
  - Playing a note takes the voice put back last, or builds one when
    there is none.
  - A voice comes back when its release has died away, or at once when
    its note is cancelled before it starts. It is first disconnected from
    its channel, so that an idle voice costs the audio thread nothing,
    and reset to how it was built: oscillators stopped, every scheduled
    change of its envelopes and pitch dropped, and its pitch signal back
    at its first value, which sets the phase the next note starts in.
  - Voices built ahead are taken last, after the used ones.
  - A voice is disposed of after 32 notes. Tone never disconnects a
    voice's pitch signal from the oscillators of its earlier notes, so a
    voice used for ever would grow for ever.
  - While a loaded sound has fewer than 12 spare voices, one is built
    every 20 ms, each in a task of its own, the sound with the fewest
    first. Twelve covers an edit's burst: a tapped seventh, the held
    chord joining again and the notes handed over ahead.
  - Unloading a sound, and disposing of the engine, dispose of its voices
    and stop the building.
- **The damper** finds each note's next one in a single pass from the end.
  Its result is the same.
- **The lanes** know a note's mark by its place in the list, so an edit moves
  the marks there are.

## 5. Checks

- Unit tests for the stock, with plain objects as voices and fake timers.
- Rendered offline, for each sound: a note from a voice that has already
  played, from one whose note was cancelled, and from one taken back in
  the middle of its note (the context was suspended) matches the same
  note from a new engine, and no new voice was built for it.
- The measurement, by a throwaway script: Chromium at 390 × 844, the
  processor slowed 4 times, 16 sevenths, a 1/16 arpeggio over 3 octaves
  at 200 BPM, the bass in Octaves and Eighths; `main` and this branch in
  turn. The longest task of every run counts, not only the median. The
  numbers go in the pull request.
