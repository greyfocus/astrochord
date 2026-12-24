# Longer arpeggios and more rates

- **Date:** 2026-12-24
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). This is
  package R5 (issue 23). It builds on
  [More arpeggio patterns](2026-12-20-more-arpeggio-patterns.md) and
  [Euclidean arpeggio rhythms](2026-12-20-euclidean-arpeggio-rhythms.md),
  and needs [ADR 0028](../adr/0028-notes-between-the-steps.md).
  It replaces three earlier rules:
  - Length offers `4 bars` in place of `Whole loop` (section 8.5 of the
    [UI redesign](2026-12-21-ui-redesign.md)): a phrase needs a length
    of its own, and a loop can now be 16 bars long.
  - Invent plays the same riff in every bar (More arpeggio patterns,
    sections 1 and 4) at Length 1 only.
  - Hits and Rotate stop at 15 (Euclidean arpeggio rhythms, section 3).

## 1. Intent

The arpeggiator has sixteen orders, but every bar starts its pattern
again and Invent repeats one riff of at most eight notes. The part soon
sounds the same. This work lets a pattern last up to four bars, and adds
triplet and faster rates.

**Goals**

- One new control, Length, makes any order but Random longer.
- A longer Invent riff sounds like a phrase: an idea that comes back.
- Triplets and 1/32, shown on the grid and rolls as exactly as they
  play.
- A saved session sounds the same as before.

**Non-goals:** dotted rates and 1/2, which Hits already comes close to
(5 of 16 at 1/16 is the dotted-eighth feel, 2 of 4 at 1/4 starts notes
as 1/2 would); triplets for the chords or the bass; swing; a Hits
pattern longer than a bar; editing a riff note by note.

**Anti-goals**

- A long riff that wanders and never repeats anything.
- A note that is shown in one place and heard in another (ADR 0006,
  rule 7).

## 2. Approaches

How Invent gets longer:

1. **Phrase (chosen by the owner).** A one-bar idea that returns with a new
   ending. Varied but recognisable, and it needs no control but Length.
2. **One long line.** New notes for the whole length. The most variety,
   but over four bars it tends to wander.
3. **Both, as a setting.** One more control, for a difference that Roll
   again partly covers.

How notes are placed between the sixteenth steps is ADR 0028's subject.

## 3. Length

- **Length** is 1, 2 or 4 bars. 1 is the default and plays exactly what
  the arpeggiator plays today.
- The loop is divided into groups of that many bars, from its first bar.
  The pattern starts at each group's first bar and runs to its last. A
  loop that ends inside a group cuts the last one short; the loop's
  first bar always starts the pattern.
- The notes still come from each bar's own chord.
- **Every order but Random and Invent** counts its notes on across the
  bar lines of a group instead of starting again in each bar. With 3
  tones and 8 notes a bar, Up plays `0 1 2 0 1 2 0 1`, then
  `2 0 1 2 0 1 2 0`. Where the order's cycle fits the bar exactly, as
  with Up over 4 tones, Length changes nothing.
- **Random** already differs in every bar, so Length is hidden for it
  and has no effect. Its saved value is kept.

## 4. Invent as a phrase

A *bar's notes* are those that Hits lets play.

| Length | Bars |
|---|---|
| 1 bar | idea |
| 2 bars | idea, idea with a new ending |
| 4 bars | idea, idea with a new ending, contrast, idea with the same new ending |

- **The idea** is one bar of today's riff for the seed: the 4, 6 or 8
  notes, repeated through the bar.
- **The new ending** keeps the first half of the bar's notes, the larger
  half when they are odd in number, and draws the rest anew. The new
  notes carry on from the last one kept, by the same moves as the riff.
  At most 8 are drawn; a longer half repeats them.
- **The contrast** is another riff, drawn anew, that starts two tones
  higher than the idea. Its moves differ from the idea's, so it is not
  the idea moved up.
- **They can be heard to differ.** On a chord of three tones and on one
  of four, over one octave, the new ending plays at least one tone that
  the idea does not play in that place, and so does the contrast. With
  one note in the bar there is no second half, so the ending is the
  idea's.
- The phrase depends on the seed and the number of notes in a bar alone.
  The first bar is the same at every length, and the first two bars are
  the same at 2 and 4, so trying a longer length keeps the idea.
- Roll again and Seed work as today.

## 5. Rates

| Rate | Notes per quarter note | Notes per bar in 4/4, 3/4, 6/8 |
|---|---|---|
| 1/4 | 1 | 4, 3, 3 |
| 1/8 | 2 | 8, 6, 6 |
| **1/8T** | 3 | 12, 9, not offered |
| 1/16 | 4 | 16, 12, 12 |
| **1/16T** | 6 | 24, 18, not offered |
| **1/32** | 8 | 32, 24, 24 |

