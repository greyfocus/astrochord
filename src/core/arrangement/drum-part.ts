/** The drum part of the whole loop: the one bar of its beat, in every bar (ADR 0038). */
import { DRUM_KEYS, STRENGTH_VELOCITIES, drumKeyName, hitsOf, partBar } from '$core/drums';
import type { DrumSettings } from '$core/drums';
import type { SoundInfo } from '$core/sound';
import { position, stepsPerBar } from '$core/time';
import type { Meter } from '$core/time';

import { ARTICULATION } from './events';
import type { NoteEvent } from './events';

/** What the drums play: in which kit, which beat. */
export interface DrumPartInput {
  readonly sound: SoundInfo;
  readonly settings: DrumSettings;
}

export function drumEvents(
  { sound, settings }: DrumPartInput,
  bars: number,
  meter: Meter,
): readonly NoteEvent[] {
  const hits = hitsOf(partBar(settings, meter), meter);

  return Array.from({ length: bars }, (_, bar) =>
    hits.map(({ drum, start, length, strength }) => ({
      start: position(bar * stepsPerBar(meter) + start),
      length,
      pitch: DRUM_KEYS[drum],
      name: drumKeyName(drum),
      velocity: STRENGTH_VELOCITIES[strength],
      articulation: ARTICULATION,
      sound: sound.id,
      part: 'drums' as const,
    })),
  ).flat();
}
