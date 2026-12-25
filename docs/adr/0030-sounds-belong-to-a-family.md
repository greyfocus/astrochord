# 0030. Sounds belong to a family

- **Date:** 2026-12-25
- **Status:** Proposed
- **Amends:** ADR 0022 (adds a field to `SoundInfo`)

## Context

The New idea dice (`docs/specs/2026-12-25-new-idea-dice.md`) choose a
sound for each part to suit the style: a pad under a dance arpeggio,
keys for a ballad. The recipes they follow are plain data in `core`,
which may not import an engine's catalogue (ADR 0006), and the engine
and its sounds can be replaced (ADR 0021).

`SoundInfo` has a name and a sentence on the sound's character (ADR
0025). Both are written for people, so a recipe cannot choose by them.

## Decision

- `SoundInfo` gains `family`, one of a closed union:
  - `keys`: struck, and rings on while held, such as Electric piano;
  - `pad`: fades in slowly and holds, such as Soft pad;
  - `pluck`: starts at once and dies away, such as Pluck;
  - `bass`: made for low notes, such as Round bass.
- The field is required, and each engine's catalogue fills it in.
- A recipe names a family, never a sound. The choice among a family's
  sounds is made against the catalogue in use, among those that need no
  download or are already downloaded. Where one is needed without a
  draw, it is the first of them in the catalogue's order. When there is
  none, the part's default sound is used, and loads as it does today.
- A family says what a sound is good at and restricts nothing: any part
  can still play any sound.

Everything else in ADR 0022 and ADR 0025 stands.

## Consequences

- A sound added to a catalogue reaches the dice without a change to any
  recipe.
- `AGENTS.md` lists what a `SoundInfo` holds, so it changes in the same
  commit as the code.
- A new kind of sound that fits no family, such as strings that are
  neither pad nor keys, needs the union extended, and a recipe that asks
  for it.
- The test doubles' sounds get a family too.

## Alternatives considered

- **Recipes name sound ids.** No new field, but `core` would hold one
  engine's ids, and a catalogue without them would play the fallback
  sound in every idea.
- **Free-text tags.** More flexible, but nothing would catch a
  misspelled tag, and the dice need only four kinds.
- **Recipes beside the engine's catalogue.** They would then know its
  sounds, but they are mostly chords and rhythms, which belong in
  `core`.
