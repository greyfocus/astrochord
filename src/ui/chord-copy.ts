/** What the chord part's sheet says. */
import type { PatternGroup, PatternId } from '$core/rhythm';

export const PATTERN_GROUP_LABELS: Readonly<Record<PatternGroup, string>> = {
  held: 'Held',
  stabs: 'Stabs and pulses',
  broken: 'Broken',
};

export const PATTERN_HINTS: Readonly<Record<PatternId, string>> = {
  block: 'The whole chord, held for the bar.',
  ballad: 'A low note held under soft repeated chords.',
  pulse: 'The chord on every eighth note, stronger on the beat.',
  stabs: 'Short chords between the beats.',
  charleston:
    'One chord on the first beat, then a short one just ahead of a beat. Common in jazz and lo-fi.',
  push: "Groups that lean across the beat, as in pop and house. Matches the bass's Push.",
  backbeat: 'Short chords where the snare usually goes, as in soul and reggae.',
  funk: 'Short, uneven hits, mostly between the beats.',
  'boom-chick': 'The low note on the beat, the rest of the chord after it.',
  broken: "The chord's notes one at a time, from the bottom.",
  rocking: 'The low note and the rest of the chord take turns.',
  'build-up': 'The notes enter one by one, from the bottom, and keep ringing.',
  'outside-in': 'The lowest and highest notes together, answered by the ones between.',
  dotted: 'Evenly spaced strikes that drift across the beat.',
  anchor: 'The low note holds while the others float above it.',
  cascade: 'The notes fall quickly from the top and keep ringing, twice a bar.',
  bounce: 'The low note and short chords trade places between the beats.',
  'run-and-land': 'A quick run up to the whole chord, which then holds.',
};

/** The button that draws a new voicing and pattern. */
export const ROLL_CHORD_PART_LABEL = 'Roll voicing and pattern';

export const ROLL_CHORD_PART_HINT = 'Picks a different voicing and rhythm pattern at random.';
