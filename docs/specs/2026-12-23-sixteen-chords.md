# Up to 16 chords, on a stage that scrolls sideways

- **Date:** 2026-12-23
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). Replaces
  "1–8 chords" in section 5.3 of the v1 design
  (`2026-12-13-astrochord-v1-design.md`) and "up to 8 chords" in
  section 4.1 of the UI redesign (`2026-12-21-ui-redesign.md`).
  Everything else in both stands.

## 1. Intent

Eight bars hold a verse or a chorus, but not a verse that answers itself
or an A part followed by a B part. The owner chose to raise the limit to
16 chords, one bar each, as its own step after R1 (2026-12-21).

Raising the number is small. What needs a design is the stage: 16 tiles
do not fit most screens, so the row scrolls, and it has to scroll in a
way that helps while the loop plays.

**Goals**

- A progression holds up to 16 chords, everywhere a chord can be added.
- While the loop plays, the user sees the chord sounding now and the
  ones coming next.
- The user can look at, or edit, another part of the loop while it
  plays, without the row pulling them back.
- It is clear at a glance that the row goes on past the edge.

**Non-goals:** more than 16 chords; chords longer or shorter than a bar;
named sections (A, B); repeating or copying a run of chords; dragging to
reorder; an overview strip or zoom; longer presets or dice rolls (both
stay as they are).

**Anti-goals:** the page itself scrolling sideways; tiles too narrow to
read or tap; tiles, lanes and playhead ever out of line with each other.

## 2. Where things stand

R1 already puts the tiles and lanes on one grid that scrolls sideways
inside the stage, with the title, the hint line and the lane names
staying in view. With the limit set to 16 in a throwaway copy, the
layout held at every size tried and the page never scrolled sideways.
How many of the 16 tiles show at once, measured in F♯ major, a key with
long chord names:

| Screen | Triads | Sevenths |
|---|---|---|
| Small phone, 320 px | 6 | 4 |
| Phone, 390 px | 7 | 5 |
| Tablet portrait, 834 px | 15 | 11 |
| Tablet landscape, 1194 px | 8 | 6 |
| Desktop, 1440 px | 13 | 9 |

Two things that were tolerable with 8 chords are not with 16:

- **The playing chord sticks to the right edge.** Once playback passes
  the edge, the row moves one tile per bar, so what comes next is never
  visible.
- **The row pulls the user back.** Every bar brings the playing chord
  into view, even when the user has scrolled elsewhere or has another
  chord's card open.

## 3. Approaches

1. **One scrolling row that turns pages (chosen).** Keeps R1's stage and
   its shared time axis; only when and how far the row moves changes.
2. **Two rows of eight, like lines of sheet music.** The whole loop
   shows at once, but each row needs its own lanes, which doubles the
   stage's height and pushes the chord buttons off a phone. Eight
   sevenths do not fit one phone row either, so it would still scroll.
3. **Squeeze 16 tiles into the width.** On a phone a tile would be about
   20 px wide: too narrow for a chord name and under the 44 px touch
   target.

## 4. The limit

- The most chords in a progression is 16. It applies to the chord
  buttons, `+`, and Add in Where next alike.
- At 16 everything behaves as it does at 8 today: `+` goes away, Add is
  disabled, and the chord buttons play the chord and say
  `Full: remove a chord to add more.`
- Each chord is still one bar.
- **Saving:** the saved record keeps its version. A loop saved before
  this change loads as it was. A saved loop of more than 16 chords keeps
  its first 16.

## 5. How the row moves

Tiles, lanes and playhead always move together. The row jumps, without
animation, as now.

### 5.1 While the loop plays: turning the page

- When a chord starts to sound and its tile is not wholly in view, the
  row turns the page: that tile becomes the first in view, or the row
  goes to its end when the chords left do not fill the view. The chords
  coming up are then in view.
- When the loop starts over, the row goes back to the first chord.
- Pressing Play shows the first chord. Stop leaves the row where it is.
- A row that fits never moves, and 5.2 comes before all of these.

### 5.2 When the user looks elsewhere

- **Scrolling away stops the following.** The page turns only if the
  chord that just played was at least partly in view. If the user has
  scrolled it out of view, the row stays where they put it.
- **It picks up again by itself,** with no button: as soon as the
  playing chord is in view, because the user scrolled back to it or the
  loop came round to it, the row follows as before. Pressing Play also
  starts following.
- **An open chord card holds the row.** While a chord's card is open the
  row does not follow playback, or go to the first chord on Play, so the
  selected tile stays put. Other sheets (a part, the key, the presets)
  do not hold it.
- The row never moves while the user is touching or dragging it. A page
  turn that falls due meanwhile happens on letting go, if the chord that
  played before it is still in view.
- `Bar 12 of 16 · Am` keeps saying where the loop is when its tile is
  out of view.

### 5.3 When the user edits

- As now, a chord added at the end, a chord whose card opens, and a
  chord added or moved from its card are brought into view, by the
  shortest move.
- A chord added at the end while the loop plays elsewhere stays in view,
  by the rule in 5.2, so several can be added in a row.
- Loading a preset and rolling the dice go to the first chord, as now.
- A change that renames the chords (key, scale) and so changes the
  tiles' widths keeps in view the chord whose card is open, else the
  playing chord if it was in view.

## 6. Showing that there is more

Where the row goes on past an edge, the tiles and lanes fade out at that
edge: at the right at the start, at both in the middle, at the left at
the end. A row that fits has no fade. The fade is decoration: it takes
no taps, adds no colour outside the theme's tokens (ADR 0026), and does
not fade the title, the hint line or the lane names.

## 7. The rest of the page

- **Explain my progression** and **Notes to copy** list up to 16 chords
  and scroll in their pane or sheet, as now.
- **Step grid, keyboard, chord card:** unchanged; they show one bar, and
  their counts read `of 16`.
- **Speed:** the playhead and the notes stay as smooth and as well timed
  with 16 bars, sevenths and a 1/16 arpeggio over 3 octaves as they are
  with 8.

## 8. Tests

- **State:** 16 chords fit and a 17th is refused, for adding and
  inserting; a saved loop of 16 loads whole, one of 17 loses its last,
  and one of 8 loads as before.
- **Component tests** on a small phone with 16 chords: the page turns
  and shows the chords coming next; the loop's restart returns to the
  first chord; a row scrolled away stays, and follows again once the
  playing chord is in view; an open chord card holds the row; a chord
  added while playing stays in view; the fades appear at the right
  edges, and not at all on a row that fits.
- **Browser tests** in all six projects: fill the progression to 16,
  play it, remove a chord and add one again; reload and find all 16; at
  320 px the page has no sideways overflow and every control is at least
  44 px.
- Tests that fill the progression to 8 today fill it to 16.

## 9. Left to the builder

How a touch or drag of the row is detected; the fade's width and how it
is drawn; the split between components.
