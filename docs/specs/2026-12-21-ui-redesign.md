# UI redesign: the stage and tap to reveal

- **Date:** 2026-12-21
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). Answers
  issue #21, and gives issues #22, #23 and #24 and the bass line their
  place in the new layout.
- **Wireframes:** "Astrochord redesign wireframes" (design canvas, seven
  screens, approved by the owner on 2026-12-21). This spec describes
  them in words, so it stands without the canvas; where the two differ,
  this spec wins.

## 1. Intent

Each work package added its controls where they fitted at the time. The
page is now fourteen sections in one column at most 40rem wide. On a
phone it is one long scroll that shows everything at once, which is the
"dense panels" anti-goal of the v1 design (section 3). On a tablet or
desktop it is a narrow strip with empty margins.

The redesign keeps every feature and rebuilds the layout around one
idea: **the progression and what plays are always on screen (the
stage), and every detail is one tap away, next to what it is about.**

**Goals**

- A newcomer hears a loop within two taps of opening the page, without
  reading anything.
- The stage, the chord buttons and Play are the only things on screen
  until something is tapped.
- Every current feature stays reachable, each in one obvious place
  (section 9 lists them all).
- Wide screens use their width: three panes instead of one column.
- The layout has a named home for the features coming next: the bass
  line, part levels, sound shaping (ADSR), longer arpeggios and more
  rates, saved loops and export.

**Non-goals:** a wizard or "start from a vibe" opener (set aside by the
owner); a light theme; new music features in the first package (they
come in the later packages of section 10, each with its own spec where
section 10 says so); dragging to reorder; editing notes in the piano
roll.

**Anti-goals:** a sheet or pane that only moves the old sections into a
drawer; a control that is only reachable by hovering; a layout where
the stage scrolls out of view while a detail is open; showing notes in
the stage that differ from what plays (ADR 0006, rule 7).

## 2. Approaches

The owner chose the combination of the second and fourth (2026-12-20).

1. **Wizard, then studio.** Rejected as the whole app; a skippable
   opener was set aside for now.
2. **Stage plus drawers (chosen, with 4).** The stage in the centre;
   chords, parts and settings open in side panes or bottom sheets.
3. **Tabs: Write / Sound / Learn.** Splits things that belong together,
   such as a chord and its "where next".
4. **Tap to reveal (chosen, with 2).** The default view is the
   progression, Play and the chord buttons; tapping a chord or a part
   opens its details.

## 3. Two layouts

The page has two layouts, chosen by the viewport alone:

- **Wide:** at least 1024 CSS pixels wide and wider than it is tall.
  Tablet landscape and desktop.
- **Compact:** everything else. Phone in either orientation, tablet
  portrait, a narrow desktop window.

Both show the same things in the same order and use the same
components; only where the detail opens differs (a bottom sheet or the
right pane). Rotating a tablet keeps what is open.

### 3.1 Compact

From top to bottom:

1. **Top bar:** the name "Astrochord", the **key button**
   (`C major · 96 · 4/4 ▾`, opening the key and tempo sheet, 6.4) and
   the **menu button** (☰, 6.7).
2. **The stage** (section 4): the progression strip and the What plays
   lanes.
3. **Chord buttons** (section 5): the chords of the key, Triads and
   7ths, a collapsed Borrowed row, and a line of three buttons:
   Presets, Roll dice, Undo.
4. **The play bar,** fixed to the bottom of the screen: a large Play or
   Stop button and the position (`Bar 2 of 4 · Am`), with the sound
   status under it when there is one (7.1).

Tapping something opens its **sheet** from the bottom (6.1). While a
sheet is open, the stage shrinks to the progression strip and the lane
it concerns, pinned at the top, so the user still sees what they are
changing and can tap another chord or lane.

### 3.2 Wide

- **Top bar** across the page: the name, then key, scale, tempo and
  time signature as inline controls (no sheet needed), then My loops and
  Export once section 10's R6 lands, the menu button, Undo and Play.
- **Left pane** (about 18rem): the chord buttons, with the Borrowed row
  expanded, then Presets and Roll dice.
- **Middle pane** (the rest): the stage, with the lit keyboard under the
  lanes and **Notes to copy** under the keyboard (4.4), since there is
  room for them.
- **Right pane** (about 22rem): whatever is tapped, the same content as
  the compact sheet. With nothing tapped it shows the progression card
  (6.3), so the pane is never empty.

The page grows to at most 100rem wide and centres beyond that. Each
pane scrolls on its own; the top bar and the stage do not scroll away.

