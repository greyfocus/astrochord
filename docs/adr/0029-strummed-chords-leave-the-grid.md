# 0029. Strummed chords leave the grid

- **Date:** 2026-12-25
- **Status:** Accepted
- **Amends:** ADR 0011 (notes are always on the grid)

## Context

ADR 0011 keeps every note on the grid, so that what is shown can be
copied by hand. ADR 0028, part of the longer arpeggios work, allows
notes between the sixteenth steps for triplets and 1/32 notes, which are
finer grids that a DAW or a sequencer also has.

A strum starts a chord's notes one just after another. It is one of the
main ways to play a chord, and it cannot be written on a step grid: the
offsets are what makes it a strum.

## Decision

- **The chord part may be strummed.** It is a setting the user picks,
  and it is off by default. Off, every chord note stays on its step.
- **The offsets are exact and few.** The lowest note starts on the step,
  and each higher one starts a fixed gap later: a 1/32 note (half a
  step) or a 1/128 note (an eighth of one). They are fractions of a
  step, not milliseconds, so they can be written down, hold at every
  tempo and need no clock in `core`. Nothing is random.
- **Short strikes take the small gap.** Where the larger gap would start
  the last note after the middle of the strike, the strike uses the
  1/128 note instead, so one bar can hold both.
- **Strummed notes are ordinary note events** with a start between
  steps (ADR 0028). Rolls, keyboard and sound use those starts.
- **The step grid shows the plain chord.** It puts all notes of a strum
  in the square where the strum starts, and says in words that they are
  strummed and how far apart they are. The large roll's text list does
  the same. No other view simplifies a start.
- **Swing and random timing stay out.** They move whole steps, for all
  parts together, which is a decision of its own.

## Consequences

- The user can still copy the plain chord from the grid, and add the
  strum by hand or with their own tool's.
- The gap in time follows the tempo: a Slow strum's is 78 ms at 96 BPM
  and 188 ms at 40.
- The code that builds the step grid must know which notes belong to one
  strum. It cannot work this out from a start alone.
- This work needs ADR 0028's code first.

## Alternatives considered

- **Leave strum out,** and let users add it in their own tool. Copying
  stays simplest, but the loop cannot be judged by ear with it.
- **Gaps in milliseconds,** as a hand plays. More even across tempos,
  but the offsets become odd fractions of a step that nobody can copy,
  and the notes would depend on the tempo.
- **Strum in the sound engine only.** The notes would stay on the grid
  on screen but not in the sound, against ADR 0006, rule 7.
- **A finer step grid for strums.** 128 squares a bar cannot be read.
