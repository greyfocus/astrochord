# A larger piano roll for copying notes

- **Date:** 2026-12-24
- **Status:** Proposed
- **Note:** Frozen once approved, like every spec (ADR 0001). Adds a
  second button to the lanes of section 4.2 of the UI redesign
  (`2026-12-21-ui-redesign.md`) and a view that covers the page.
  Everything else there stands. Issue 36.

## 1. Intent

The way out of Astrochord is to copy its notes by hand into a DAW or a
sequencer (ADR 0011). The owner tried and found it very hard: the lanes
show timing and shape but no names, the step grid shows one bar in small
cells with no picture of pitch, and Notes to copy lists names without
their timing. The owner asked for the piano roll to expand so that the
notes can be read.

**Goal:** for every note of a part, see at a glance which note it is,
where it starts and how long it lasts, on a phone propped beside a DAW
as well as on a computer.

**Non-goals:** editing notes; several parts in one roll; zoom controls;
export (issue 22); replacing the step grid or Notes to copy, which stay;
showing velocity.

**Anti-goals:** a roll that shows anything but what plays; note names
too small to read; the page scrolling sideways behind it.

## 2. Approaches

The three were offered to the owner as a clickable mock-up.

1. **Full screen (proposed).** The roll covers the app. One bar fills a
   phone's width, with steps about 20 px wide; a computer shows three
   or four bars. The chords and settings are out of sight until it closes.
2. **A taller lane, in place.** Stays lined up with the chord tiles, but
   shares their width: a step is under 6 px wide on a phone with four
   chords, too narrow for names or step lines.
3. **In the part's sheet.** Keeps the chords in view, but the sheet or
   right pane has room for about one bar and half the rows, even on a
   computer.

## 3. Opening and closing

- Each lane has a **⤢** button in its top right corner, labelled `Larger
  chord notes`, `Larger arp notes` or `Larger bass notes`. It stands at
  the right edge of what shows of the lane while a long row scrolls, is
  at least 44 px square, and lies over the lane's own button, as the
  on/off dot does at the left. The lane's name and notice keep clear of
  it. The rest of the lane still opens the part's sheet.
- The lane shown above an open sheet has it too. The sheet is still open
  when the roll closes.
- A lane with nothing to show (its part is off, or there are no chords)
  has no ⤢.
- The roll covers the whole window in both layouts and is modal: nothing
  behind it can be reached or scrolls. Its content keeps clear of a
  phone's notch and home indicator.
- Opening moves focus to its heading, so Space plays at once.
- **✕** or Escape closes it, and only it: a sheet, card or right pane
  under it stays open, so the app's own Escape does nothing meanwhile.
  Focus goes back to the ⤢ that opened it; if another part was chosen
  meanwhile, to that part's ⤢, or, where that lane is not shown, to the
  one that opened it.
- Whether it is open is not saved. Rotating or resizing keeps it open,
  with the shown bar still wholly in view.

**The shown bar,** here and below, is the playing bar if it is in view,
else the first bar wholly in view.

## 4. What it shows

From top to bottom:

1. **A heading** (`Arp notes`), which may be for screen readers only,
   **a row of the parts** (`Chords`, `Arp`, `Bass`, each with its colour
   dot) to switch parts without closing, then ✕. A part that is off
   reads `Arp · off` and cannot be chosen. Switching keeps the sideways
   scroll position.
2. **The ruler,** in two lines: each bar's number and chord (`2 · Am`),
   which stays in view while any of its bar shows; under it the counts,
   `2.1`, `2.2`, `2.3`, `2.4`, the way DAWs number them. A count is a
   quarter note in 4/4 and 3/4 and an eighth note in 6/8, as in Ableton
   Live, so a 6/8 bar counts to `2.6`. Counts are only how the ruler
   numbers time: the beat that the rhythms and the step grid use in 6/8
   stays a dotted quarter.
3. **The notes,** one row per semitone, with a **piano keyboard** down
   the left side, high notes at the top.
4. **The play bar** as on a phone: Play or Stop, and the position
   (`Bar 2 of 4 · Am`), and the sound status when it asks for
   something. Space plays and stops, as elsewhere.

In a short window (600 px or less, as the sheets have it) the parts, ✕
and the play bar share one line, to leave the notes the height.

The ruler stays in view while the notes scroll up and down, and the
keyboard while they scroll sideways.

