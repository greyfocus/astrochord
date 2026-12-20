# Editable arpeggio seed

- **Date:** 2026-12-20
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). Builds on
  [More arpeggio patterns](2026-12-20-more-arpeggio-patterns.md), section 4.

## 1. Intent

Random and Invent play notes chosen from the arpeggiator's seed, and
Roll again draws a new one, but the seed is hidden. A producer who finds
a riff they like cannot note it down or get it back after rolling past
it. Showing the seed and letting them type one fixes that.

**Goals:** see the current seed; type a seed to hear its notes; keep the
roll.

**Non-goals:** a list of favourite seeds, sharing seeds, a seed per bar.

**Anti-goals:** a typo that silences or breaks the part; a box that
disagrees with what plays.

## 2. Approaches

1. **A number box next to Roll again (chosen).** One field, visible only
   where the seed matters.
2. A read-only seed with a separate "Enter seed" dialog: more taps for
   the same result.
3. Seeds as short words: friendlier to read out, but a new encoding for a
   toy that already saves the number.

## 3. Behaviour

- In Random and Invent, a text box labelled **Seed** (numeric keyboard on
  phones) sits after Roll again and shows the current seed in plain
  digits, with the hint `The same seed always plays the same notes. Note
  it down to get them back.`
- Typing a whole number from 0 to 4,294,967,295 (the seed range the app
  already saves) changes the seed at once, so the notes, the grid and the
  saved state follow. Digits only: no sign, decimal point, spaces or
  separators.
- Anything else, including an empty box, shows `Type a whole number from
  0 to 4,294,967,295.` under the box, marks the box invalid for screen
  readers, and keeps the last good seed playing.
- Roll again still draws a new seed, and the box then shows it, replacing
  any invalid text.
- Saving is unchanged: the seed is already part of the saved state.

## 4. Left to the builder

Where the seed's validity rule lives (one place, shared with loading a
saved seed), and the component's shape.
