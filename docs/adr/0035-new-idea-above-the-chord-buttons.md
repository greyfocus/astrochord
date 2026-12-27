# 0035. Keep New idea above the chord buttons

- **Date:** 2026-12-27
- **Status:** Accepted
- **Amends:** docs/specs/2026-12-21-ui-redesign.md sections 3.1, 3.2
  and 9 (order of the buttons). Adds to
  docs/specs/2026-12-25-new-idea-dice.md section 6 where the line with
  New idea stands, which it leaves open

## Context

New idea is made to be tapped again and again until a loop catches the
ear. It stood under the chord buttons, and every idea changes the key,
the scale and the choice of triads or sevenths, so the chord buttons
take another number of rows and the button moves away from the finger.
Ten taps on one spot hit New idea 2 to 4 times on phones.

## Decision

The line of New idea, Presets, Roll chords and, on compact screens, Undo
comes before the chord buttons: between the stage and the chord buttons
on compact screens, at the top of the left pane on wide ones, where its
rule and padding are below it. Within the line nothing changes.

## Consequences

- New idea stays where it is from one idea to the next, since nothing
  above it takes another height.
- One case is left: on a page scrolled to its very end, an idea with
  fewer rows of chord buttons shortens the page, and the browser then
  scrolls back, which moves New idea down.
- The chord buttons start lower: on compact screens more of them lie
  below the fold.
- On wide screens the line stands level with the other panes' headings,
  and the chord buttons' heading comes under it.
- The keyboard and screen readers reach New idea, Presets and Roll chords
  before the chords.

## Alternatives considered

- **Give the chord buttons a constant height.** Keeps the old order, but
  leaves blank rows in most keys.
- **Correct the scroll after each idea.** Clamped at the page's end on
  phones, where the line is near it.
- **Leave it.** The button then has to be found again after most taps.
