import { SEMITONES_PER_OCTAVE, midi, pitchClass } from '$core/theory';
import type { Midi, MidiRange, NoteName } from '$core/theory';
import { semitonesUp } from '$core/voicing';

/** E0 to D♯2: the roots take the lowest octave, the other notes may reach the next. */
export const BASS_REGISTER: MidiRange = { low: midi(28), high: midi(51) };

/** The one place of a chord's root: the lowest octave of the register. */
export function rootPitch(root: NoteName): Midi {
  return midi(BASS_REGISTER.low + semitonesUp(BASS_REGISTER.low, pitchClass(root)));
}

/** The semitones, in whole octaves, that move the register up into a sound's range. */
export function shiftIntoRange(range: MidiRange): number {
  const octaves = Math.max(0, Math.ceil((range.low - BASS_REGISTER.low) / SEMITONES_PER_OCTAVE));
  const shift = octaves * SEMITONES_PER_OCTAVE;

  if (BASS_REGISTER.high + shift > range.high) {
    throw new RangeError(
      `The bass register does not fit ${String(range.low)} to ${String(range.high)}`,
    );
  }

  return shift;
}
