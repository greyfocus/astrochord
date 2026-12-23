import { BASS_SEED } from '$core/bass';
import type { BassPattern, BassRhythm } from '$core/bass';

import { seedSummary, summaryOf } from './part-copy.js';

export const BASS_PATTERN_LABEL = 'Pattern';

export const BASS_PATTERN_LABELS: Readonly<Record<BassPattern, string>> = {
  root: 'Root',
  'root-fifth': 'Root-5th',
  octaves: 'Octaves',
  walking: 'Walking',
};

export const BASS_PATTERN_HINTS: Readonly<Record<BassPattern, string>> = {
  root: 'Root: the note the chord is named after. Simple and solid.',
  'root-fifth': 'Root-5th: the root, then the fifth, five notes up the scale. A steady sway.',
  octaves: 'Octaves: the root, jumping up to the same note higher and back.',
  walking: 'Walking: moves from note to note, leading into the next chord.',
};

export const BASS_RHYTHM_LABEL = 'Rhythm';

export const BASS_RHYTHM_LABELS: Readonly<Record<BassRhythm, string>> = {
  held: 'Held',
  beat: 'On the beat',
  eighths: 'Eighths',
  offbeat: 'Offbeat',
  push: 'Push',
};

export const BASS_RHYTHM_HINTS: Readonly<Record<BassRhythm, string>> = {
  held: 'Held: long notes that leave room.',
  beat: 'On the beat: a note on every beat.',
  eighths: 'Eighths: short even notes that drive the loop.',
  offbeat: 'Offbeat: between the beats, as in house and disco.',
  push: 'Push: groups that lean across the beat.',
};

export const OUTSIDE_NOTES_LABEL = 'Outside notes';

export const OUTSIDE_NOTES_HINT =
  'Outside notes: the last note before a chord may sit just outside the key, a half step from the next root.';

/** The button that draws a new rhythm, or for Walking a new line. */
export const ROLL_BASS_LABEL = 'Roll a new line';

const ROLL_RHYTHM_HINT = 'Picks a different rhythm at random.';

export const ROLL_BASS_HINTS: Readonly<Record<BassPattern, string>> = {
  root: ROLL_RHYTHM_HINT,
  'root-fifth': ROLL_RHYTHM_HINT,
  octaves: ROLL_RHYTHM_HINT,
  walking: 'Finds another way to walk through the chords.',
};

/** What the bass's More row says after its name. */
export function bassMoreSummary(seed: number): string {
  return summaryOf([seedSummary(seed, BASS_SEED)]);
}
