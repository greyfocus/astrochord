import type { NoteEvent, Sequence } from '$core/arrangement';
import { MIDDLE_C, SEMITONES_PER_OCTAVE, midi } from '$core/theory';
import type { MidiRange } from '$core/theory';
import { covers } from '$core/time';
import type { Position } from '$core/time';

/** The keyboard shows at least this many octaves. */
const MIN_KEYBOARD_OCTAVES = 2;

/** From a C to the B above it: the last key of an octave, counted from its C. */
const TOP_KEY = SEMITONES_PER_OCTAVE - 1;

/** What the keyboard shows when nothing plays: C3 to B4. */
const EMPTY_KEYBOARD: MidiRange = {
  low: MIDDLE_C,
  high: midi(MIDDLE_C + MIN_KEYBOARD_OCTAVES * SEMITONES_PER_OCTAVE - 1),
};

/** The events sounding at a place in the loop: started at or before it, not yet ended. */
export function soundingAt(sequence: Sequence, at: Position): readonly NoteEvent[] {
  return sequence.events.filter((e) => covers(e, at));
}

/** The lowest and highest pitch of the loop; null when nothing plays. */
export function pitchSpan(sequence: Sequence): MidiRange | null {
  if (sequence.events.length === 0) return null;

  const pitches = sequence.events.map((e) => e.pitch);

  return { low: midi(Math.min(...pitches)), high: midi(Math.max(...pitches)) };
}

/** Whole octaves, from the C at or below `low` to the B at or above `high`, two at least. */
export function keyboardSpan(span: MidiRange | null): MidiRange {
  if (span === null) return EMPTY_KEYBOARD;

  const low = span.low - (span.low % SEMITONES_PER_OCTAVE);
  const top = span.high - (span.high % SEMITONES_PER_OCTAVE) + TOP_KEY;
  const needed = low + MIN_KEYBOARD_OCTAVES * SEMITONES_PER_OCTAVE - 1;

  return { low: midi(low), high: midi(Math.max(top, needed)) };
}
