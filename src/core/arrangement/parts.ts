/**
 * The parts of a sequence: the chords, the arpeggiator beside them, the bass under both and the
 * drums.
 */
export type Part = 'chords' | 'arp' | 'bass' | 'drums';

/** The parts whose notes have pitches: those with a shape, a key on the keyboard and notes to copy. */
export type PitchedPart = Exclude<Part, 'drums'>;

/** The parts in sequence order, which is the lanes' order too. */
export const PARTS: readonly Part[] = ['chords', 'arp', 'bass', 'drums'];

export function isPitched(part: Part): part is PitchedPart {
  return part !== 'drums';
}

export const PITCHED_PARTS: readonly PitchedPart[] = PARTS.filter(isPitched);