- They are listed in that order. 1/8 stays the default.
- **6/8 has no triplets:** its beat is already divided in three. 1/8T
  would miss the second beat, and 1/16T would put nine notes in each. A
  session set to 1/8T or 1/16T
  plays 1/8 or 1/16 in 6/8, the control shows the rate in effect, and
  the triplet comes back with 4/4 or 3/4. This is how Hits and Rotate
  already follow the meter.
- Gate, accents and the octaves work as today: a note on the beat is
  accented, and a gate is a share of the time between notes.
- **Hits and Rotate** go up to one less than the bar's notes, so to 31.
  The named rhythms show wherever their numbers match, so 7 of 12 is
  named at 1/8T in 4/4 too.
- **The fastest case** is 1/32 at 200 BPM with a short gate: a note
  every 37 ms. In Electric piano and Pluck, each note there is at least
  half as loud, by its peak, as the same note at 1/16. No sound goes past
  full scale at any new rate. Sounds that swell slowly, such as Soft pad,
  blur into a chord at fast rates, which is their character.

## 6. What you see

The arpeggio's own views follow its rate. The chords' and the bass's
stay in sixteenths.

- **The step grid** of the arpeggiator has 3 cells per beat at 1/8T, 6
  at 1/16T and 8 at 1/32 (12 in 6/8). At the other rates it keeps
  today's sixteenths. Every cell with a note stays wide enough to read
  its name, on a 360px phone too; beats wrap onto more rows when needed.
  The highlighted cell is the one sounding.
- The grid's hint names what a square is at the rate, such as `One
  square per triplet note` or `One square per 1/32 note`.
- **The large roll** of the arpeggio draws its step lines at the same
  divisions. Its widths and page turns stay as they are, so a bar always
  fits. A name that has no room beside the next note is left out; the
  keys at the left still name its row.
- **The small roll and the keyboard** show each note at its exact time.
  In the small roll the shortest note is still at least 1px wide.
- **As text,** in the large roll's description, a start between
  sixteenths is named in a way that can be copied by hand:
  `2.1, triplet 2 of 3` at 1/8T, `2.1, triplet 2 of 6` at 1/16T, and
  `2.1.3 and a half` at 1/32, always with the third number
  (`2.1.1 and a half`). A start that falls on a sixteenth keeps today's
  form. Lengths that are not whole steps are named as fractions, such as
  `two thirds of a step` and `one and a third steps`.

## 7. The controls

- **Rate** becomes a menu, as the redesign planned, with six choices
  (four in 6/8). Hint:
  `Rate: how often a new note starts. T means triplet: three notes in
  the time of two.`
- **Length** follows Rate, as buttons: `1 bar`, `2 bars`, `4 bars`. Hint for Invent:
  `Length: how long the riff is before it repeats. Longer riffs bring
  the idea back with a new ending.` For the other orders: `Length: how
  long the order carries on before it starts again.`
- Invent's own hint and its roll hint no longer say that the riff
  repeats every bar, but name the Length chosen.

## 8. While it plays

Changing Length or Rate takes effect at once, like every other edit. An
edit or a tempo change made between two steps neither drops nor repeats
a note that falls between them.

The speed limits of [Smooth edits](2026-12-24-smooth-edits.md) and
section 7 of [Larger piano roll](2026-12-24-larger-piano-roll.md) hold
with the arpeggio at 1/32, which has twice the notes they were measured
with.

## 9. Saving

Length is a new saved field of the arpeggiator. Without it, or with an
invalid value, it is 1 bar. The new rates join the list of known ones,
and Hits and Rotate accept values up to 31. Sessions from before this
work load unchanged and play the same notes.

## 10. Tests

- Core: groups of bars, including a loop of 5 bars at length 4; orders
  carrying on across bars and chords with different tone counts; every
  rule of section 4 over many seeds, and with 1, 2, 3 and 9 notes a bar;
  each rate's notes in each meter, exactly on a whole step where they
  belong on one; the 6/8 fallback; length 1 giving today's notes for every order.
- Playback: triplets and 1/32 handed over at their exact times across
  the loop's end; edits and tempo changes between steps losing and
  doubling nothing.
- Sound: the fastest case of section 5, measured offline.
- UI: the controls, their hints, Length hidden for Random, the grid's
  cells and hint per rate, the shortest note in the small roll, the text
  of section 6.
- State: saving, defaults and invalid values.
- Speed: the measurements of section 8, repeated at 1/32.
- Browser: a 4-bar Invent at 1/8T shows different first and second bars
  and is the same after a reload, in all six Playwright projects.

## 11. Left to the builder

How a longer phrase is drawn within section 4, the names of types and
modules, cell and roll sizes, and where the beats wrap.
