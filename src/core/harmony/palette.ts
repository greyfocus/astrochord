import { parallelScale, scaleChords } from '$core/theory';
import type { ChordKind, ScaleChord } from '$core/theory';

import { borrowedDegrees, normaliseRef } from './borrowed';
import { functionOf } from './function';
import type { Chord, ChordRef, Key } from './types';

/** The seven chords that a normalised ref counts its degree in. */
function rowOf(key: Key, { borrowed, seventh }: Omit<ChordRef, 'degree'>): readonly ScaleChord[] {
  const scale = borrowed ? parallelScale(key.scale) : key.scale;

  return scaleChords(key.tonic, scale, seventh ? 'seventh' : 'triad');
}

/** The chord of a normalised ref, from the row it counts its degree in. */
function chordOf(key: Key, row: readonly ScaleChord[], ref: ChordRef): Chord {
  const chord = row[ref.degree - 1];

  if (chord === undefined) throw new Error(`No chord at degree ${String(ref.degree)}`);

  return { ...chord, ref, harmonicFunction: functionOf(ref, key.scale) };
}

/** Each ref's chord. The rows they come from are slow to build, so each is built once. */
export function resolveChords(key: Key, refs: readonly ChordRef[]): readonly Chord[] {
  const rows = new Map<string, readonly ScaleChord[]>();

  return refs.map((given) => {
    const ref = normaliseRef(key.scale, given);
    const id = `${String(ref.borrowed)} ${String(ref.seventh)}`;
    const row = rows.get(id) ?? rowOf(key, ref);

    rows.set(id, row);

    return chordOf(key, row, ref);
  });
}

export function resolveChord(key: Key, ref: ChordRef): Chord {
  const normal = normaliseRef(key.scale, ref);

  return chordOf(key, rowOf(key, normal), normal);
}

export function palette(
  key: Key,
  kind: ChordKind,
): { readonly diatonic: readonly Chord[]; readonly borrowed: readonly Chord[] } {
  const seventh = kind === 'seventh';
  const own = rowOf(key, { borrowed: false, seventh });
  const parallel = rowOf(key, { borrowed: true, seventh });

  return {
    diatonic: own.map(({ degree }) => chordOf(key, own, { degree, borrowed: false, seventh })),
    borrowed: borrowedDegrees(key.scale).map((degree) =>
      chordOf(key, parallel, { degree, borrowed: true, seventh }),
    ),
  };
}
