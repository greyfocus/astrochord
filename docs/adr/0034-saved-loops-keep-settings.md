# 0034. Saved loops keep settings, not notes

- **Date:** 2026-12-27
- **Status:** Proposed
- **Amends:** ADR 0002 (state may leave the device in a file)

## Context

Users will keep loops for months. The working loop is stored as
settings: chords as degrees, and for each part its pattern, sound and
seed. The notes are worked out from them each time. When a later version
works them out differently, a stored loop sounds different. One loop
that lasts from visit to visit hardly shows this. A collection does.

## Decision

- **A saved loop is a set of settings,** in the record that the working
  loop already uses, with a name, a date and an identity. What it plays
  never changes after it is saved; its name can.
- **It names its sounds.** A part's sound is saved as the one that
  played, never as "the default", so that a new default changes nothing.
- **A saved loop keeps its notes.** These may not change what settings
  saved before play: a rhythm, a pattern, a voicing rule, the use of a
  seed, a sound's range, or the default given to a field that an older
  record lacks. Where a change is meant to sound different, it is a new
  option, a new sound or a new field, and old records read as the old
  behaviour, as Lift does. There are two exceptions: the correction of a
  plain mistake, whose pull request says so, and a sound that was
  removed, whose replacement may have another range.
- **Nothing is guessed when a saved loop is read.** A missing field gets
  its default, as in the working loop. A value that this version does
  not know, such as a rhythm added later, makes the loop unreadable: it
  is left as it is and the user is told. Only a level falls back to
  full, since it changes no note.
- **A change to the list leaves the other loops' records as they are
  stored,** fields it does not know included, and so do a backup and a
  restore, so that an old page still open in a tab cannot strip what a
  newer one saved.
- **Loops may be copied to a file and added from one.** The file is the
  user's own copy. There is still no server, account or sync.

## Consequences

- A few saved loops with the notes they give are kept as test data. A
  change that alters them fails a test and has to be decided on.
- Old ways of working out notes stay in the code as long as an option
  can select them.
- An opened loop can be edited like any other, since nothing is lost.
- The quality of a synthesised sound may still change; only notes are
  promised.

## Alternatives considered

- **Keep the notes.** They would never change, but an opened loop could
  be played and not edited, or would need both notes and settings, which
  can disagree.
- **Keep the settings and the version of the rules.** Exact, but every
  old version of the rules has to stay in the code.
- **Promise nothing.** Simplest, but a loop kept because of how it
  sounds is worth keeping only if it still sounds so.
