# More ways to play chords

- **Date:** 2026-12-25
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). It extends
  the chord part of the [v1 design](2026-12-13-astrochord-v1-design.md)
  (section 5.4) and its sheet in the
  [UI redesign](2026-12-21-ui-redesign.md) (section 6.5), and needs
  [ADR 0029](../adr/0029-strummed-chords-leave-the-grid.md). It is built
  after R5, the longer arpeggios, whose notes between the steps (ADR
  0028) Strum uses.

## 1. Intent

The arpeggiator has sixteen orders, but the chords themselves have six
rhythms. This work adds the other main ways to play a chord: more stabs,
more broken chords, held notes with movement, and strums.

**Goals**

- Each new rhythm has a feel that none of the others has.
- Any rhythm that strikes notes together can be strummed.
- The broken chords give ideas: they mix single notes with pairs, gaps
  and offbeats, which the arpeggiator does not, and one of them makes up
  new patterns.
- Everything can still be copied by hand, with Strum as the one choice
  that makes it harder (ADR 0029).
- A saved loop sounds the same as before.

**Non-goals:** swing, groove or random timing; chords that come in
before the bar line (anticipation); strums from the top down; editing
single hits; Hits and Rotate for the chords; new voicings.

**Anti-goals**

- A long menu of names that sound alike.
- A ringing note that looks missing from its chord.

## 2. Approaches

1. **New rhythms in the Rhythm menu, and Strum beside it (chosen by the
   owner).** Stabs, broken chords and tied notes are choices of when
   notes play, which is what Rhythm is. A strum is how a strike begins,
   so it combines with them.
2. **A Style control with the four ways in it,** each with its own
   settings. It names the ways more clearly, but adds a step, and a stab
   could not be strummed.
3. **Everything in the Rhythm menu,** strums included. No new control,
   but each strummed rhythm would need an entry of its own.

The owner also chose to have Strum although its notes leave the grid,
and to leave swing out. After hearing the first two new broken chords,
the owner asked for more of them, and more interesting ones, to find
ideas with. Section 3.2 answers with six written ones and Invent. More
written ones alone would run out sooner, and Invent alone would give
nothing that can be learned by name.

## 3. Rhythm

The menu has twenty rhythms in three groups. The six of today keep their
notes.

| Group | Rhythms, new ones in bold |
|---|---|
| Held | Block, **Tied**, Ballad |
| Stabs and pulses | Pulse, Offbeat stabs, **Charleston**, **Push**, **Backbeat**, **Funk** |
| Broken | Boom-chick, Broken chord, **Rocking**, **Build-up**, **Outside in**, **Dotted**, **Anchor**, **Cascade**, **Bounce**, **Run and land**, **Invent** |

Steps count from 1, as a step sequencer numbers them. `1 for 4` is a hit
on step 1 that lasts 4 steps.

### 3.1 Stabs

Every hit plays the whole chord.

| Rhythm | 4/4 (16 steps) | 3/4 (12 steps) | 6/8 (12 steps) |
|---|---|---|---|
| **Charleston** | 1 for 4, 7 for 2 | 1 for 4, 11 for 2 | 1 for 4, 5 for 2 |
| **Push** | 1 and 7 for 5, 13 for 3 | 1 and 7 for 5 | 1, 5 and 9 for 3 |
| **Backbeat** | 5 and 13, for 1 | 5 and 9, for 1 | 7, for 1 |
| **Funk** | 1 and 4 for 1, 8 for 2, 11 and 15 for 1 | 1 and 4 for 1, 8 for 2, 11 for 1 | 1 and 4 for 1, 8 for 2, 11 for 1 |

- Push starts on the same steps as the bass's Push in every time
  signature, so the two lock together. Its chords stop a step early, so
  each one is heard as a new strike.
- Charleston's second hit comes an eighth note ahead of a beat: the
  third in 4/4, the next bar's first in 3/4, where Push already has step
  7, and the second in 6/8.
