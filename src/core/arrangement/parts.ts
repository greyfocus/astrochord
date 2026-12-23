/** The parts of a sequence: the chords, the arpeggiator beside them and the bass under both. */
export type Part = 'chords' | 'arp' | 'bass';

/** The parts in sequence order, which is the lanes' order too. */
export const PARTS: readonly Part[] = ['chords', 'arp', 'bass'];
