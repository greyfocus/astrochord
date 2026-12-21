# 0025. Sounds describe their character

- **Date:** 2026-12-21
- **Status:** Accepted
- **Amends:** ADR 0022 (adds a field to `SoundInfo`)

## Context

The UI redesign spec (`docs/specs/2026-12-21-ui-redesign.md`, section
7.2) turns the Sound control of each part into a list of the
catalogue's sounds. Each row shows the sound's name, "a few words on its
character (the catalogue's)" and, for a sound that has to be downloaded,
its size.

ADR 0022 fixes what a `SoundInfo` holds: id, display name, range,
articulations, pedal, download size and credit. None of these says what
a sound is like. A newcomer choosing between "Soft pad" and "Pluck"
learns little from the names alone, and the engine that makes a sound is
the one that knows what it sounds like.

## Decision

- `SoundInfo` gains `character: string`: a few plain words on how the
  sound feels and what it suits, as one sentence ending in a full stop,
  for example `Short and bright, for arpeggios.`
- Each engine's catalogue fills it in for every sound it publishes. The
  field is required, so a new sound cannot be added without it.
- `ui` shows it as published; it is copy that belongs to the sound, like
  its name, not to the page.

Everything else in ADR 0022 stands.

## Consequences

- The sound list can say what each sound is like without `ui` knowing
  any engine's sounds.
- A future sample engine writes one sentence per sound in its catalogue.
- Test doubles (`TEST_SOUND`, `TEST_SOUND_2`) carry a character too.

## Alternatives considered

- **Keep the words in `ui` copy, keyed by `SoundId`.** No ADR needed, but
  `ui` would have to know each engine's ids, and a sound added to an
  engine would show no description until someone noticed.
- **Show only the name.** Leaves out what the spec asks for.
- **An optional field.** Lets a sound ship without it; the list would
  need a fallback that says nothing useful.
