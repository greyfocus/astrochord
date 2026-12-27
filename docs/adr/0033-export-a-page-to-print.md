# 0033. Export a page to print

- **Date:** 2026-12-27
- **Status:** Proposed
- **Amends:** ADR 0011 (no file export), ADR 0003 (exports are out of
  scope), ADR 0026 (a set of colours that is not a theme) and ADR 0002
  (a loop may stand in an address)

## Context

ADR 0011 left file export out of v1 and made the display something to
copy notes from by hand. Copying needs the app open, on the same loop,
one part at a time. Since then loops have grown to 16 bars and three
parts.

The owner wants a loop in a form that people can read, to enter it in a
DAW later, and proposed a page with only the piano roll, which the
browser prints or saves as a PDF. A MIDI file is wanted too, but after
that.

iPhones run an app opened from the Home Screen apart from Safari.
Printing from inside such an app is reported to do nothing, and it may
not see what Safari has stored.

## Decision

- **The first export is a page to print,** opened beside the app, with
  the piano roll of every part that plays. A DAW's note editor is a
  piano roll too, so what is copied looks like what is read. The browser
  makes the paper or the PDF.
- **It is a second page of the site,** with a small start file of its
  own. It draws the rolls and nothing else: it does not start the app,
  open the storage or create an `AudioContext`.
- **The page's address carries the loop,** after the `#`: a version, the
  name and the settings that a saved loop has. So the page needs nothing
  from storage, and shows the same after a reload. Browsers do not send
  that part to the server. It is read with the same checks as any saved
  loop.
- **Every export comes from `core`'s note events,** the sequence that is
  played and shown (ADR 0006, rule 7). It leaves out no note and moves
  none. `core` lays the page out; `ui` draws it. This needs no package.
- **The page has colours of its own,** light, for paper. They are named
  values in `src/ui/themes.ts`, like every colour, but not a theme the
  user can choose. Their contrast is tested as a theme's is.
- **It stays a toy** (ADR 0003): one button, with nothing to set.
- Web MIDI output stays out, and middle C stays C3.

## Consequences

- Text and lines are sharp at any size, and there is no picture to make,
  hold in memory or keep small.
- The user takes one more step for a PDF, in the browser's own print
  window, which looks different everywhere.
- The address works for anyone who is given it. That is a side effect,
  not a sharing feature, but later versions should still read it, as
  they read saved loops (ADR 0034).
- A MIDI file can follow under this decision, with a spec of its own.
- A new kind of note event must be given a place on the page.
- The page is light from its first moment, so the plugin that writes the
  theme into `index.html` needs a rule for this page.
- `AGENTS.md` names the second start file, and in rule 8 the page's
  colours, in the commit that adds them.

## Alternatives considered

- **A PNG picture.** One tap to a file, but text gets blurred or tiny
  when printed, a long loop is one very tall picture, and phones limit
  its size.
- **A PDF made by the app.** Needs a package for what every browser can
  do.
- **Printing from inside the app.** No address to read, but the print
  window can stop the loop while it is open, and printing is reported to
  do nothing in an app on an iPhone's Home Screen.
- **Sheet music first.** Needs a notation package, and rules for writing
  strums, ties and short notes. The owner does not need it now.
- **A MIDI file first.** Exact, and nothing to enter by hand, but the
  owner put reading first.
