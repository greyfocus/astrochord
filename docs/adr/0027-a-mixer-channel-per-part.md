# 0027. A mixer channel per part

- **Date:** 2026-12-23
- **Status:** Proposed
- **Amends:** ADR 0022 (a note names its channel, engines get
  `setGain`, and the damper rule applies within a channel) and ADR 0024
  (`releaseAll` narrows by channel instead of by sound)

## Context

The UI redesign gives every part a level (section 8.1): a slider from
silent to full that changes loudness only. The notes, their velocities
and the display stay the same. It should act at once while the loop
plays, on a pad chord that is already sounding too.

The engine cannot do that today:

- A note carries a sound but not a part, and the engine has one gain per
  sound. Both parts may play the same sound, so turning that gain down
  would turn both down.
- ADR 0022 treats notes of one sound as one instrument: a repeated pitch
  damps the earlier note, whichever part played it, and `core` applies
  the same rule to what it shows. With both parts in one sound, a chord
  note that the arpeggio also plays is cut short or left out. With the
  arpeggio's level at silent, that chord note would then be heard from
  nobody, and the level would have changed the notes after all.
- A tapped chord or a Hear button plays outside the loop. It uses the
  chord part's sound, but it must be heard when that part is off or
  silent, or the chord buttons would seem broken.

ADR 0022 left per-part mixing out of scope and expected it as an added
optional method or `SoundNote` field.

## Decision

- **A channel is one player with an instrument of its own.** `Channel`
  is a closed union in `playback/player`: every `Part`, and `'preview'`
  for what is heard outside the loop (taps, inserts, Hear). `SoundNote`
  gets a required `channel`. The player sets it: a loop note's channel
  is its part, a preview's is `'preview'`.
- **`SoundEngine.setGain(channel, gain)`** sets a channel's linear gain,
  from 0 to 1. It works before any sound is loaded, reaches notes that
  are already sounding, holds for later ones in any sound, and moves
  over a few hundredths of a second so that it does not click. A channel
  starts at 1. It never changes a note, its velocity or its timing.
- **The player turns a level into a gain.** `Player.setLevel(part,
  level)` applies one curve, the level squared, since a straight line
  puts nearly all of the audible change at the bottom of the slider. All
  engines then follow one curve, and it is tested without audio. The
  preview channel stays at 1.
- **The damper rule applies within a channel.** A note on a pitch still
  sounding releases the earlier one only in the same channel and sound,
  in `NoteLedger` and in `core`'s damper alike. Two parts in one sound
  are two instruments: a note both play is shown in both lanes and heard
  from both.
- **`releaseAll(time, channel?)`** takes a channel where ADR 0024 has a
  sound. The player compares a changed loop part by part, sounds
  included, and releases the parts that changed. Changing one part now
  leaves the other ringing even when both use one sound.
- **Both are required, not optional.** An engine without `setGain` would
  leave the level slider doing nothing. The synth engine and the fake
  engine are the only two, and both get it.

- **Changing the loop ends a preview.** `setSequence` already drops the
  notes that have not started, previews included; now it also releases
  the preview channel. A chord tapped before a change of key never rings
  over the new key.

The synth engine's gain nodes become one per channel instead of one per
sound. A tapped chord no longer cuts the loop's same notes, which adds to
the peaks, so the engine lowers its output gain enough that nothing is
louder than before. In a prototype with the electric piano (Chromium,
sevenths, Spread, Pulse, quick taps over the loop) the highest peak, as a
multiple of full scale, went from 1.02 to 1.09 at today's 0.7; 0.6 brings
it to 0.94, about 1.3 dB quieter. The figure stays the engine's to tune.

This does not cure Soft pad, which distorts today: a held Spread seventh
peaks at about 1.9 times full scale with no other part playing. The bass
line package (R3) owns that, as its spec says, since a third part changes
the sum again. All channels meet in the engine before its output, which is
where a limiter or a lower gain would go.

Everything else in ADR 0022 and ADR 0024 stands.

## Consequences

- A level acts at once and changes no note, so the screen and the sound
  still agree (ADR 0006, rule 7).
- With one sound for both parts, the Chords lane no longer loses the
  notes the arpeggio also plays, and those notes sound a little fuller.
- A tapped chord rings over the loop instead of cutting its notes short,
  and ends early when the loop changes under it.
- A new part gets a channel by being added to `Part`.
- Sound shaping per part (redesign, section 8.2) can tell the parts apart
  by channel. Its own ADR decides how.

## Alternatives considered

- **Scale the velocities.** No change to the interface, but a level would
  then change the velocities, which the redesign rules out. A sampled
  piano would switch to its softer recordings, and a held chord would not
  follow the slider.
- **A gain on each note.** A held chord would keep the gain it started
  with, so the slider would seem late by up to a bar.
- **One engine per part.** Nothing to add to the interface, but every
  sound that both parts use would be loaded and kept in memory twice, and
  Tone.js allows one engine per app.
- **Keep the damper rule across parts.** No change to one-sound loops, but
  the level could then silence a note the other part should play.
- **Previews on the chord part's channel.** One channel fewer, but the
  chord buttons would be silent when the chord part is.
