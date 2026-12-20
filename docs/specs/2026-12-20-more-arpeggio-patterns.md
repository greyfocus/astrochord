# More arpeggio patterns

- **Date:** 2026-12-20
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). Builds on
  section 5.5 of the [v1 design](2026-12-13-astrochord-v1-design.md).

## 1. Intent

The arpeggiator has seven modes (up, down, up and down, random, Alberti,
pedal, skip). A hobby producer runs through them quickly and the part
starts to sound the same. This work adds eight named note orders borrowed
from common synth arpeggiators and classic accompaniment figures, and one
generated mode, Invent, that builds a short repeating riff from a seed.

**Goals**

- Sixteen modes in all, each with a plain label and a one-line hint
  (ADR 0012).
- Invent gives endless new riffs that still repeat like a riff, and the
  existing Roll again button rolls a new one.
- The Mode menu stays easy to scan, through groups.
- Saved sequences from before this work load unchanged.

**Non-goals**

- Rhythm: every step at the chosen rate still plays a note. Euclidean
  rhythms (Toussaint, 2005), a separate Rhythm setting that leaves steps
  silent, are the planned next step. This work only has to leave room for
  them (section 5).
- New rates, gates, octave ranges, velocities or accents.
- Editing or saving a riff note by note.

**Anti-goals**

- A mode that leaves the chord's notes or the sound's range: every mode
  picks from the same tones as today (`arpTones`), so what is shown is
  what plays (ADR 0006, 0022).
- An Invent riff that changes from bar to bar, or between reloads of the
  same seed.

## 2. Approaches

Three ways were considered, and the owner picked the second.

1. **More named orders only.** Smallest change, but it answers only half
   of the ask, which was also about algorithms that generate patterns.
2. **Named orders plus a generator (chosen).** The orders people expect
   from other arpeggiators, plus a seeded generator, which gives endless
   variety while each result still repeats.
3. **Named orders plus rhythm patterns.** Euclidean gaps change the feel
   most, but they are a new control on a different axis (which steps
   play, not which note). Kept for the next piece of work.

## 3. The new named orders

Tones are counted from the lowest, 0 to n - 1, over all the octaves the
part spans. Each order repeats its cycle through the bar. Examples are
for four tones. With one tone, every order plays it.

| Mode id | Label | Cycle (n = 4) | Rule | Source |
|---|---|---|---|---|
| `down-up` | Down and up | 3 2 1 0 1 2 | Down then up, the ends played once | Synth arpeggiators (DownUp) |
| `up-down-ends` | Up and down, ends twice | 0 1 2 3 3 2 1 0 | Up then down, the top and bottom played twice | Synth arpeggiators (Up & Down) |
| `converge` | Converge | 0 3 1 2 | Lowest, highest, next lowest, next highest, meeting in the middle | Synth arpeggiators |
| `diverge` | Diverge | 2 1 3 0 | Converge backwards: from the middle outwards | Synth arpeggiators |
| `pinky` | Pinky | 0 3 1 3 2 3 | The top note between each of the others, rising | Synth arpeggiators (Pinky Up); the counterpart of pedal |
| `pairs` | Pairs | 0 1 1 2 2 3 3 0 | Up in overlapping pairs, wrapping at the top | Piano exercises |
| `stairs` | Stairs | 0 1 2 1 2 3 2 3 0 3 0 1 | Up in overlapping threes, wrapping at the top | Piano exercises |
| `threes` | Threes | 0 1 2 0 1 2 0 1 | The lowest three tones in groups of 3 + 3 + 2, so the pattern pushes across the beat | The 3-3-2 (tresillo) feel of banjo and guitar rolls |

Converge for five tones is 0 4 1 3 2; diverge for five is 2 3 1 4 0.
Threes uses tone 1 in place of tone 2 when there are only two tones.
The hints say each rule in one plain line; their wording is the
builder's.

## 4. Invent

- **What it plays:** a riff of a few notes, built from the part's seed,
  that repeats through the bar. Its shape is fixed by the seed alone: it
  is the same in every bar and for every chord, laid onto each chord's
  tones, so a progression sounds like one riff following the chords.
- **How the riff is built:** it starts on the lowest tone. Each following
  note moves up or down by at most two tones, mostly by one, and may stay
  put. A move that would leave the tones turns back (it reflects off the
  lowest or highest tone), so the shape keeps its contour on chords with
  fewer tones. The riff is 4, 6 or 8 notes long, chosen by the seed, and
  a length that divides the bar's notes is preferred so the riff restarts
  on the bar. The weights and the exact choice of length are the
  builder's call within these rules.
- **The seed:** Invent uses the arpeggiator's existing seed, the one
  random mode uses and saves. Random still combines the seed with the
  bar's index; Invent uses the seed on its own. Roll again shows for
  Invent as it does for random, and rolls a new seed (so it also changes
  the random mode's notes, which is fine: they share the one control).
  The roll hint says what rolling does in the mode shown.
- **Pure and deterministic:** the riff comes from the injected seeded
  generator (ADR 0006); the same seed and chord give the same notes.

## 5. Room for rhythm

Each mode picks a tone from the note's place among the bar's notes, not
from its step. Today they are the same, since every step plays. Once a
Rhythm setting leaves steps silent, the modes and Invent keep their shape
across the gaps with no change to them. The core API for picking a tone
is named and documented in those terms.

## 6. The Mode menu

The menu groups the modes, in this order:

- **Basic:** Up, Down, Up and down, Down and up, Up and down, ends twice.
- **Shapes:** Converge, Diverge, Skip, Pairs, Stairs, Threes.
- **Classic figures:** Alberti, Pedal, Pinky.
- **Generated:** Random, Invent.

The groups are shown as option groups of the native select, so phones
keep their own picker. Up stays the default mode.

## 7. Saving

New mode ids are added to the existing list, so saved state with an old
mode loads unchanged and an unknown mode falls back to the default, as
today. No new saved fields.

## 8. Tests

- Core: each new order's cycle for one, two, three, four and five tones
  where the rule differs; Invent's rules (starts on the lowest tone,
  moves of at most two, stays within the tones, same seed gives the same
  riff, same riff in every bar, a different seed gives a different riff
  for some seed) and its length within 4 to 8.
- UI: the grouped menu, a hint for every mode, Roll again for Invent.
- Browser: choosing Invent and rolling it changes the arpeggio notes and
  the change survives a reload, in all six Playwright projects.

## 9. Left to the builder

The hint wording, Invent's weights and length choice within section 4,
and how the menu component takes its groups.
