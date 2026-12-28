# 0032. Notes carry their envelope

- **Date:** 2026-12-27
- **Status:** Accepted
- **Amends:** ADR 0022 (a note carries its envelope, a sound publishes
  its own, a repeated pitch takes over a long tail, and a second test
  file may render offline), ADR 0023 (a sound's own envelope is no
  longer private to its engine) and ADR 0027 (how soon a preview is
  silent after a change)

## Context

The UI redesign gives each part a **Shape** (section 8.2, issue #24):
`Natural`, `Short`, `Soft`, `Long tail`, or `Custom` with four sliders
for attack, decay, sustain and release. It leaves to an ADR how that
crosses the player interface.

Today each sound's envelope is fixed inside the Tone.js engine
(`synth-sounds/voices.ts`), and nothing outside knows it. Three facts
shape the decision:

- **Custom starts from the values of the shape before it.** So the page
  has to know the envelope a sound was made with.
- **A note cannot change its envelope half way** without a jump in
  loudness, and the New idea dice replace the whole loop at the next
  step: until then the old loop's notes need the old shapes, and from
  then on the new loop's notes need the new ones.
- **Long tails cost processing power.** In a prototype with the fastest
  loops of the sound output test, today's sounds have up to 104 voices
  ringing at once. A tail of 1.5 seconds more makes it up to 204, and
  the longest Custom one 214. An electric piano voice takes about 1% of
  one core of the test machine, so such a loop would need more than a
  whole core there, and a phone has less.

## Decision

- **An envelope is plain data in `core`:** attack, decay and release in
  seconds, and sustain from 0 to 1 of the note's peak. A shape is one of
  the four names or an envelope of the user's own. A pure function in
  `core` turns a shape and a sound's own envelope into the envelope to
  play.
- **`SoundInfo` gains `envelope`,** required: how loud the sound is over
  a note as it was made. A sampled sound, whose recording already has
  its own attack and decay, publishes the shortest attack a shape may
  have (0.001 seconds), full sustain and the release its engine uses.
  Every envelope a shape gives is held within the sliders' ranges, so
  that Custom can start from any of them.
- **`SoundNote` gains `envelope`,** required. The engine plays the note
  with it, and the note keeps it to its end. The engine never hears of
  shapes, so every engine follows one set of them, tested without audio.
- **The player resolves shapes.** It holds one shape for each part and,
  as it hands a note over, works out its envelope from the part's shape
  and the note's sound. A new shape reaches the notes handed over from
  then on, so it is heard up to the lookahead (0.1 seconds) late, and
  no sounding note is cut or struck again.
- **A shape changes no note event,** like a level (ADR 0027): not its
  pitch, length or velocity, nor what the screen shows.
- **Loudness only.** What the envelope of a sound's brightness does (the
  bell of the electric piano, the bite of the pluck) stays with the
  engine.
- **A repeated pitch takes over a long tail.** When a note starts on a
  pitch that an earlier note of the same channel and sound still sounds,
  held or already ended, and the earlier note's release is longer than
  the sound's own, the engine fades the earlier note out over the new
  note's attack, though never faster than 0.1 seconds or slower than
  0.4. A piano does the same: a string has one sound at a time. By
  calculation this keeps the loops above at no more than 41 voices. Played
  through the real player, which hands notes over early and takes voices
  back a little late, the electric piano at 1/32 had 51 out at once,
  against 90 in today's envelope, with no click. Notes with the sound's
  own release or a shorter one ring as they do today.
- **Previews use the chord part's shape,** as they use its sound, so a
  tapped chord sounds as it will in the loop. The level still does not
  apply to them.
- **`src/ui/sound-shapes.test.ts` may create an `OfflineAudioContext`,**
  by that exact path, beside `src/ui/sound-output.test.ts`: the two
  would not fit in one file.

Everything else in ADR 0022, 0023 and 0027 stands.

## Consequences

- A shape cannot leave a hanging or half-shaped note, since nothing
  changes while a note sounds. A chord held for a bar takes a new shape
  at its next strike.
- The old loop's last notes keep their envelopes when an idea takes
  over, because the envelope travels with the note.
- Every test double, fixture and expected `SoundNote` gets an envelope.
- The four envelopes move from `voices.ts` to the synth catalogue. The
  engine keeps those of brightness.
- Stop, and a change of loop, release long tails like any other note,
  so they ring on for up to their release. At the longest, 3 seconds,
  the sound is 60 dB down after 1.8. That includes a tapped chord:
  ADR 0027 says it never rings over a new key, and what holds from now
  on is that it is released at the change and fades by its shape.
- Just above a sound's own release there is a step: a repeated pitch
  stops ringing over itself, so on a fast loop a slightly longer release
  can sound a little drier. On pitches that are not repeated, longer is
  always longer.
- A sample engine applies the envelope as a gain over its recordings.

## Alternatives considered

- **`setEnvelope(channel, …)`, like `setGain`.** Smaller notes, but the
  engine would have to know which notes came before a change: the old
  loop's notes handed over again while an idea waits for the next step
  would get the new shape.
- **The shape in the note events of `core`.** The sequence would then be
  arranged again, and the sounding notes compared, at every movement of
  a slider, for something no view shows.
- **The engine resolves the shape's name.** Each engine would need its
  own table, and the page a second one for the sliders.
- **Envelopes relative to the sound,** such as "twice the release". No
  field on `SoundInfo`, but the sliders could not show times, and a
  pluck's sustain of 0 cannot be scaled.
- **A limit on the number of voices,** dropping the oldest. It bounds
  every case, but drops notes that differ from what is shown, and
  choosing which to drop is harder than the piano's own rule.
- **A shorter longest release instead of the takeover.** Even today's
  1.2 seconds gives 86 voices at the fastest arpeggio, so any tail worth
  hearing would be too long.
