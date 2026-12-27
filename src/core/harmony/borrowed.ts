import { hasMajorTonic, noteName, parallelScale, scaleChords } from '$core/theory';
import type { Degree, ScaleName } from '$core/theory';

import type { ChordRef } from './types';

const CANDIDATES_FROM_MINOR: Readonly<Record<Degree, boolean>> = {
  1: false,
  2: false,
  3: true,
  4: true,
  5: false,
  6: true,
  7: true,
};

const CANDIDATES_FROM_MAJOR: Readonly<Record<Degree, boolean>> = {
  1: true,
  2: true,
  3: false,
  4: true,
  5: true,
  6: false,
  7: false,
};

// A degree's chord, root and quality relative to the tonic, is the same in every key; C avoids double accidentals in the comparison.
const REFERENCE_TONIC = noteName('C');

function borrowedRow(scale: ScaleName): readonly Degree[] {
  const own = scaleChords(REFERENCE_TONIC, scale, 'triad');
  const parallel = scaleChords(REFERENCE_TONIC, parallelScale(scale), 'triad');
  const candidates = hasMajorTonic(scale) ? CANDIDATES_FROM_MINOR : CANDIDATES_FROM_MAJOR;

  return own
    .map(({ degree }) => degree)
    .filter((degree) => candidates[degree])
    .filter((degree) => own[degree - 1]?.symbol !== parallel[degree - 1]?.symbol);
}

/** Worked out once, since every borrowed chord asks for it and the scales' chords are slow to build. */
const BORROWED_DEGREES: Readonly<Record<ScaleName, readonly Degree[]>> = {
  major: borrowedRow('major'),
  minor: borrowedRow('minor'),
  dorian: borrowedRow('dorian'),
  mixolydian: borrowedRow('mixolydian'),
  lydian: borrowedRow('lydian'),
  phrygian: borrowedRow('phrygian'),
};

/** The degrees of the borrowed row: the same for triads and sevenths. */
export function borrowedDegrees(scale: ScaleName): readonly Degree[] {
  return BORROWED_DEGREES[scale];
}

/** A borrowed ref whose degree is not in the scale's borrowed row is the scale's own chord. */
export function normaliseRef(scale: ScaleName, ref: ChordRef): ChordRef {
  if (!ref.borrowed || borrowedDegrees(scale).includes(ref.degree)) return ref;

  return { ...ref, borrowed: false };
}