## 4. The stage

### 4.1 Your progression

- A row of chord tiles, one per bar, each with the chord name, Roman
  numeral and the function colour, then a `+` tile while there is room
  (up to 8 chords, as now). The `+` tile scrolls the chord buttons into
  view (compact) or moves focus to them (wide).
- The title "Your progression" carries an **Explain** button (ⓘ) that
  opens the progression card (6.3).
- Tapping a tile selects that chord and opens its card (6.2). Tapping
  the selected tile again closes it.
- During playback the playing tile is lit, as now.
- Hint under the row, shown only while no chord has ever been tapped in
  this visit: `Tap a chord to explore it.`

### 4.2 What plays: the lanes

- One **lane** per part, in a fixed order: Chords, Arp, Bass (Bass from
  R3), Drums later. Each lane is that part's piano roll over the whole
  loop, sharing its time axis with the progression row above, with the
  playhead across all lanes.
- Each lane is labelled with its name and a ▸ and opens that part's
  sheet (6.5) when tapped anywhere.
- A part that is off keeps its lane, empty, labelled
  `Off · tap to add an arpeggio` (or `a bass line`), so the part is
  discoverable without a separate menu.
- Hint above the lanes, shown only while no lane has been tapped in
  this visit: `Tap a lane to change how it plays.`
- The lanes replace the single piano roll and the step grids on the
  main screen. The step grid moves into each part's sheet (6.5) and
  Notes to copy into the sheet or the middle pane (4.4).

### 4.3 The keyboard

- **Wide:** the lit keyboard sits under the lanes, as now.
- **Compact:** a `Keyboard ▸` row under the lanes expands the lit
  keyboard in place; whether it is open is saved with the state. The
  chord card's How it's built and Hear the pair show their own keyboard
  (as now), so the keyboard is never needed to explore a chord.

### 4.4 Notes to copy

The note list for each chord, with octave numbers and the hint
`Middle C is C3, as in Ableton Live.` It stays as it is, and is shown:

- **Wide:** under the keyboard in the middle pane, always.
- **Compact:** at the end of each part's sheet, under a collapsed
  `Notes to copy ▸` row, listing that part's notes only.

## 5. The chord buttons

As now: one button per scale degree (`Am · vi`, coloured by function),
the Triads and 7ths toggle, and the borrowed chords marked as borrowed.
Tapping a chord plays it and adds it to the end.

- **Borrowed:** compact shows a collapsed `Borrowed ▸` row that expands
  in place; wide shows the row expanded, titled
  `Borrowed from C minor` (the parallel key's name).
- **Function colours:** the heading `Chords in C major` has a small
  legend of the three colours with their names; tapping a name shows its
  hint (`Tonic: home, stable and resolved.`). It replaces the separate
  legend section.
- **Hint** under the buttons: `Tap to hear it and add it to the end.`
- When the progression is full, the buttons still play the chord but
  say `Full: remove a chord to add more.` instead of adding it, as now.

## 6. What opens

### 6.1 Sheets and the right pane

- One detail is open at a time: a chord, the progression, a part, the
  key, the presets or the menu. Opening another replaces it.
- **Compact:** a bottom sheet. It opens at about 60% of the screen
  height, can be pulled up to full height or down to close, and has a ✕
  button. It is not modal: the pinned strip and lane stay tappable.
- **Wide:** the right pane, with a ✕ button that returns it to the
  progression card.
- Escape closes the detail and returns focus to what opened it. Opening
  moves focus to the detail's heading. The tile or lane that opened it
  shows it is selected and carries `aria-expanded`.
- What is open is not saved; a reload starts with nothing open.

### 6.2 The chord card

Opened by tapping a tile in the progression.

- **Header:** the chord name, numeral and function with its hint
  (`Am · vi · Tonic. Tonic: home, stable and resolved.`) and
  `Bar 2 of 4`.
- **Three tabs:**
  - **Where next:** today's Strong, Smooth and Twist suggestions, each
    with its reason and Hear and Add buttons. Add inserts after this
    chord, as now.
  - **How it's built:** today's notes, intervals and keyboard.
  - **Why it's here:** this chord's line from the progression
    explanation: how it follows the chord before it and leads to the
    next, with the cadence name when there is one.
- **Footer:** `◂ Move`, `Move ▸` and `Remove`. These replace dragging
  and the per-chord buttons in the strip.
- The tab last chosen stays chosen when another chord is tapped.

### 6.3 The progression card

Opened by Explain (ⓘ) next to "Your progression"; the default content
of the right pane on wide screens.

- Today's Explain my progression, chord by chord, with each move and
  its cadence name.
- The preset's name and its one-line note when the progression matches
  a preset (as now).
- `Clear` (with Undo available afterwards, as now).
- With no chords: `Add chords to see why they work together.`

### 6.4 Key and tempo

The key button opens it on compact; wide shows the same controls inline
in the top bar.

- **Key:** twelve buttons, spelled for the key (B♭, not A♯).
- **Scale:** six buttons, each with its hint
  (`Dorian: minor, with a brighter sixth note.`).
- **Tempo:** a slider from 40 to 200 BPM with `−` and `+` buttons and
  the value.
- **Time signature:** 4/4, 3/4, 6/8.
- Changes apply at once and keep the progression's numerals, as now.

### 6.5 The part sheets

Opened by tapping a lane. Each part sheet has a row of the part names at
the top (`Chords`, `Arp · on`, `Bass · off`) to switch parts without
closing, then the part's controls in this order:

1. **On/off switch** with the part's one-line purpose
   (`Play a bass line. The left hand: low notes under the chords.`).
   The chord part gets a switch from R2; the arpeggiator has one now.
2. **Sound** (7.2).
3. **Shape** (from R4, section 8.2).
4. **The part's own settings,** as now:
   - Chords: Voicing (Close, Open, Spread), Voice leading with its
     hint, Rhythm (the patterns of the current meter).
   - Arp: Order (the most used modes as buttons, the rest under
     `More ▾`, grouped as now), Rate, Octaves, Gate, and Length from R5.
5. **Steps in one bar:** the part's step grid for the selected bar (or
   the playing bar), as now.
