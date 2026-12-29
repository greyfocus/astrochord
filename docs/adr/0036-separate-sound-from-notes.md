# 0036. Separate sound from notes in the lanes and panels

- **Date:** 2026-12-29
- **Status:** Accepted
- **Amends:** docs/specs/2026-12-21-ui-redesign.md sections 3.1 (a part's
  detail covers the page instead of pinning the stage), 4.2 (a lane has
  two more buttons), 6.1 and 6.5 (two panels for each part, without the
  row of parts), 8.1, 8.2 and 8.3 (where Level, Sound and Shape stand,
  and how Custom looks); docs/specs/2026-12-24-larger-piano-roll.md
  section 3 (how ⤢ looks)

## Context

A part's sheet mixed two kinds of control: what is played (order, rate,
rhythm, voicing, gate) and how it sounds (sound, level, shape). With the
shapes of ADR 0032 the first control for the notes started 485 px down a
window of 392 px, so tapping a lane showed only sound. Filters and
effects may follow and would make it worse.

The owner tried mockups of three layouts and chose this one on
2026-12-29, after four rounds. What they asked for: two buttons at the
right of each lane, at the same place on every lane; one panel for each
part, with no tabs in it; the lane at the top of the screen with the
panel right under it, all in view; and nothing else on the page moving
about when a panel opens.

## Decision

- **A control that changes the drawn notes is about notes; one that
  leaves them alone is about sound.** Sound, Level and Shape are the
  sound, and so are filters and effects when they come. Gate is notes:
  it changes the drawn length. The sound picker is the one exception,
  since a sound's range can move notes.
- **Each lane has a sound button and ⤢ at its right,** two boxes of one
  size at the same places on every lane. The sound button has no text:
  it shows the envelope the part plays, in the part's colour. A part
  that is off has no notes to enlarge, so ⤢ is left out and its place
  stays empty.
- **Each part has two panels.** The sound button opens `Arp sound`,
  tapping the lane opens `Arp notes`. Neither has the row of parts:
  another part is opened from its own lane.
- **Compact: the panel lies under its lane.** The whole page scrolls, as
  one, until the lane is at the top, while the panel rises to fill the
  room between the lane and the play bar. Nothing in the page changes
  its layout. Closing goes the same way back to where the page was.
  With reduced motion the page is moved at once and the panel fades.
  What the panel covers takes neither taps nor focus, and taps are
  ignored during the move.
- **A second close button stands at the right end of the play bar**
  while a panel is open, since the panel's own is out of a thumb's
  reach. Its name is `Back to the page`: `Close` names a voicing.
- **The sound panel does not scroll,** from 320 by 568 pixels up: the
  curve takes the height that is left. Choosing Custom moves nothing.
- **The curve can be dragged,** which makes the shape Custom. Custom has
  a button for each of its four values and one slider for the value
  chosen, which is also the way for the keyboard and screen readers.
- **Wide: the right pane shows the same two details.** Nothing scrolls.
- The other sheets (chord, progression, key, presets, menu) stay as they
  are, with the stage pinned: the chord card needs the tiles.

## Consequences

- The tiles are out of sight while a part's panel is open. The play bar
  still says which bar and chord plays.
- Going from one part's sound to another's takes two taps instead of
  one.
- The notice that another sound is playing instead stands on the lane
  only, which is always in view beside the panel.
- On a phone the arpeggio's and the bass's steps show the first bar while
  nothing plays: the bar of a chord's card was carried over by the row
  of parts. ⤢ shows every bar.
- Filters and effects need room in the sound panel: about 96 px are free
  at 390 by 844, none at 390 by 664.

## Alternatives considered

- **One Sound button beside Play, opening a mixer.** Best for balancing
  the parts, but one more tap to a shape and no link from a lane to its
  sound.
- **The lane unfolds in place.** Covers nothing, but the lanes under it
  jump and filters would have little room.
- **Notes and Sound as two sides of one sheet,** with a switch. The
  owner found it odd and easy to mistap.
- **The sound's name on the button.** Long names are cut off on a phone.
- **⤢ beside the part's name.** Its place then changes with the name's
  length.
- **The panel pinning the lane,** as the sheet did. The other lanes and
  the hint disappear, which is the jumping the owner disliked.
