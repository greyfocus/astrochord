# New idea: dice for a whole loop

- **Date:** 2026-12-25
- **Status:** Proposed
- **Note:** Frozen once approved, like every spec (ADR 0001). It needs
  [ADR 0030](../adr/0030-sounds-belong-to-a-family.md) and is built
  after R5, the [longer arpeggios](2026-12-24-longer-arpeggios.md). It
  replaces these rules of the [UI redesign](2026-12-21-ui-redesign.md):
  - the line of buttons in section 3.1, Presets and Roll dice in 3.2 and
    the two buttons of the empty progression in 7.1 (section 6 here);
  - what loading a preset changes, in 6.8 (section 5 here).

## 1. Intent

The owner found that most loops sound alike, whatever their chords,
scale or arpeggio. A look at the generator showed why. Rolling the dice
changes the chords and nothing else, and loading a preset only adds its
scale, so a jazz preset and an EDM one play at the same tempo, in the same
rhythm, with the same sounds. In a
[listening page](https://claude.ai/artifact/JA1s4vrunMDPoEc3L3oqeu) with
that and six other changes side by side, the owner found that all of
them matter. This is the first; section 10 orders the rest.

**Goals**

- One tap gives a whole loop whose chords, tempo, rhythms, voicing and
  sounds suit each other.
- Two taps of New idea never share their chord rhythm or their style.
- Presets sound like their style.
- One Undo brings back everything the tap replaced.

**Non-goals:** new rhythms, sounds, effects or drums (section 10);
chords that last other than one bar; keeping some settings while rolling
the rest, beyond what Roll chords does; a history of ideas; loudness
balance.

**Anti-goals**

- Settings drawn independently, so that most ideas are a muddle.
- An idea that cannot be taken apart: every value it sets is one the
  user can see and change in the controls that exist.

## 2. Approaches

1. **Written recipes with a few open choices (chosen).** Each recipe is
   a small arrangement that works, such as a slow ballad. The dice pick
   a recipe, then draw what it leaves open. The variety comes from the
   recipes, so it grows as later packages add to the table.
2. **Draw every setting at random.** The most combinations, but a fast
   arpeggio over offbeat stabs in a slow pad is as likely as anything
   else.
3. **Only make presets bring a style.** The smallest change, but the
   dice would keep producing the sameness this is about.

## 3. The recipes

Two for each preset style. Where a cell lists several values, one is
drawn, each equally likely; tempo is any even number in its range. Voice
leading is on in all of them. *7ths* and *triads* set the kind of every
chord, and the Triads and 7ths choice of the chord buttons with it.

| Recipe | Style | Time | BPM | Scales | Chords |
|---|---|---|---|---|---|
| **Bright pop** | Pop | 4/4 | 104–120 | major, Mixolydian | 4 or 8 triads |
| Slow ballad | Pop | 4/4 | 66–78 | major, minor | 4 or 8 triads |
| **Driving rock** | Rock | 4/4 | 126–144 | Mixolydian, minor, major | 4 triads |
| Slow six-eight | Rock | 6/8 | 84–100 | minor, major | 4 or 8 triads |
| **Walking trio** | Jazz | 4/4 | 120–150 | major, minor, Dorian | 4 or 8 7ths |
| Jazz waltz | Jazz | 3/4 | 132–160 | major, Dorian, Lydian | 4 or 8 7ths |
| **Slow groove** | Soul/R&B | 4/4 | 72–88 | minor, Dorian, major | 2 or 4 7ths |
| Warm pads | Soul/R&B | 4/4 | 84–98 | major, Mixolydian | 4 7ths |
| **Late-night keys** | Lo-fi | 4/4 | 70–84 | major, Dorian | 2 or 4 7ths |
| Drifting notes | Lo-fi | 4/4 | 76–90 | minor, Lydian | 4 7ths |
| **Dance arpeggio** | EDM | 4/4 | 122–132 | minor, Dorian | 4 triads |
| Club stabs | EDM | 4/4 | 118–128 | minor, Phrygian | 2 or 4 triads |

The recipe in bold is its style's **main recipe** (section 5).

| Recipe | Chords play | Arpeggio | Bass |
|---|---|---|---|
| Bright pop | Boom-chick, Close, keys | pluck: Threes or Stairs, 1/8, 1 octave, Short | Root, Push |
| Slow ballad | Ballad, Spread, keys | off | Root, Held |
| Driving rock | Pulse, Open, keys | off | Root, Eighths |
| Slow six-eight | Broken chord, Open, keys | off | Root-5th, Held |
| Walking trio | Offbeat stabs, Open, keys | off | Walking |
| Jazz waltz | Boom-chick, Close, keys | off | Walking |
| Slow groove | Pulse, Close, keys | off | Octaves, Push |
| Warm pads | Block, Spread, pad | keys: Pedal or Pinky, 1/8, 1 octave, Long | Root-5th, Push |
| Late-night keys | Ballad, Open, keys | off | Root-5th, Held |
| Drifting notes | Block, Open, pad | keys: Invent, 1/8, 5 hits, 1 octave, Long, 4 bars | Root, Held |
| Dance arpeggio | Block, Open, pad | pluck: Up and down or Converge, 1/16, 2 octaves, Normal | Root, Offbeat |
| Club stabs | Offbeat stabs, Close, pluck | off | Octaves, Eighths |

- **keys, pad, pluck** and the bass's **bass** are families of sounds
  (ADR 0030). The idea draws one of the family's sounds that can play
  without a download, or has been downloaded; with none, the part's
  default sound.
- **A part the recipe uses** is switched on, the chords included, and
  every setting of it that the table leaves out is at its default. So
  the arpeggio plays every step unless the table says otherwise, and a
  setting added later, such as Strum, is at its default until a recipe
  names it. The arpeggio and the bass, when used, get new seeds.
- **A part the recipe leaves off** is only switched off. Its settings,
  sound and seed stay, for when it is switched on.
- The table is data: a later package adds a recipe, or a value to a
  cell, without other changes.

## 4. What the dice draw

**The recipe.** `New idea` draws from the recipes of every style, but
never one with the style or the chord rhythm of the last recipe used.
That leaves at least eight to choose from. The last recipe is the one
last applied in this visit by any route: `New idea`, a style's own
button or a preset in its style (section 5). Neither Undo nor the user's
own edits change which one that is.

**The home note.** Any of the twelve, each equally likely.

**The chords.** They follow Where next's suggestions, as today's dice
do, with these additions:

- **Four chords** start at the home chord and end where the loop closes
  home, as today. One loop in three then starts at one of its other
  chords instead: the same circle, entered elsewhere, so not every idea
  opens at home.
- **Eight chords** are four, then the same four with another last chord
  that also leads home. They always start at the home chord.
- **Two chords** are the home chord and one of the scale's own chords
  that leads home, whether or not Where next would suggest it from the
  home chord. (It suggests no ♭II from i in Phrygian, which is the
  scale's best-known move.)
- **No diminished triads,** which sound sour as one chord in four.
  Half-diminished sevenths stay.
- **At most one borrowed chord** in a group of four, so the scale is
  still heard.
- **The scale's own colour.** In Dorian, Mixolydian, Lydian and Phrygian
  at least one chord of the loop, besides the home chord, is the scale's
  own and contains the note that sets
  the scale apart from plain minor or major: the sixth, the seventh, the
  fourth and the second. Without it the loop would not sound like its
  scale.

Every recipe can meet these rules in every key it allows.

**Roll chords** is today's Roll dice under a new name. It draws four
chords by today's rules, in the current scale, and changes nothing else.
It is the way to keep an idea's sound and try other chords in it.

## 5. Presets in their style

- The preset card gets a switch, **Play it in its style**, on by default.
  Its state is kept for the visit, not saved.
- **On,** loading a preset also applies its style's main recipe, except
  what the preset decides: chords, scale and triads or 7ths. The home
  note stays, as now. Nothing is drawn: the tempo is 112 for Pop, 136
  for Rock and Jazz, 80 for Soul/R&B, 76 for Lo-fi and 126 for EDM; a
  cell with several values gives its first; a family gives its first
  sound that can play, in the catalogue's order; the seeds are the
  defaults. So presets of one style differ in their chords alone and can
  be compared, and those of two styles differ in at least two of chord
  rhythm, voicing, chord sound, arpeggio and bass.
- **Tapping the preset that is loaded** applies the style if any value it
  sets differs, for example after the switch was turned on. Turning the
  switch changes nothing by itself.
- **Off,** a preset replaces the chords and the scale, as today.
- Above the presets of the chosen style, a button rolls an idea in that
  style: `New Jazz idea`. It draws from the style's recipes, never the
  last recipe used, so with two recipes it takes turns. The card stays
  open.

## 6. What you see

- **The buttons.** `New idea` comes first, then `Presets` and
  `Roll chords`, and on compact screens `Undo`. On a narrow phone they
  wrap onto a second line; none is narrower than its words or less than
  44px high. On wide screens `New idea` takes the full width of the pane,
  above the other two side by side.
- **The empty progression** offers `New idea` first, then
  `Try a preset`. Removing the last chord moves focus to `New idea`; and
  tapping it there moves focus to the progression, as Roll dice does.
- **The stage** says `New idea: Slow ballad. Undo` where a loaded preset
  is named, until the next change. A changed level leaves the line.
- Everything the idea set shows in the controls that already exist: the
  key button, the lanes, the part sheets. An open chord card closes, as
  when a preset loads; any other open sheet stays and shows the new
  values.

| Where | Words |
|---|---|
| New idea | `New idea: chords with a tempo, rhythms and sounds to match.` |
| Roll chords | `Roll chords: four chords that lead into each other and back home, at random. The rest stays as it is.` |
| Play it in its style | `Also sets the tempo, time signature, rhythms and sounds to suit the style.` |
| Presets, switch off | today's hint |

## 7. Undo

- One Undo brings back all that a new idea, or a preset in its style,
  replaced: chords, home note, scale, time signature, tempo, Triads or
  7ths, and each part's settings, sound and switch.
- **Levels are left alone,** by the idea and by its Undo. Changing one
  keeps the Undo, since balancing the parts is part of listening.
  `Start again` still resets the levels, and its Undo restores them.
- **What takes the Undo away.** After a new idea, or a preset in its
  style, a change to any value listed above does, so that Undo never
  throws away later work. That includes tempo, time signature and Triads
  or 7ths. After Roll chords, Clear, Start again, or a preset with the
  switch off, the rules are today's.
- There is one step of Undo, as today. A second new idea replaces what Undo
  holds.

## 8. While it plays

- A new idea, a preset in its style, and the Undo of either take over at
  the next step, from their first bar. Chords, tempo, time signature and
  sounds change together: no old note is struck at the new tempo and no
  new one at the old, and notes already sounding are released. The
  player cannot do this today, since it takes a new sequence and a new
  tempo separately and keeps its place. It needs one call for all three.
  The sound engine's interface does not change.
- **If a sound is not ready yet,** the old loop goes on, at its own
  tempo, until it is, and then all of the above happens at once. If it
  fails to load, what happens is what happens today when a part's sound
  fails. A Play that is still waiting for its sounds starts the new idea.
- **A sound being downloaded for a part** when any of these is tapped is
  cancelled, as Start again does, so that it cannot replace the idea's.
- If the loop is stopped, it stays stopped, as after Roll chords.
- The limits of [Smooth edits](2026-12-24-smooth-edits.md) hold for the
  tap as for any other edit.

Nothing new is saved: an idea is made of values that are saved already.
Loops from before this work load unchanged.

## 9. Tests

- **Core,** test-first, over many seeds:
  - the same seed gives the same idea;
  - every recipe in every key and scale it allows gives a loop that
    arranges without error, with notes in every part that is on;
  - every rule of section 4, for 2, 4 and 8 chords;
  - about one four-chord loop in three starts away from home;
  - New idea never uses the style or the chord rhythm of the last recipe,
    after each route of section 4, and a style's button never the last
    recipe;
  - the main recipe with nothing drawn, for each style, and the
    difference between any two that section 5 promises;
  - a part left off keeps its settings and seed;
  - Roll chords gives today's progressions for the same random numbers;
  - sound families: several sounds, one that needs a download, none.
- **State:** Undo after a new idea and after a preset in its style
  restores every value of section 7; a level changed since is kept; each
  kind of change takes the Undo away or keeps it, as section 7 says; the
  loaded preset tapped again, with the switch on and off.
- **Playback:** a new idea in the middle of a bar, with another tempo and
  time signature, starts at its first bar, and no note is left hanging
  or struck twice; the same for its Undo; a sound that is not ready, one
  that fails, and a download that ends after the tap.
- **Component:** the buttons at 320px, the empty progression, the stage's
  line, the switch and the style's button.
- **Speed:** the tap measured as in Smooth edits, with an eight-chord
  idea in 7ths replacing a Dance arpeggio.
- **Browser,** in all six projects: on a first visit, tap New idea and
  Play; tap New idea again while it plays and see another key button and
  other lanes; Undo and find the first idea; reload and find it still.

**To accept it:** the owner rolls ten ideas in a row and finds that they
do not sound like one loop with other chords.

## 10. What comes next

A proposed order for the other changes, by how much each adds for its
size and what it needs first. Each gets its own spec, and each adds to
the recipes of section 3.

| Order | Work | Why here | State |
|---|---|---|---|
| 1 | Longer arpeggios (R5, issue 23) | Notes between the steps, which 3 needs | Built, with Lift |
| 2 | **New idea dice** | The largest gain for its size, and later work feeds it | This spec |
| 3 | More ways to play chords | Fourteen rhythms and Strum give the recipes more to differ in | Spec accepted |
| 4 | Drums (issue 31) | Probably the strongest sign of a style | Needs a spec |
| 5 | Movement in time: chords that last other than a bar or arrive early, and fills | Large, since the stage and every part count one bar per chord; after the drums, so that fills include them | Needs a spec and an ADR |
| 6 | Harmonic colour and contour: sus, add9, ninths, a chosen bass note, secondary dominants; voicings that climb | Richer chords, which the melody then has to fit | Needs a spec |
| 7 | Melody | Comes last of the notes, as it follows chords, timing and register | Needs a spec |
| 8 | Sound: shape (R4, issue 24), then reverb, echo and more sounds | Stands alone, so it can move up at any time | Issue covers shape only |

Saved loops and export (R6, issue 22) also stand alone. Once the dice
make loops worth keeping, saving them is worth more, so that half could
follow 2.

## 11. Left to the builder

Names of types and modules; how the chord rules are met without
drawing over and over; how the last idea is remembered in a visit; where
the new hints sit.