6. **Roll a new feel** (the part's dice).
7. **More ▸** (6.6), arp only for now.
8. **Notes to copy ▸** (compact only, 4.4).

### 6.6 More: advanced settings

A collapsed `More ▸` row near the end of a part sheet keeps settings
that change the result in ways a beginner does not need to understand
first. Opening it is remembered for the visit, not saved.

- **Arp:** Hits and Rotate (the Euclidean rhythm, with its hints and
  the named rhythms), and the Seed with its editor.
- Any later setting that is a refinement of a part, not a new choice of
  how it sounds, goes here too. The Custom ADSR sliders do not: they
  open under Shape (8.2).
- When a More setting is not at its default, the row says so
  (`More ▸ · 5 of 16 rhythm`), so a changed setting is never hidden
  without a trace.

### 6.7 The menu (☰)

Until R6 lands: `Start again` (clears the progression and resets the
parts to their defaults, with Undo available), `Sounds and credits`
(each sound with its credit and licence, from the sound catalogue) and
`About Astrochord` (one paragraph and a link to the source). R6 adds
Your loops and Export at the top (8.4).

### 6.8 Presets

Opened by the Presets button.

- A row of style buttons: Pop, Rock, Jazz, Soul/R&B, Lo-fi, EDM. The
  last style chosen in the visit is preselected.
- Under it, the style's presets, each as one row: its name, its chords
  in the current key (`C · G · Am · F`) and its one-line note.
- Tapping a row loads it, replacing the progression, as now. The sheet
  stays open so another can be tried, and the stage shows
  `Loaded "Axis". Undo` until the next change.

## 7. States

### 7.1 First visit and the empty progression

There is no separate first-visit screen. A first visit is the empty
state, which looks like this:

- The progression row shows three tiles' worth of space with
  `Start here` and two buttons: **Try a preset** (opens 6.8) and **Roll
  dice** (as now: a sensible random progression).
- The lanes are shown empty, with `Add chords to hear them here.`
- The chord buttons are in their usual place, with their hint.
- Play is disabled, with `Add a chord to play.` under it.
- Nothing else is on screen. The four-chord loop the user gets from
  Roll dice and Play is the "two taps" of the goals.

### 7.2 Sounds and loading

- The Sound control in a part sheet opens a list of the catalogue's
  sounds. Each row shows the name, a few words on its character (the
  catalogue's), and, for a sound that has to be downloaded and is not
  loaded yet, its size (`4.2 MB`).
- Choosing a sound that needs loading shows its progress in that row
  (`Loading · 40%`) with a Cancel button, using the progress and
  cancelling the engine already offers (ADR 0022). The part keeps its
  previous sound until the new one is ready.
- A failed load leaves the previous sound, says so in the row
  (`Couldn't load. Check your connection and try again.`) and offers
  Try again.
- When a saved sound is missing and another replaces it, today's notice
  moves to the part's lane (`Electric piano is playing instead.`) and
  its sheet.
- The audio status (`Sound starts with your first tap.`, `Sound is
  paused. Tap a chord or Play to wake it.`, and so on) moves under the
  Play button, in the play bar (compact) or the top bar (wide). The
  failure message stays visible until sound starts.

### 7.3 Playing

- Space toggles Play on a keyboard when focus is not in a text field or
  on a control that uses Space.
- Changing anything while playing applies at the next safe point, as
  now.

## 8. Homes for the next features

The first package (R1) builds the layout above with today's features
only. These features arrive later, in the packages of section 10; this
section fixes where they go and how they look, so R1 leaves room for
them and their own specs only add the music.

### 8.1 Part switches and levels (R2)

- Every part, the chord part included, has an on/off switch in its
  sheet and a small on/off dot at the start of its lane, which toggles
  without opening the sheet.
- A part that is off is neither drawn in the stage, nor played, nor
  listed in Notes to copy (ADR 0006, rule 7). Its lane shows the `Off`
  label of 4.2.
- With every part off, Play stays enabled and the stage says
  `All parts are off. Turn one on to hear the loop.`
- Each part sheet gets a **Level** slider under the switch, from silent
  to full, with the hint `Level: how loud this part is against the
  others.` The level changes loudness only: the notes, their velocities
  and the display stay the same. Default: full for every part.
- There is no separate mute: the switch is the mute. A mixer view with
  all levels side by side is left out until there are four parts.

### 8.2 Sound shaping, ADSR (R4, issue #24)

- **Per part,** not per sound: the same sound can be shaped differently
  in two parts, and the setting sits in the part sheet the user is
  already in.
- **Shape** is a row of named shapes: `Natural` (the sound as made, the
  default, today's envelope), `Short`, `Soft`, `Long tail` and
  `Custom`. Hint: `Shape: how each note starts and fades.`
- **Custom** opens four sliders under the row, each with its hint:
  `Attack: how fast the note starts.`, `Decay: how fast it drops to the
  held level.`, `Sustain: how loud it stays while held.`, `Release: how
  long it rings after it ends.` Moving a slider from a named shape
  switches to Custom, starting from that shape's values.
- The shapes and the sliders' ranges are left to R4's plan; the
  envelope crossing the player interface needs a new ADR amending
  ADR 0022.

### 8.3 Bass line (R3)

- A third part with its own lane and sheet, off by default, using the
  layout of 6.5: switch, Level, Sound, Shape, **Pattern**
  (`Root`, `Root-5th`, `Octaves`, `Walking`, each with a one-line
  hint), Steps in one bar, Roll a new line, Notes to copy.
- It plays in the bass sound's range, below the chord part.
- The patterns' musical rules need their own spec (bass line
  generator, the v1 design's planned next non-goal).

### 8.4 Saved loops and export (R6, issue #22)

- **Your loops** opens from the menu (compact) or My loops in the top
  bar (wide), in the sheet or right pane:
  - `Save this loop…` asks for a name, suggesting one
    (`A minor · 78 BPM`).
  - The saved loops, newest first, each with its name, key, meter,
    tempo, its parts that are on, and Open. Opening replaces the
    current loop, with Undo.
  - Rename and Delete on each loop, Delete with Undo.
- **Take it to your DAW** sits under the loops (compact) or opens from
  Export (wide): one row per format with a one-line description and an
  Export button. The wireframes show MIDI file (every part on its own
  track), piano roll image or PDF, and sheet music; which formats
  ship, and in what order, is left to R6's spec.
- Export supersedes part of ADR 0011 and needs a new ADR. Sheet music
  may need a new dependency, which needs the owner's approval
  (ADR 0013).
- The working session stays saved on the device as now; saved loops
  are separate and do not replace it.

### 8.5 Longer arpeggios and more rates (R5, issue #23)

- **Rate** becomes a menu: the current 1/4, 1/8 and 1/16, plus the
  rates R5's spec adds (triplets such as 1/8T are the first
  candidates).
- **Length** joins the main arp settings, as buttons: `1 bar` (today),
  `2 bars`, `Whole loop`. Hint: `Length: how long the pattern runs
  before it repeats.`
- What "longer" means musically is left to R5's spec.

## 9. Where every current feature goes

| Today | Compact | Wide |
|---|---|---|
| Key and scale | Key and tempo sheet | Top bar |
| Time signature, tempo | Key and tempo sheet | Top bar |
| Transport, position | Play bar | Top bar (Play), stage (position) |
| Audio status | Play bar | Top bar |
| Presets and their notes | Presets sheet; note in progression card | Right pane |
| Chord palette, Triads/7ths | Under the stage | Left pane |
| Borrowed chords | Collapsed row | Left pane, expanded |
| Function legend | Legend in the chord heading | Same |
| Progression strip | Stage | Stage |
| Select, move, remove a chord | Chord card footer | Same, right pane |
| Clear | Progression card | Same |
| Roll dice, Undo | Under the chord buttons | Left pane; Undo in top bar |
| Where next, Hear the pair, Add | Chord card, Where next | Same, right pane |
| How it's built | Chord card | Same |
| Explain my progression | Progression card; Why it's here | Right pane by default |
| Chord part settings and dice | Chords sheet | Right pane |
| Arp switch, Order, Rate, Octaves, Gate, dice | Arp sheet | Right pane |
| Arp Hits, Rotate, Seed | Arp sheet, More | Same |
| Sounds | Part sheet, Sound | Same |
| Sound replaced notice | Lane and part sheet | Same |
| Step grids | Part sheet | Same |
| Note list | Part sheet, Notes to copy | Middle pane |
| Piano roll | Stage lanes | Same |
| Lit keyboard | Stage, `Keyboard ▸` | Middle pane |

Nothing is removed. R1 adds only what the new layout needs: Explain
(ⓘ), the compact keyboard row, the menu's three entries, the
`Loaded "…". Undo` line after a preset, and Space for Play.

## 10. Packages and order

The redesign comes first, so the features of issues #22, #23 and #24
land in the new layout (the open question of issue #21).

| # | Package | Needs its own spec | What can be tried afterwards |
|---|---|---|---|
| R1 | **Stage and tap to reveal** | No: this spec | The new layout at every size, with today's features. |
| R2 | **Part switches and levels** | No: section 8.1 | Chord part on/off, a level per part. |
| R3 | **Bass line** | Yes: the patterns | A bass part in its own lane. |
| R4 | **Sound shaping** | No, but an ADR | Named shapes and Custom ADSR per part. |
| R5 | **Longer arpeggios, more rates** | Yes: issue #23 | Length and the new rates in the arp sheet. |
| R6 | **Saved loops and export** | Yes: issue #22, and an ADR | Your loops, then export. |

R1 is large, so its plan may split it into tasks along these lines:
the layout shell and the two layouts; the stage and lanes; the sheet
and right pane; the chord and progression cards; the part sheets and
More; key and tempo, presets, menu and the empty state. Each task
leaves the app usable. R3 to R6 can come in any order after R2.

## 11. Saving

R1 adds one saved field, whether the compact keyboard row is open
(4.3), defaulting to closed. A saved state from an earlier version loads
as now. Later packages add their own fields, each with a default for
older saved states.

## 12. Tests

- **Component tests** for each new component: the stage and its lanes,
  the sheet, the chord card's tabs and footer, the progression card,
  the part sheets and More, key and tempo, presets, the menu, and the
  empty state, including focus moving to an opened detail and back on
  Escape.
- **Layout:** a component or browser test that the compact layout is
  used below 1024 pixels or in portrait, and the wide layout otherwise.
- **Browser tests** in all six Playwright projects for the flows:
  first visit to a playing loop (Roll dice, Play); tapping a chord to
  add it, opening its card, adding a Where next suggestion and moving
  it; opening a lane and changing the part; loading a preset and
  undoing it; changing the key. The iPad projects also rotate to
  landscape and check that the wide layout appears with the open detail
  kept.
- The existing browser tests move to the new layout; each flow they
  cover today keeps a test.

## 13. Visual style

Within the product principles, as before: dark, playful, a light
sci-fi flavour. The current colours and custom properties stay the
starting point. The wireframes are greyscale with one accent for what
is selected; the function colours and the part colours stay as they
are. Touch targets stay at least 44 pixels. Final spacing, type sizes
and motion are left to the builder, with motion limited when the user
asks for reduced motion.

## 14. Left to the builder

The exact breakpoint behaviour between 1024 pixels and the pane widths;
the sheet's gestures beyond open, pull and close; the component split;
the lane drawing (it may reuse the piano roll); the wording of hints not
quoted here, following ADR 0012.
