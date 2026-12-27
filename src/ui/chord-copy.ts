/** What the chord part's sheet says. */
import { CHORD_SEED } from '$core/rhythm';
import type { PatternGroup, PatternId, Strum } from '$core/rhythm';

import { seedSummary, summaryOf } from './part-copy.js';

export const PATTERN_GROUP_LABELS: Readonly<Record<PatternGroup, string>> = {
  held: 'Held',
  stabs: 'Stabs and pulses',
  broken: 'Broken',
};

export const PATTERN_HINTS: Readonly<Record<PatternId, string>> = {
  block: 'The whole chord, held for the bar.',
  tied: 'Notes that two chords share keep ringing; only the others change. Suits sounds that hold, such as Soft pad.',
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
  invent: "Makes up a broken pattern from the chord's notes that repeats every bar.",
};

export const STRUM_LABELS: Readonly<Record<Strum, string>> = {
  off: 'Off',
  fast: 'Fast',
  slow: 'Slow',
};

export const STRUM_HINTS: Readonly<Record<Strum, string>> = {
  off: 'Strum: off, so all the notes of a chord start together.',
  fast: 'Strum: the notes start one just after another, like a guitar.',
  slow: 'Strum: the notes roll upwards one by one, like a harp. Short chords use Fast.',
};

/** The button that draws a new pattern for the rhythm Invent. */
export const INVENT_CHORDS_LABEL = 'Invent another';

export const INVENT_CHORDS_HINT = 'Makes up a different pattern; it then repeats every bar.';

/** The button that draws a new voicing and pattern. */
export const ROLL_CHORD_PART_LABEL = 'Roll voicing and pattern';

export const ROLL_CHORD_PART_HINT = 'Picks a different voicing and rhythm pattern at random.';

/** What the chord part's More row says after its name. */
export function chordsMoreSummary(seed: number): string {
  return summaryOf([seedSummary(seed, CHORD_SEED)]);
}