### 4.1 Rows and names

- The rows run from a semitone below the part's lowest note in the loop
  to a semitone above its highest, and cover at least an octave.
- Rows of black keys are darker. Each key that the part uses carries its
  name with its octave (`C♯3`, middle C being C3) in bold; an unused C
  carries its name too, for orientation; other keys have none.
- Names are spelled as in Notes to copy. If chords spell one key two
  ways, the key carries the spelling used most in the loop, the earlier
  one on a tie.
- A note carries its own name, in text of at least 12 px. A name wider
  than its note runs on into the empty space after it. Where the next
  note on the row leaves no room for it, the name is left out and the
  key tells it.
- Rows are at least 20 px high. They grow to fill the height, up to 36
  px. When they do not fit they scroll up and down, and an edge with
  notes beyond it fades, as the chord row does sideways, so that none is
  missed.

### 4.2 Time

- Lines mark every bar, count and step, the bars strongest, the steps
  faintest. In 6/8 the line at the fourth count is stronger than the
  other counts', to show the bar's two halves. A note is exactly as wide
  as it lasts, so one that ends between two steps shows it. A small gap
  parts it from a note that follows at once on the same row.
- As many whole bars as fit fill the width, with steps of at least 18 px
  (so four bars of 4/4 in a window 1280 px wide), and never fewer than
  one bar: on the narrowest phones a bar still fits, with narrower
  steps. Steps are at most 48 px, so a one-chord loop on a computer does
  not stretch.
- Longer loops scroll sideways.

### 4.3 Where it starts and how it moves

- It opens at the bar that the step grid shows: the playing one, else
  the selected chord's, else the one an open part sheet kept, else the
  first.
- Where the rows do not all fit, opening, a page turn and a change of
  part bring the shown bar's notes into view from top to bottom, by the
  shortest move. If they span more than the height, its lowest note
  stands at the bottom.
- While the loop plays, a playhead crosses the notes and the roll turns
  its pages by the rules the chord row follows (sections 5.1 and 5.2 of
  `2026-12-23-sixteen-chords.md`): it turns when a bar that is not
  wholly in view starts to sound, stays put once the user has scrolled
  the playing bar out of view, and never moves under a finger. An open
  chord card does not hold it.

## 5. Same notes as the sound

The roll draws the note events that the lanes draw and the player plays
(ADR 0006), so it needs no notes of its own.

## 6. Screen readers

The roll is a dialog named for its part (`Arp notes`). The drawing is
hidden from screen readers. In its place is a list, one item per bar,
which gives the notes in the order they start, with their start and
length, those that share both together:
`Bar 2, Am: A3 C4 E4 at 2.1, 2 steps; …`. Where a note starts between
counts, the start has a third number, the sixteenth within the count
(`2.1.3`), as in Ableton Live. Lengths are in steps, as in the step
grid: `1 step`, `10 steps`, `half a step`, `a quarter of a step`.

The notes' area has a name and can be focused and scrolled with the
arrow keys; only the drawing in it is hidden.

## 7. Speed

With 16 bars, sevenths and a 1/16 arpeggio over three octaves, opening
the roll while the loop plays drops no notes, and the playhead moves as
smoothly as in the lanes.

## 8. Tests

- **Core,** test-first: the counts of each time signature, a start as
  bar, count and sixteenth, every length the parts can give as text (a
  quarter, half, 1, 2, 4, 6, 8, 10, 12 and 16 steps), the rows of a
  part, and the spelling of a key.
- **Component tests:** notes stand on the right row, start and length in
  each time signature, including lengths under a step; names on keys and
  notes, running on where there is room and left out where not; how many
  bars fit at phone, tablet and computer widths; the bar it opens at;
  page turns and staying put; the ⤢ button absent on off and empty
  lanes; Escape leaving a sheet, and the wide right pane, open; focus on
  opening and closing, and Space straight after opening; an arpeggio
  over three octaves on a phone, with its fades; the sound status; the
  text list.
- **Browser tests** in all six projects: open each part's roll, switch
  parts, play, close; the same over an open sheet; with 16 chords; at
  320 px and in phone landscape, no sideways overflow of the page and
  every control at least 44 px.

## 9. Left to the builder

The exact sizes within the limits above; how lines and fades are drawn;
how the page-turning code is shared with the chord row; the split
between components.
