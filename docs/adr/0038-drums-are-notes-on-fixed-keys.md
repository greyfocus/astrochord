# 0038. Drums are notes on fixed keys

- **Date:** 2026-12-30
- **Status:** Proposed
- **Amends:** ADR 0022 (what a kit is, how its notes end, and what
  replaces a sound), ADR 0024 and ADR 0028 (drum hits are neither
  released nor joined again by an edit), ADR 0027 (the damper rule does
  not hold for kits), ADR 0030 (families for kits, which not every part
  can play), ADR 0032 (a kit's notes have no shape) and ADR 0036 (the
  drums' sound panel has no Shape, and what their sound button shows)

## Context

The [drum part](../specs/2026-12-30-drum-part.md) is the first part
without pitches. Everything so far is built around them: a `NoteEvent`
has a pitch and a name, a `SoundInfo` a range and one envelope, and the
views have a row per semitone. Four facts shape the decision:

- What is shown must equal what plays (ADR 0006, rule 7), so the drums
  belong in the same sequence as the other parts.
- Drum machines, pads and MIDI files already address drums by key. The
  General MIDI drum map gives each one a number, and Ableton's standard
  kits follow it. A MIDI export is planned.
- A drum rings out by itself. Lifting a finger from a kick's pad changes
  nothing, while an open hat is ended by the next hat.
- The recipes of the dice name a family of sounds, never a sound.

## Decision

- **`'drums'` is a fourth `Part`,** last in order, with a channel and a
  level like the others.
- **A hit is a `NoteEvent`** whose pitch is the drum's General MIDI key:
  kick 36, rim 37, snare 38, clap 39, closed hat 42, open hat 46, ride
  51. `core` holds the one table of drums, with their names, order and
  keys. The event's name is the key's, spelled with sharps, so the kick
  is C1 (ADR 0011). Views of the drums show the drum's name with it.
- **A kit is a sound in the catalogue** that has every drum of the
  table. Three families are added, `acoustic-kit`, `electronic-kit` and
  `lofi-kit`, and a sound of one of them is a kit. **Kits are for the
  drum part only, and it plays nothing else.** A saved sound of the
  wrong kind is treated like one that no longer exists. For the drums
  the part's default kit replaces it, for the others the catalogue's
  fallback, as today.
- **A drum's note ends as the drum does.** ADR 0022 has each note end
  the way its instrument ends. For a kit this means that the end of a
  note, or another hit on its key, silences nothing, but for the open
  hat, which fades quickly at its note's end. `core` works out that end
  from the next hat, so no engine needs a rule for hats.
- **A hit counts as sounding until it has died away,** not until its
  note ends. So `releaseAll` silences, quickly, every drum that still
  rings. `cancelFrom` drops hits that have not begun, as for any note.
- **Only Stop, switching the part off and a new loop silence the drums.**
  After an edit or a change of tempo the player releases the other
  parts' notes where it must, and strikes again those that are still
  due to sound. It does neither to a drum hit that has begun: cutting a
  kick can be heard, and striking it again would be a second hit. Nor
  does a change of tempo cut short a hit still to come before the
  change takes hold, since nothing would go on from the cut.
- **Drums have no Shape.** What holds a shape for each part leaves the
  drums out, and none is saved. `SoundInfo` still requires an envelope;
  every kit gives one fixed fall, for the page to draw. The player hands
  it on unchanged and the engine does not apply it.

Everything else in these ADRs stands. The sound engine's interface keeps
its methods. What changes is what `releaseAll` and the end of a note
mean for a kit, and the fake engine follows it too.

## Consequences

- The player, levels, saved loops, the rolls' sense of time and a later
  MIDI export take the drums as they take any part.
- Much code has to be told of the fourth part, and the type checker
  finds only some of it. What it does not find: code that means "every
  part with pitches" (the keyboard, Notes to copy, the rolls' rows, the
  sound lists), and code that copies or compares the parts one by one
  (a saved loop's sounds, an idea and its Undo, Start again). Tests must.
- An open hat that rings through a change of tempo ends when the old
  tempo had it end.
- A kit of recorded samples fits the same interface.
- Adding a drum later, such as a tom, needs a row in the table and a
  sound in every kit. Old loops are not affected.
- `AGENTS.md` names the drums' table and the kits' families in the
  commits that add them.

## Alternatives considered

- **A second kind of event, without a pitch.** Honest about what a drum
  is, but the player, the damper, the rolls, the print page and any
  export would each need a second path for the same idea.
- **One part per drum.** A level and a switch for each, but seven more
  lanes, and a kit is chosen as a whole.
- **A sound per drum in the catalogue.** Lets drums be mixed between
  kits, which is a drum machine's job, not a toy's.
- **One family `kit`,** with the recipe naming the kit. A recipe would
  then hold one engine's ids, which ADR 0030 avoids.
- **Shapes for drums.** A shorter or longer kit is useful, but the five
  shapes were made for held notes: Soft would take the hit off a kick.
  A setting made for drums can follow.
