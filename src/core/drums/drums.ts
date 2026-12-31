/** The drums, each on its General MIDI key (ADR 0038). */
import { velocity } from '$core/sound';
import type { Velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import type { Midi, NoteName, PitchName } from '$core/theory';

export type Drum = 'kick' | 'rim' | 'snare' | 'clap' | 'closed' | 'open' | 'ride';

/** From the top of every view: ride, open, closed, clap, rim, snare, kick. */
export const DRUMS: readonly Drum[] = ['ride', 'open', 'closed', 'clap', 'rim', 'snare', 'kick'];

/** How hard a drum is hit. */
export type Strength = 'loud' | 'normal' | 'soft';

/** Every strength, the loudest first. */
export const STRENGTHS: readonly Strength[] = ['loud', 'normal', 'soft'];

export const STRENGTH_VELOCITIES: Readonly<Record<Strength, Velocity>> = {
  loud: velocity(1),
  normal: velocity(0.78),
  soft: velocity(0.42),
};

/** The strength a hit of this velocity was given, so that no view compares velocities. */
export function strengthOf(played: Velocity): Strength {
  if (played >= STRENGTH_VELOCITIES.loud) return 'loud';

  return played >= STRENGTH_VELOCITIES.normal ? 'normal' : 'soft';
}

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
