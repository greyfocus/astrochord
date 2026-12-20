# Explain the Euclidean rhythm

- **Date:** 2026-12-20
- **Status:** Accepted
- **Amends:** [Euclidean arpeggio rhythms](2026-12-20-euclidean-arpeggio-rhythms.md), section 5
- **Note:** Frozen once approved, like every spec (ADR 0001).

## 1. Intent

The owner found that Hits and Rotate do not say what they do or that
they make a Euclidean rhythm. They get a heading, a plain explanation and
a picture of the steps that play, as the owner approved in the thread.

**Non-goals:** changing what plays; a tutorial; more named rhythms.

## 2. Approaches

1. **Heading, explanation and a dot pattern (chosen).** Says what it is,
   names the technique, and shows the result next to the controls.
2. A longer help text only: explains but does not show.
3. A link to an outside article: leaves the app, and the app links
   nowhere else.

## 3. Behaviour

- Before the Hits menu, a small heading `Rhythm (Euclidean)` and the
  hint `Plays only some of the bar's steps, spread as evenly as possible.
  This is called a Euclidean rhythm, and it finds many traditional
  rhythms from Cuba, Brazil and West Africa.` The Hits hint is replaced by
  this text.
- When fewer than all steps play, under the Hits menu: one row of `●`
  (plays) and `·` (silent), one per step, built from the same Euclidean
  rule that makes the notes, including Rotate. Its accessible name lists
  the steps that play, counted from 1: `Plays steps 1, 4 and 7 of 8`
  (`Plays step 1 of 8` for one hit).
- Then the named-rhythm hint, when there is one, then Rotate with the
  hint `Starts the pattern this many steps later.`
- With Hits on `All`, only the heading, the explanation and the Hits menu
  show.
- The summary's hits part reads `· 3 of 8 rhythm ·` instead of
  `· 3 of 8 ·`.
