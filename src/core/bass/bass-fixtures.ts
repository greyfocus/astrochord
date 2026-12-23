import { palette } from '$core/harmony';
import type { Chord, Key } from '$core/harmony';
import { CHORD_KINDS, PITCH_CLASSES, SCALE_NAMES, tonicOf } from '$core/theory';

/** Every scale on every tonic, for the bass tests. */
export const KEYS: readonly Key[] = SCALE_NAMES.flatMap((scale) =>
  PITCH_CLASSES.map((pc) => ({ tonic: tonicOf(pc, scale), scale })),
);

/** Names 4.3 never writes for a half step, and any double accidental. */
export const HARD_NAME = /^(E#|B#|Cb|Fb|.(##|bb))$/;

/** Every chord the app offers in a key: triads and sevenths, diatonic and borrowed. */
export function chordsOf(key: Key): readonly Chord[] {
  return CHORD_KINDS.flatMap((kind) => {
    const { diatonic, borrowed } = palette(key, kind);

    return [...diatonic, ...borrowed];
  });
}

export function chordNamed(key: Key, symbol: string): Chord {
  const chord = chordsOf(key).find((c) => c.symbol === symbol);

  if (chord === undefined) throw new Error(`No ${symbol} in this key`);

  return chord;
}
