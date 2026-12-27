import type { HitVoices } from './types';

/** The notes of a voicing, lowest first, that a hit plays. */
export function playedBy<T>(voicing: readonly T[], voices: HitVoices): readonly T[] {
  if (voices === 'all') return voicing;

  if (voices === 'bass') return voicing.slice(0, 1);

  if (voices === 'upper') return voicing.slice(1);

  if (voices === 'outer') return voicing.filter((_, i) => i === 0 || i === voicing.length - 1);

  if (voices === 'inner') return voicing.slice(1, -1);

  const note = 'nth' in voices ? voicing.at(voices.nth) : voicing[voices.index % voicing.length];

  return note === undefined ? [] : [note];
}
