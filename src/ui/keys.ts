import type { PitchedPart } from '$core/arrangement';
import { SEMITONES_PER_OCTAVE, displayName, midi, noteName, pitchName } from '$core/theory';
import type { Midi, MidiRange } from '$core/theory';
import type { VoicedNote } from '$core/voicing';

/** The twelve keys of an octave from C, `w` white and `b` black. */
const KEY_COLOURS = 'wbwbwwbwbwbw';

export interface KeyShape {
  readonly pitch: Midi;
  readonly black: boolean;
  /** The white keys before this key, counted from the first. */
  readonly whiteBefore: number;
  /** The octave label of a C key, else empty. */
  readonly label: string;
}

/** What a key does between two chords: stays, is left, or is arrived on. */
export type PairRole = 'stay' | 'leave' | 'arrive';

/** How one key is marked: the parts lighting it (space-separated), the part it is outlined for, and its role in a pair. */
export interface KeyMark {
  readonly lit?: string | undefined;
  readonly outline?: PitchedPart;
  readonly pair?: PairRole;
}

export function isBlackKey(pitch: Midi): boolean {
  return KEY_COLOURS.charAt(pitch % SEMITONES_PER_OCTAVE) === 'b';
}

/** The keys from the lowest to the highest pitch of the range, both included. */
export function keyShapes(range: MidiRange): readonly KeyShape[] {
  let whites = 0;

  return Array.from({ length: range.high - range.low + 1 }, (_, i) => {
    const pitch = midi(range.low + i);
    const black = isBlackKey(pitch);
    const whiteBefore = whites;

    if (!black) whites += 1;

    const label =
      pitch % SEMITONES_PER_OCTAVE === 0 ? displayName(pitchName(noteName('C'), pitch)) : '';

    return { pitch, black, whiteBefore, label };
  });
}

/** A note's name with its octave, as spoken and shown. */
export const pitchLabel = (note: VoicedNote): string =>
  displayName(pitchName(note.name, note.pitch));

/** The keys of a note list, as a range. */
export function spanOf(pitches: readonly Midi[]): MidiRange {
  return { low: midi(Math.min(...pitches)), high: midi(Math.max(...pitches)) };
}
