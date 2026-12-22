/**
 * What happened to the row of chords: one appended at the end, or the progression replaced
 * (chords lost and others gained); null for anything else, such as a move or a removal.
 */
export function rowChange<T>(
  before: readonly T[],
  now: readonly T[],
): 'appended' | 'replaced' | null {
  if (now.length === before.length + 1 && before.every((chord, i) => now[i] === chord)) {
    return 'appended';
  }

  const lost = before.some((chord) => !now.includes(chord));

  return lost && now.some((chord) => !before.includes(chord)) ? 'replaced' : null;
}
