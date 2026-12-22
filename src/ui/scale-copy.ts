import type { Key } from '$core/harmony';
import { displayName } from '$core/theory';
import type { ScaleName } from '$core/theory';

export const SCALE_LABELS: Readonly<Record<ScaleName, string>> = {
  major: 'Major',
  minor: 'Natural minor',
  dorian: 'Dorian',
  mixolydian: 'Mixolydian',
  lydian: 'Lydian',
  phrygian: 'Phrygian',
};

export const SCALE_HINTS: Readonly<Record<ScaleName, string>> = {
  major: 'Major: bright and settled.',
  minor: 'Natural minor: darker and more serious.',
  dorian: 'Dorian: minor, with a brighter sixth note.',
  mixolydian: 'Mixolydian: major, with a relaxed, bluesy seventh.',
  lydian: 'Lydian: major, with a dreamy raised fourth.',
  phrygian: 'Phrygian: minor, with a dark, tense second.',
};

export const KEY_HINT = 'Key: the home note the chords are built on.';

/** A key as it is spoken of: `C major`, `A natural minor`. */
export const keyName = (key: Key): string =>
  `${displayName(key.tonic)} ${SCALE_LABELS[key.scale].toLowerCase()}`;
