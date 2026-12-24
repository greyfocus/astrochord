# 0028. Notes between the steps

- **Date:** 2026-12-24
- **Status:** Accepted
- **Amends:** ADR 0022 (how notes that start between two steps are
  handed over) and ADR 0024 (what joins again after an edit)

## Context

Time in `core` is counted in steps of a sixteenth note, and a note
starts on a whole step: `NoteEvent.step` is an integer, the player goes
from step to step and hands over the notes of each, and the grid shows
one cell per step. Triplets and 1/32 notes start between steps, at
thirds and halves of one.

## Decision

- **The step stays a sixteenth.** Bars, loop lengths, chord rhythms, the
  bass and the player's timeline keep counting in whole steps.
- **A note starts at a `Position`,** which may lie between steps.
  `NoteEvent` and the arpeggio's notes carry a start of that type in
  place of a whole step. `Position` and `Duration` already allow
  fractions, and the playhead already uses the first.
- **Starts are exact on whole steps.** A start is computed from the
  note's index and its rate as one division, never by adding up
  fractions, so a note that belongs on a whole step lies exactly on it.
- **Everything else is compared with one tolerance.** The end of a note
  is a sum and may miss the next start by a rounding error. `core/time`
  holds one named tolerance, far below the shortest note, and the
  helpers that use it: whether a note covers a place, whether it ends
  before another starts, and which cell or step a place falls in. No
  other code compares fractional times itself.
- **The player hands over a step's notes together,** those that start in
  it before the next one, each with its own time.
- **An edit between two steps** cancels the notes that have not started
  yet, as today, and the player hands over the new sequence's notes that
  are still to come in the current step. Which parts changed is judged
  at the exact position, so a note that began between steps counts as
  sounding. Only notes that started before the edit may join again at the
  next step, so none is struck twice.
- **A tempo change between two steps** starts at the next step, as today.
  The notes still to come in the current step keep the times of the old
  tempo. One that lasts past that step ends there and joins again with
  the new length, as every sounding note does.
- **After a late tick,** a note still to come in the current step is
  handed over too, not skipped with the steps that have passed.

## Consequences

- The rhythm and bass tables, saved sessions and most tests stay as they
  are.
- Code that takes a start for a whole step must change: the player's
  grouping, joining and comparing of parts, the damper, the step grid,
  the notes sounding at a place, the roll's text, and the roll's room
  after a note, which today rejects a fraction. Plain arithmetic on a
  start still compiles, so the type checker does not find all of these;
  tests with triplets must.
- The sound engine's interface does not change: it already takes times
  in seconds.
- A later swing setting can use the same starts.

## Alternatives considered

- **A finer step** (a sixth of a sixteenth, 96 to a bar, which holds
  triplets and 1/32 as whole numbers). All arithmetic stays whole, but
  every table, meter, grid and test counted in sixteenths changes, and
  the player wakes six times as often for nothing.
- **A whole step plus an offset field.** Few changes, but any code that
  forgets the offset silently shows or plays the note in the wrong
  place. With one start there is nothing to forget.
- **Triplet rates as a loop with its own step length.** The parts would
  no longer share one timeline.