- The first hit of Charleston, Push and Funk is the strongest of its
  bar. Backbeat's hits are all alike.

### 3.2 Broken chords

These words name notes of the voicing, which has three to five:

| Word | Notes |
|---|---|
| *low*, *second*, *top* | the lowest, the one above it, the highest |
| *rest* | all but the lowest |
| *outer* | the lowest and the highest |
| *inner* | all but those two |
| *all* | every note |

| Rhythm | 4/4 | 3/4 | 6/8 |
|---|---|---|---|
| **Rocking** | low on 1 5 9 13, rest on 3 7 11 15, all for 2 | low on 1 5 9, rest on 3 7 11, all for 2 | low on 1 and 7 for 4, rest on 5 and 11 for 2 |
| **Build-up** | one note on each of 1 3 5 …, held to the end of the bar | same | same |
| **Outside in** | outer 1 for 2, inner 3 for 4, inner 7 for 2, outer 9 for 2, inner 11 for 4, inner 15 for 2 | outer 1 for 2, inner 3 for 4, inner 7 for 2, outer 9 for 2, inner 11 for 2 | outer 1 for 2, inner 3 for 4, outer 7 for 2, inner 9 for 4 |
| **Dotted** | low 1, top 4, inner 7, top 10 for 3, inner 13 for 4 | low 1, top 4, inner 7, top 10, for 3 | low 1, top 5, inner 9, for 4 |
| **Anchor** | low 1 for 16; top 4 for 3, inner 7 for 4, top 11 for 4, inner 15 for 2 | low 1 for 12; top 4 for 3, inner 7 for 4, top 11 for 2 | low 1 for 12; top 3 for 2, inner 5 for 4, top 9 for 2, inner 11 for 2 |
| **Cascade** | one note per step from 1 and again from 9, top to low, held to the next fall or the end of the bar | the same from 1 and 7 | the same from 1 and 7 |
| **Bounce** | low 1 for 2, rest 4 for 1, low 7 for 2, rest 10 for 1, low 11 for 2, rest 14 for 2 | low 1 for 2, rest 4 for 1, low 7 for 2, rest 10 for 2 | low 1 for 2, rest 4 and 6 for 1, low 7 for 2, rest 10 and 12 for 1 |
| **Run and land** | low 1 for 2, second 3 for 1, top 4 for 3, all 7 for 8, low 15 for 2 | low 1 for 2, second 3 for 1, top 4 for 3, all 7 for 4, low 11 for 2 | low 1, second 3 and top 5 for 2, all 7 for 4, low 11 for 2 |

- Rocking's low notes are a little stronger than the rest. In 6/8 it
  goes long, short, long, short, because taking turns on every eighth
  note would work against the beat.
- Build-up plays each note of the voicing once, from the lowest up. A
  chord has at most five, so the last starts on step 9 and always has at
  least 4 steps to ring.
- Every written rhythm plays every note of the voicing in each bar.
- Dotted runs against the beat: every three steps against a beat of
  four, and in 6/8 every four against a beat of six.
- The first strike of a bar is the strongest in each of the new ones but
  Run and land, where the chord it lands on is at least as strong.

### 3.3 Invent

Invent makes up a broken pattern of one bar and plays it over every
chord. It is to the chords what the arpeggiator's Invent is to the arp,
with strikes of one or more notes in place of a line of single ones.

- **A pattern** is 5 to 8 strikes in 4/4, and 4 to 6 in 3/4 and 6/8.
  Each plays low, second, top, rest or outer, and lasts until the next
  one or the end of the bar. A strike of several notes may be cut to one
  or two steps instead, which leaves a gap. No strike lasts longer than
  6 steps.
