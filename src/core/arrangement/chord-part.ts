/** The chord part of the whole loop: its bars' notes, damped, then tied, then strummed. */
import { DEFAULT_STRUM, pattern, playedBy } from '$core/rhythm';
import type { Pattern, PatternId, Strum } from '$core/rhythm';
import type { SoundInfo } from '$core/sound';
import { pitchName } from '$core/theory';
import { duration, position, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';

import { damped } from './damper';
import { ARTICULATION, byStartPartPitch } from './events';
import type { NoteEvent } from './events';
import { strummed } from './strummed';
import { tied } from './tie';

/** What the chord part plays: in which sound, in which rhythm. */
export interface ChordPartInput {
  readonly sound: SoundInfo;
  readonly pattern: PatternId;
  /** Invent's seed; absent is the default. */
  readonly seed?: number;
  /** Absent is off. */
  readonly strum?: Strum;
}

function chordBar(
  voicing: readonly VoicedNote[],
  bar: number,
  sound: SoundInfo,
  rhythm: Pattern,
): readonly NoteEvent[] {
  return rhythm.hits.flatMap((hit) =>
    playedBy(voicing, hit.voices).map((note) => ({
      start: position(bar * stepsPerBar(rhythm.meter) + hit.step),
      length: duration(hit.length),
      pitch: note.pitch,
      name: pitchName(note.name, note.pitch),
      velocity: hit.velocity,
      articulation: ARTICULATION,
      sound: sound.id,
      part: 'chords' as const,
    })),
  );
}

/** Every bar plays the one pattern over its voicing; Tied joins the bars, then Strum spreads the strikes. */
export function chordPartEvents(
  voicings: readonly (readonly VoicedNote[])[],
  meter: Meter,
  part: ChordPartInput,
): readonly NoteEvent[] {
  const rhythm = pattern(part.pattern, meter, part.seed);
  const bars = voicings.map((voicing, bar) =>
    damped([...chordBar(voicing, bar, part.sound, rhythm)].sort(byStartPartPitch)),
  );

  const joined = part.pattern === 'tied' ? tied(bars) : bars.flat();

  return strummed(joined, part.strum ?? DEFAULT_STRUM);
}
