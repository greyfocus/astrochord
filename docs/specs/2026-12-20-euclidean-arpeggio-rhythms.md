# Euclidean arpeggio rhythms

- **Date:** 2026-12-20
- **Status:** Accepted
- **Note:** Frozen once approved, like every spec (ADR 0001). The planned
  next step of [More arpeggio patterns](2026-12-20-more-arpeggio-patterns.md),
  section 5.

## 1. Intent

The arpeggiator plays a note on every step at its rate, so every pattern
has the same steady feel. Euclidean rhythms (Toussaint, 2005) spread a
chosen number of notes as evenly as possible over the bar's steps, and
many traditional rhythms are among them. Letting the arpeggiator leave
steps silent this way gives a producer grooves with one or two choices.

**Goals**

- Choose how many of the bar's steps play (Hits) and where the pattern
  starts (Rotate).
- Learn a few famous rhythms by name when the choice matches one.
- Nothing changes until Hits is changed: the default plays every step.

**Non-goals:** rhythms for the chord part; accents or velocities per hit;
ties or longer notes over the gaps; named-rhythm presets as a separate
menu; steps that do not follow the rate.

**Anti-goals:** a note order that restarts or skips tones because of the
gaps; a saved setting that no longer fits after the rate or meter changes
and breaks playback.

## 2. Approaches

The owner chose the first.

1. **Hits and Rotate, with names (chosen).** The two controls of a
   Euclidean sequencer, plus a hint naming well-known rhythms. Every
   pattern is reachable and the famous ones are taught.
2. **Hits and Rotate only.** The same, without names.
3. **A list of named rhythms.** Simplest to use, but few patterns, and
   most named rhythms fit 8 or 16 steps only, not the 6 or 12 of 3/4 and
   6/8.

## 3. Steps and hits

- The **steps** of a bar are the arpeggiator's slots at its rate, as
  today: 4, 8 or 16 in 4/4 at 1/4, 1/8 or 1/16; 3, 6 or 12 in 3/4 and
  6/8.
- **Hits** is `All` (the default) or a whole number from 1 to 15. With
  `n` steps, `k = min(hits, n)` steps play; `All` or `k = n` plays every
  step.
- The playing steps are the Euclidean rhythm E(k, n), starting on step 0:
  step `i` plays when `(i × k) mod n < k`. E(3, 8) is `x..x..x.`,
  E(5, 8) is `x.x.xx.x`.
- **Rotate** is a whole number from 0 to 15. The pattern moves later by
  `rotate mod n` steps: step `i` plays when step `(i − r) mod n` of the
  unrotated pattern does. With `All` hits, Rotate changes nothing.
- When the rate or meter changes, Hits and Rotate keep their saved values
  and the rules above fit them to the new step count. The controls show
  the values in effect.

## 4. Notes on the hits

- Each mode picks its tone from the note's place among the bar's played
  notes (0, 1, 2, ...), not from its step, so an order keeps its shape
  across the gaps.
- Invent prefers a riff length that divides the bar's played notes,
  instead of its steps.
- Each note keeps its length (rate and gate) and its accent rule (louder
  on the beat), whatever the gaps.
- The step grid, piano roll and keyboard show only the played notes, as
  they show what plays today (ADR 0006).

## 5. The controls

- In the Arpeggiator section, after Gate: **Hits**, a menu listing
  `All` then `1 of n` up to `n − 1 of n` for the current step count, and
  **Rotate**, a menu listing `0` up to `n − 1`, shown only when fewer
  than all steps play.
- Hints: `Hits: how many of the bar's steps play, spread as evenly as
  possible.` and `Rotate: moves the pattern later by this many steps.`
- When `k` of `n` matches a named rhythm, a further hint names it:
  - 3 of 8: `The tresillo, a Cuban rhythm heard in pop, reggaeton and
    much more.`
  - 5 of 8: `The cinquillo, a Cuban rhythm.`
  - 7 of 12: `The West African bell pattern.`
- The summary line adds `k of n` after the rate when fewer than all steps
  play.

## 6. Saving

Hits and Rotate are saved with the other arpeggiator settings. A saved
state without them, or with an invalid value, loads with `All` and `0`.

## 7. Tests

- Core: E(k, n) for the examples above, for k = 1 and k = n − 1, and
  rotation; the arpeggio plays only the hit steps, picks tones by note
  place (Up over 3 of 8 plays tones 0, 1, 2), and fits Hits and Rotate to
  a new step count.
- UI: the two menus, their hints, the named rhythms, the summary.
- State: saving and loading Hits and Rotate, and the defaults.
- Browser: choosing 3 of 8 leaves the arpeggio grid with three notes a
  bar, kept across a reload, in all six Playwright projects.

## 8. Left to the builder

Where the Euclidean function lives, the types for Hits and Rotate, and
the component shape.