- **It starts on step 1,** with low or outer.
- **It is syncopated.** At least one strike starts off the beat and
  still sounds when the next beat of the bar starts. A beat is a quarter
  note in 4/4 and 3/4, and a dotted quarter in 6/8. More than half of
  all starts after the first, over many seeds, are on eighth notes, and
  no more than two gaps of one step between starts come in a row.
- **It is broken.** It has at least one strike of a single note and at
  least one of several, no strike plays the same notes as the one before
  it, and the pattern is none of the written rhythms.
- **It is the whole chord.** Rest is among its strikes, so with low
  every note of the voicing plays in each bar, whatever its size.
- **The seed** and the time signature decide the pattern; the chords and
  the voicing do not. The same seed gives the same pattern after a
  reload. Another time signature draws its own.
- **Invent another** draws new seeds until the pattern differs from the
  one now playing.

### 3.4 Tied

Tied is Block, except that a note two neighbouring chords share is not
struck again: it rings on, as one long note.

- **Shared** means the same key in the voicings of two bars in a row, as
  the chord part plays them. The same note name an octave away does not
  count. So voice leading, which is on by default, gives more ties.
- A note goes on for as many bars as it is shared, up to the end of the
  loop. **The loop's first bar strikes every note,** on every pass, so
  each pass sounds the same.
- A repeated chord rings on whole, with nothing struck in its bar.
- Where no neighbouring chords share a key, Tied plays the same as
  Block.
- **Spelling.** Two chords may spell a shared key differently (G♯3 and
  A♭3). Whatever names a bar's notes uses that bar's chord's spelling.
- A sound that dies away does so under a tie too: Pluck is silent long
  before the bar ends, as in Block today. The hint therefore names the
  sounds it suits.

## 4. Strum

Strum is Off, Fast or Slow. Off is the default and plays every note as
today.

- **What is strummed:** the notes of the chord part that start on the
  same step, taken together, whatever their lengths. A note that starts
  alone is not changed. Nor is a note that rings on in Tied: only the
  notes struck in that bar are strummed.
- **How:** the lowest note starts on the step and each higher one starts
  one gap after the note below it. The gap is an eighth of a step (a
  1/128 note) for Fast and half a step (a 1/32 note) for Slow.
- **The ends do not move.** Each note ends where it would without Strum,
  so all of them are heard together once the last has started.
- **Short hits.** Slow uses Fast's gap for a strike whose last note
  would otherwise start after the middle of its shortest note. This
  happens with two or more gaps on hits of one step, with four or five
  notes on hits of two steps, and with five on hits of three, so one bar
  of Push can have both gaps. Fast always fits: five notes take half a
  step, and no hit is shorter than one.
- Loudness does not change with Strum.
- Tapping a chord and Hear the pair still strike the notes together, so
  that chords are compared alike.

## 5. The chord part's sheet

In the order of the redesign's section 6.5, the part's own settings
become:

1. Voicing and Voice leading, as now.
2. **Rhythm**, a menu with the three groups of section 3, and the hint
   of the chosen one.
3. **Strum**, three buttons: `Off`, `Fast`, `Slow`, and the hint of the
   chosen one. It is hidden for Broken chord, Build-up and Cascade,
   which never start two notes together. It stays for Dotted and Anchor,
   whose inner notes are several in larger voicings and one in a triad.
   Its value is kept and returns with another rhythm.
4. Steps in one bar.
5. **Invent another,** a button shown for Invent only, with the hint
   `Makes up a different pattern; it then repeats every bar.`
6. Roll voicing and pattern. It draws one of the three groups first and
   then a rhythm in it, so that the many broken chords do not crowd out
   the rest. The voicing is drawn evenly. If both come out as they are,
   it draws again. When it lands on Invent it draws a new seed too, and
   from Invent to Invent the pattern changes, as with Invent another. It
   leaves Strum alone.
7. **More ▸,** for Invent only: the Seed, as the arpeggiator has it,
   named in the closed row when it is not the default.

