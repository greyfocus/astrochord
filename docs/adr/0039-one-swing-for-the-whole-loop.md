# 0039. One swing for the whole loop

- **Date:** 2026-12-30
- **Status:** Accepted
- **Amends:** ADR 0006 (rule 7: the sound may follow a new swing by up
  to an eighth note), ADR 0011 (notes are always on the grid), ADR 0024
  and ADR 0028 (when edits and changes of tempo take over in a loop with
  swing) and ADR 0029 (swing no longer stays out, and how a strum and
  swing go together)

## Context

ADR 0029 left swing out because it moves whole steps, for all parts
together, and so needs a decision of its own. The
[drum part](../specs/2026-12-30-drum-part.md) brings the need: beats
such as Boom bap sound stiff when they are played straight. The owner
asked for swing to be part of that work.

The MPC, and much that came after it, states swing in one way. The
sixteenths are taken in pairs, and the second of a pair starts at a given
percentage of the pair: 50% is straight, and about 67% gives triplets.

ADR 0028 already lets a note start between two steps, and ADR 0006,
rule 7, has the views draw what plays.

## Decision

- **Swing is one setting of the loop,** beside its tempo: Off, 54%, 58%,
  62% or 66%. It is off by default, and applies to every part alike.
- **It moves the second sixteenth of each pair,** in every time
  signature. The pair's own start stays, so no start on an eighth note
  moves. Within a pair the places between are stretched evenly to match:
  at 58% the first half of the pair takes 58% of its time. So 1/32 notes
  keep their order and never fall together. The end of a note moves as a
  start at that place would.
- **A part swings when one of its notes starts between two eighths.** One
  that has no such note is left exactly as it is, its ends too. For a
  strum, the start of its strike counts.
- **Triplets stay where they are:** in 4/4 and 3/4, an arpeggio at a
  triplet rate and a beat written in triplets. They have their own feel
  already, and a pair of sixteenths means nothing to them. In 6/8 those
  rates play sixteenths or eighths, and swing as such.
- **A strum moves as a whole.** Its strike moves, and the gaps between
  its notes keep their size, which is chosen as if there were no swing.
- **`core` does it, last.** Everything is arranged on the straight grid
  as today, and one function then gives each event its swung start and
  length. `core` can also give the straight start and length back. No
  pattern and no sound engine knows of swing.
- **Views draw the swung places, and count the straight ones.** Rolls
  show a note where it sounds, and for a part that swings every line
  within a pair moves too, so that a note still stands on its line. Step
  grids and text give the straight step and length, and say the swing in
  words beside them. At 66% or less, a note on any grid the app has stays
  inside its own cell, strums aside, whose cell is that of their strike.
- **A new swing is heard from the next eighth note on.** Up to there the
  old one holds, so no pair is played half in each. The views show it at
  once. A note that sounds across that moment sounds on and is not struck
  again, even where the new swing gives it another start.
- **In a loop with swing, notes join again at eighths only.** After an
  edit or a change of tempo, the notes of the parts it touches join
  again at the next whole step today (ADR 0024, 0028). With swing, that
  is the next eighth, the one place where nothing has moved. At the step
  between, the end of the note before would still sound and be struck
  again. The old notes sound on until that eighth, are released there,
  and the new ones join there. Notes that have not begun change at once
  after an edit, as today.
- **The player gets one new way to change loops:** at the next eighth.
  There, notes that differ by the swing alone sound on. An edit or a
  change of tempo made while a swing waits takes hold at the same eighth,
  and a part that the edit changed is released and joins again, as after
  any edit. Stop drops the waiting loop, and a new loop takes its place.
- **A loop saved without a swing has it off** (ADR 0034).

## Consequences

- A loop can be copied by entering its notes as the grid shows them and
  setting the same swing. A tool that treats 1/32 notes differently
  between the sixteenths will place those a little apart from the app's.
- A MIDI export has swung times, and should name the swing.
- Code that compares a place in a cell with a note's end must use the
  cell's swung place. The type checker does not find it; tests with a
  swung loop must.
- An edit of a sounding part is heard up to an eighth later than in a
  loop without swing. At 40 BPM that is 0.75 seconds at most.
- Triplets against swung sixteenths rub a little, as on any drum
  machine. That is the user's choice to make.
- `AGENTS.md` (rule 7 of the architecture) says how grids show swing, in
  the commit that builds it.

## Alternatives considered

- **Swing for the drums alone.** The hats would fall beside the
  arpeggio's sixteenths instead of on them.
- **A swing for each part.** Lets parts pull against each other, but it
  is four settings for a feel that most loops share.
- **Swinging the eighths,** or a choice of both. It suits jazz, for which
  the Swing ride beat and triplet arpeggios exist. A second kind can be
  added as a further choice, without changing this one.
- **A slider from 50% to 75%.** The steps between cannot be told apart by
  ear, and beyond 66% the late note begins to sound like a mistake.
- **In the sound engine or the player only.** The page would show notes
  where they do not sound, against ADR 0006, rule 7.
