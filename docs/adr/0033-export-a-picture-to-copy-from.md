# 0033. Export a picture to copy from

- **Date:** 2026-12-27
- **Status:** Proposed
- **Amends:** ADR 0011 (no file export), ADR 0003 (exports are out of
  scope) and ADR 0026 (a set of colours that is not a theme)

## Context

ADR 0011 left file export out of v1 and made the display something to
copy notes from by hand. Copying needs the app open, on the same loop,
one part at a time. Since then loops have grown to 16 bars and three
parts.

The owner wants a loop in a form that people can read, to enter it in a
DAW later. A MIDI file is wanted too, but after that.

## Decision

- **The first export is a PNG picture of the piano roll,** with every
  part that plays. A DAW's note editor is a piano roll too, so what is
  copied looks like what is read.
- **Every export comes from `core`'s note events,** the sequence that is
  played and shown (ADR 0006, rule 7). It leaves out no note and moves
  none.
- **`core` lays the picture out; `ui` draws it** and hands the file to
  the browser. This needs no package.
- **The picture has colours of its own,** light, for paper. They are
  named values in `src/ui/themes.ts`, like every colour, but not a theme
  the user can choose. Their contrast is tested as a theme's is.
- **It stays a toy** (ADR 0003): one button, with nothing to set.
- Web MIDI output stays out, and middle C stays C3.

## Consequences

- A MIDI file can follow under this decision, with a spec of its own.
- A new kind of note event must be given a place in the picture.
- `AGENTS.md`, rule 8, says where the picture's colours are, in the
  commit that adds them.

## Alternatives considered

- **Sheet music first.** Needs a notation package, and rules for writing
  strums, ties and short notes. Entering it in a DAW means translating
  it into a piano roll.
- **A MIDI file first.** Exact, and nothing to enter by hand, but the
  owner put reading first.
- **PDF.** Needs a package, or the browser's print dialog. A PNG prints,
  and opens anywhere.
- **SVG.** Sharp at any size, but many phone apps do not show it.
- **Text, such as a list of notes.** Easy to make, and the app has one
  for screen readers, but slow to turn into notes on a grid.