| Choice | Hint |
|---|---|
| Tied | `Notes that two chords share keep ringing; only the others change. Suits sounds that hold, such as Soft pad.` |
| Charleston | `One chord on the first beat, then a short one just ahead of a beat. Common in jazz and lo-fi.` |
| Push | `Groups that lean across the beat, as in pop and house. Matches the bass's Push.` |
| Backbeat | `Short chords where the snare usually goes, as in soul and reggae.` |
| Funk | `Short, uneven hits, mostly between the beats.` |
| Rocking | `The low note and the rest of the chord take turns.` |
| Build-up | `The notes enter one by one, from the bottom, and keep ringing.` |
| Outside in | `The lowest and highest notes together, answered by the ones between.` |
| Dotted | `Evenly spaced strikes that drift across the beat.` |
| Anchor | `The low note holds while the others float above it.` |
| Cascade | `The notes fall quickly from the top and keep ringing, twice a bar.` |
| Bounce | `The low note and short chords trade places between the beats.` |
| Run and land | `A quick run up to the whole chord, which then holds.` |
| Invent | `Makes up a broken pattern from the chord's notes that repeats every bar.` |
| Strum: Off | `Strum: off, so all the notes of a chord start together.` |
| Strum: Fast | `Strum: the notes start one just after another, like a guitar.` |
| Strum: Slow | `Strum: the notes roll upwards one by one, like a harp. Short chords use Fast.` |

`Start again` returns Rhythm to Block, Strum to Off and the seed to its
default.

## 6. What you see

- **The lanes, the large roll and the keyboard** show every note at its
  exact time. A tie is one long note across the bar line. A strum is a
  small staircase in the large roll; in the lanes a Fast one is too
  small to see.
- **The large roll, tied:** a ringing note counts as one of the bar's
  notes in every bar it rings through. It is named again at each bar's
  start, the roll scrolls and fades for it as for a struck note, and the
  spelling at the left counts it once per bar. On a phone, which shows a
  bar at a time, no page has a note without a name.
- **The step grid, strummed:** all notes of a strike are in the square
  where it starts. A line under the grid says what the squares cannot:
  `Strummed: each note starts a 1/128 note after the one below.`, or `a
  1/32 note`. Where Slow mixes both gaps in the bar it says `a 1/32 note
  after the one below, or a 1/128 note on short chords.` The line names
  the gaps the bar really has, so only the 1/128 note where every strike
  falls back to it. It is absent when no strike in the bar has two
  notes. The grid marks the step that sounds, as now.
- **The step grid, tied:** the first square lists only the notes struck
  there, and a line under the grid names the others: `Still ringing from
  the bar before: G3.` A square shows the chord's name only when every
  note of the chord is struck there. A bar with nothing struck shows
  held squares only.
- **Both lines** can show, the strum's first. While Tied is chosen, or
  Strum is on and shown, their room is kept in bars that don't need
  them, so that nothing below moves as the loop plays.
- **Notes to copy** lists every note of each chord, as without ties,
  spelled as in that chord. A note that rings on from the bar before is
  marked in words: `G3 (tied)`. The keys outlined while the loop is
  stopped are the whole chord too.
- **As text,** in the large roll's description, a strum is one phrase
  that names the step where it starts, and lengths as they would be
  without Strum: `C3 E3 G3 at 2.1, strummed a 1/32 note apart, 16
  steps`. Where they differ, as in Ballad and Tied, each length names
  its notes: `C3 E3 G3 at 1.1, strummed a 1/128 note apart: C3 for 48
  steps, E3 for 32 steps, G3 for 16 steps`. A bar that tied notes ring
  into names them first, `G3 still ringing`, also when nothing is struck
  in it.

## 7. While it plays

- Changing Rhythm or Strum, inventing another pattern and typing a seed
  take effect at once, like every other edit. An edit during a strum
  neither drops nor repeats a note that is still to come (ADR 0028).
