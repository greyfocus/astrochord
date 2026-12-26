# Arpeggios that lift

- **Date:** 2026-12-26
- **Status:** Proposed
- **Note:** Frozen once approved, like every spec (ADR 0001). It builds
  on [Longer arpeggios and more rates](2026-12-24-longer-arpeggios.md)
  and changes one rule of its section 3: at 2 and 4 bars, the orders
  carry on over the bar line only when Lift is off. It also replaces the
  hints for Octaves and for Length of the other orders.

## 1. Intent

Length gives Invent a phrase, but the other orders only count on over
the bar line. Where the pattern fits the bar, as Up over a seventh chord
does, 2 and 4 bars sound just like 1. The owner wants these orders to
vary too.

**Goals**

- At 2 and 4 bars, every order but Random and Invent has a shape that
  can be heard, also when the chord changes in every bar.
- The order stays recognisable: Up still goes up, Alberti is still
  Alberti.
- It can be switched off, for the count that carries on.

**Non-goals:** following the inversions of the chords part; more than
one kind of variation; Lift for Random and Invent.

## 2. Approaches

The owner heard all four on a listening page and chose Lift.

1. **Lift (chosen).** The pattern moves up the chord's notes for half a
   bar at a time. When the chord changes in every bar all notes change
   anyway, so the ear follows the shape inside the bar, and that is what
   Lift varies.
2. **Phrase.** The second bar turns back half way, the third starts one
   note higher. The turn repeats a note, and makes Up sound like Up and
   down.
3. **Climb.** Each bar starts one note higher. Nothing returns.
4. **Carrying on**, as built. Kept as what Lift off does.

## 3. The bars

A bar is made of two parts. The second starts on beat 3 in 4/4 and 3/4,
and on the second beat in 6/8. Each part is **lifted** by a number of
chord notes: the order gives every note its place among the chord's
notes, counted from the lowest, and the lift is added to it.

| Bar of the group | First part | Second part |
|---|---|---|
| 1, the idea | 0 | 0 |
| 2, the ending | 0 | 1, or else 2 |
| 3, the contrast | 2 | 1, or else 0 |
| 4 | as bar 2 | as bar 2 |

- At 2 bars, only the first two are used. Groups of bars run as in
  section 3 of the longer arpeggios spec, and a cut-off group keeps its
  first bars.
- The notes of an order are counted from the start of each bar, and do
  not start again at the second part.
- **"Or else":** the second number is used when, with the first, the
  second part would start on the pitch the first part ends on, as they
  are played, after any move down an octave (see below).
- A place past the highest note goes on into the octave above it: with
  C E G B, place 4 is the C above. It never comes back round to the
  bottom.
- Up on Cmaj7 at 1/8 plays, with ' for the next octave:
  `C E G B C E G B`, `C E G B E G B C'`, `G B C' E' E G B C'`, then the
  second bar again.

**Exceptions**

- **Pedal:** its low note, which is every other note from the bar's
  first, is not lifted, as long as the part has another note to lift. A
  part with nothing but low notes is lifted whole.
- **Stairs:** the ending's lift is 2, or else 1. With 1 it would trill
  between two neighbours on a seventh chord.
- **Few hits:** the first note always belongs to the first part and the
  last to the second, also when Hits and Rotate leave one half of the
  bar silent. With one note in the bar, bars 1 to 4 lift it by 0, 1, 2
  and 1.

**The top of the sound's range.** A part that goes past it is played an
octave lower, whole. For Pedal that is the whole bar, so that the low
note does not jump within the bar. If that would fall below the range, which only wide
arpeggios do, only the notes past the top are played an octave lower.

At 1 bar, and for Random and Invent, Lift does nothing. Rate, Gate,
Hits, Rotate, accents and note lengths are as before.

## 4. Controls

- **Lift**, a switch like Voice leading's, comes right after Length and
  its hint. It shows only when it has an effect: at 2 or 4 bars, for every order but Random and
  Invent. Its value is kept while it is hidden.
- Hint: `Lift: moves the pattern up the chord's notes for half a bar at
  a time, so each bar has its own shape. Off, the pattern carries on
  over the bar line.`
- Length's hint for these orders becomes `Length: how many bars go by
  before the pattern starts again.` Invent's stays.
- The hint for Octaves becomes `Octaves: how many octaves the pattern
  covers.`, as Lift goes on above them.

## 5. Default and saving

**Lift is on by default**, so that a longer Length is heard at once. It
is a new saved field of the arpeggiator. A saved session without it, or
with an invalid value, keeps its sound: Lift is on if its Length is 1
bar, where it does nothing yet, and off if it is 2 or 4.

## 6. Tests

- Core: the notes above, and those for C, Am, F, G in triads; every
  order at both lengths, with 1, 2 and more hits, in each meter, at each
  rate and over 1 to 3 octaves, for every sound's range: all notes in
  range, the order's own notes in bar 1, bars 1, 2 and 3 different from
  each other on one chord, bar 4 like bar 2, and in bars 2, 3 and 4 no
  repeated pitch where the second part starts. A loop of 5 bars at
  length 4.
- Off plays what 2 and 4 bars play today; Length 1, Random and Invent
  play the same with Lift on and off.
- State: saving, and missing and invalid values at 1, 2 and 4 bars.
- UI: when the switch shows, what it reports, that its value is kept
  while hidden, and the hints.
- Browser: Up at 4 bars on one seventh chord: the first two bars differ
  with Lift on and are alike with it off, also after a reload, in all
  six Playwright projects.
