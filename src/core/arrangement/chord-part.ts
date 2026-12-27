/** The chord part of the whole loop: its bars' notes, damped, then tied. */
import { pattern, playedBy } from '$core/rhythm';
import type { Pattern, PatternId } from '$core/rhythm';
import type { SoundInfo } from '$core/sound';
import { pitchName } from '$core/theory';
import { duration, position, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';

import { damped } from './damper';
import { ARTICULATION, byStartPartPitch } from './events';
import type { NoteEvent } from './events';
import { tied } from './tie';

/** What the chord part plays: in which sound, in which rhythm. */
export interface ChordPartInput {
  readonly sound: SoundInfo;
  readonly pattern: PatternId;
  /** Invent's seed; absent is the default. */
  readonly seed?: number;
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

/** Every bar plays the one pattern over its voicing; Tied then joins the bars. */
export function chordPartEvents(
  voicings: readonly (readonly VoicedNote[])[],
  meter: Meter,
  part: ChordPartInput,
): readonly NoteEvent[] {
  const rhythm = pattern(part.pattern, meter, part.seed);
  const bars = voicings.map((voicing, bar) =>
    damped([...chordBar(voicing, bar, part.sound, rhythm)].sort(byStartPartPitch)),
  );

  return part.pattern === 'tied' ? tied(bars) : bars.flat();
}
