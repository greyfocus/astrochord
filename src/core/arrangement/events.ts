/** The note events every part is arranged into, and their order. */
import type { StrumPace } from '$core/rhythm';
import type { Articulation, SoundId, Velocity } from '$core/sound';
import type { Midi, PitchName } from '$core/theory';
import { comparePlaces } from '$core/time';
import type { Duration, Position, StepCount } from '$core/time';

import { PARTS } from './parts';
import type { Part } from './parts';

/** Where a swung note stood before it was swung (ADR 0039). */
export interface StraightPlace {
  readonly start: Position;
  readonly length: Duration;
  /** Where its strike began, for a strummed note. */
  readonly strumFrom?: Position;
}

/** One note to play and to show: the single record that screen and audio share. */
export interface NoteEvent {
  /** Where it begins in the loop, on a whole step or between two (ADR 0028). */
  readonly start: Position;
  readonly length: Duration;
  readonly pitch: Midi;
  /** The note as spelled, with its octave: E♯3, not F3, in F♯ major. */
  readonly name: PitchName;
  /** For a tied note, its name in each later bar it rings through, as that bar's chord spells it. */
  readonly ringsOn?: readonly PitchName[];
  /** The strike it was strummed in: where that begins, and the pace it took. */
  readonly strum?: { readonly from: Position; readonly pace: StrumPace };
  readonly velocity: Velocity;
  readonly articulation: Articulation;
  readonly sound: SoundId;
  readonly part: Part;
  /** On the events of a part that swings, and no others: swing alone does not say where it stood. */
  readonly straight?: StraightPlace;
}

/** Note events sorted by start, then part (chords first), then pitch, and the loop length in steps. */
export interface Sequence {
  readonly events: readonly NoteEvent[];
  readonly length: StepCount;
}

export const ARTICULATION: Articulation = 'sustain';

export function byStartPartPitch(a: NoteEvent, b: NoteEvent): number {
  return (
    comparePlaces(a.start, b.start) ||
    PARTS.indexOf(a.part) - PARTS.indexOf(b.part) ||
    a.pitch - b.pitch
  );
}
