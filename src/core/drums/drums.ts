/** The drums, each on its General MIDI key (ADR 0038). */
import { midi, noteName, pitchName } from '$core/theory';
import type { Midi, NoteName, PitchName } from '$core/theory';

export type Drum = 'kick' | 'rim' | 'snare' | 'clap' | 'closed' | 'open' | 'ride';

/** From the top of every view: ride, open, closed, clap, rim, snare, kick. */
export const DRUMS: readonly Drum[] = ['ride', 'open', 'closed', 'clap', 'rim', 'snare', 'kick'];

/** How hard a drum is hit. */
export type Strength = 'loud' | 'normal' | 'soft';

export const DRUM_KEYS: Readonly<Record<Drum, Midi>> = {
  kick: midi(36),
  rim: midi(37),
  snare: midi(38),
  clap: midi(39),
  closed: midi(42),
  open: midi(46),
  ride: midi(51),
};

/** What each drum's key is called, spelled with sharps. */
const KEY_NOTES: Readonly<Record<Drum, NoteName>> = {
  kick: noteName('C'),
  rim: noteName('C#'),
  snare: noteName('D'),
  clap: noteName('D#'),
  closed: noteName('F#'),
  open: noteName('A#'),
  ride: noteName('D#'),
};

export function drumOf(pitch: Midi): Drum | null {
  return DRUMS.find((drum) => DRUM_KEYS[drum] === pitch) ?? null;
}

export function drumKeyName(drum: Drum): PitchName {
  return pitchName(KEY_NOTES[drum], DRUM_KEYS[drum]);
}
