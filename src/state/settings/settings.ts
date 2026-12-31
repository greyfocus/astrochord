import type { Key } from '$core/harmony';
import { NO_SWING } from '$core/swing';
import type { Swing } from '$core/swing';
import { noteName, pitchClass, tonicOf } from '$core/theory';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import { DEFAULT_METER, DEFAULT_TEMPO } from '$core/time';
import type { Bpm, Meter } from '$core/time';

/** What the user chooses about the music, apart from the chords. */
export interface Settings {
  readonly tonic: PitchClass;
  readonly scale: ScaleName;
  readonly meter: Meter;
  readonly tempo: Bpm;
  readonly chordKind: ChordKind;
  /** One for the whole loop, beside its tempo (ADR 0039). */
  readonly swing: Swing;
}

const C: PitchClass = pitchClass(noteName('C'));

export const DEFAULT_SETTINGS: Settings = {
  tonic: C,
  scale: 'major',
  meter: DEFAULT_METER,
  tempo: DEFAULT_TEMPO,
  chordKind: 'triad',
  swing: NO_SWING,
};

export function keyOf(settings: Pick<Settings, 'tonic' | 'scale'>): Key {
  return { tonic: tonicOf(settings.tonic, settings.scale), scale: settings.scale };
}
