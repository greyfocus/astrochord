import type { Key } from '$core/harmony';
import { SEMITONES_PER_OCTAVE, noteName, pitchClass, scaleChords } from '$core/theory';
import type { Midi, NoteName } from '$core/theory';
import { semitonesUp } from '$core/voicing';
import type { VoicedChord } from '$core/voicing';

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const ACCIDENTALS = ['', '#', 'b'];
/** Accidentals that name a natural's pitch, which the natural names better. */
const NEVER_WRITTEN: readonly string[] = ['E#', 'B#', 'Cb', 'Fb'];
const HALF_AN_OCTAVE = SEMITONES_PER_OCTAVE / 2;

/** The names of the key's scale. */
export function keyScale(key: Key): readonly NoteName[] {
  return scaleChords(key.tonic, key.scale, 'triad').map((chord) => chord.notes[0]);
}

/**
 * The scale of a bar: the chord's notes first, then the key's scale notes of the letters the chord
 * does not use. A caller that already has the key's scale passes it.
 */
export function barScale(
  key: Key,
  chord: VoicedChord,
  ofKey: readonly NoteName[] = keyScale(key),
): readonly NoteName[] {
  const taken = new Set(chord.notes.map((name) => name.charAt(0)));

  return [...chord.notes, ...ofKey.filter((name) => !taken.has(name.charAt(0)))];
}

/** The pitch written with the letter beside the next root's, on the side the pitch lies. */
function besideNext(isAt: (name: NoteName) => boolean, pc: number, next: NoteName) {
  const below = semitonesUp(pc, pitchClass(next)) < HALF_AN_OCTAVE;
  const at = LETTERS.indexOf(next.charAt(0)) + (below ? -1 : 1);
  const letter = LETTERS[(at + LETTERS.length) % LETTERS.length] as string;

  return ACCIDENTALS.map((accidental) => `${letter}${accidental}`)
    .filter((name) => !NEVER_WRITTEN.includes(name))
    .map(noteName)
    .find(isAt);
}

export interface SpellingContext {
  readonly scale: readonly NoteName[];
  readonly keyScale: readonly NoteName[];
  readonly next: NoteName;
}

/** How a note that leads to the next root is written (spec 4.3). */
export function spelled(pitch: Midi, context: SpellingContext): NoteName {
  const pc = pitch % SEMITONES_PER_OCTAVE;
  const isAt = (name: NoteName): boolean => pitchClass(name) === pc;
  const name =
    context.scale.find(isAt) ??
    besideNext(isAt, pc, context.next) ??
    LETTERS.map(noteName).find(isAt) ??
    context.keyScale.find(isAt);

  if (name === undefined) throw new Error(`No name for MIDI ${String(pitch)}`);

  return name;
}