- **Editing under a tie.** An edit that changes how long a sounding note
  lasts strikes the part's sounding notes again at the next step, as
  today. With Tied that can be an edit to a later bar, such as adding a
  chord that shares a note with the last one while that one plays.
  Avoiding it would need a way to lengthen a note already handed to the
  sound engine, which this work leaves out.
- The speed limits of [Smooth edits](2026-12-24-smooth-edits.md) and
  section 7 of [Larger piano roll](2026-12-24-larger-piano-roll.md) hold
  with a strummed Pulse in Spread sevenths over 16 chords.
- No loop goes past full scale (section 7 of the [Bass
  line](2026-12-23-bass-line.md)) with the new rhythms, an Invent
  included, and Strum.

## 8. Saving

The fourteen rhythms join the list of known ones. Strum and Invent's
seed are new saved fields of the chord part. Without them, or with an
invalid value, Strum is Off and the seed is the default. Loops from
before this work load unchanged and play the same notes.

## 9. Tests

- **Core,** test-first:
  - each new rhythm in each time signature against section 3's tables;
    no two of all the written rhythms, Tied aside, give the same notes,
    starts and lengths in any time signature, with three, four and five
    notes; each plays every note of the voicing in every Voicing style;
    Tied differs from Block on chords that share a key and equals it on
    chords that do not; the six old ones unchanged;
  - the new broken chords with voicings of three, four and five notes;
  - Invent: every rule of 3.3 over many seeds, in each time signature
    and with each size of voicing; the same seed gives the same pattern;
    100 seeds give at least 90 patterns in each time signature;
  - Tied: a note shared by two, three and all bars; a repeated chord; a
    loop of one chord; the loop's end; the same name an octave away; a
    shared key spelled in two ways; with voice leading on and off;
  - Strum: both gaps with two to five notes; exact starts and unmoved
    ends; the short-hit rule on both sides of its limit, five notes on
    three steps included; Ballad's low note and upper notes as one
    strike; Tied's struck notes only; notes that start alone; Off giving
    today's notes for every old rhythm;
  - the readouts of section 6: the grid, the notes to copy, the outlined
    keys, and a shared key's spelling in each of them.
- **Playback:** a strum handed over at its exact times, across the
  loop's end and with an edit in the middle; a tied note not struck at
  the bar lines, and struck again on the next pass; during a tie, an
  edit to a later bar (adding, changing, moving and removing a chord), a
  tempo change, switching the part on, and a late tick.
- **State:** saving, defaults, invalid values, a saved state from before
  this work, and a roll that leaves Strum alone, reaches every group and
  draws a new seed with Invent; Invent another, which never gives the
  pattern now playing; another time signature and back, which gives the
  first pattern again; `Start again`, which resets Strum and the seed,
  and Undo, which brings both back.
- **Component:** the grouped menu, the hints, Strum hidden and back with
  its value; Invent another and More for Invent only; each line under
  the grid, both and neither, with the controls below staying where they
  are; the tied marks; the keys lit in a bar with nothing struck; the
  large roll's names, scrolling and fades for a ringing note, and its
  text for both gaps, Ballad, Tied and a bar with nothing struck.
- **Sound:** no clipping, measured offline as for the bass, with Spread
  sevenths: Pulse at 200 BPM with each Strum in Electric piano, and Tied
  on one repeated chord in Soft pad, and Cascade and one fixed Invent at
  200 BPM in Electric piano, each with the bass spec's arpeggio and bass
  beside it.
- **Speed:** the measurements of section 7.
- **Browser,** in all six projects: choose Tied, see a note cross a bar
  line, then choose Charleston with a Slow strum, play it, reload and
  find the same; choose Invent, invent another, reload and find it
  again.

## 10. Left to the builder

Exact velocities within section 3; the weights of Invent's draw and its
default seed; names of types and modules; how a tied note and a strike
are marked in the note events; where the new lines sit under the grid.
