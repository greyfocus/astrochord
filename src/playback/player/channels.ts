import type { Part } from '$core/arrangement';
import { FULL_LEVEL } from '$core/sound';
import type { Level } from '$core/sound';

/**
 * One player with an instrument of its own in the engine: each part of the
 * loop, and `preview` for what is heard outside it (ADR 0027).
 */
export type Channel = Part | 'preview';

/**
 * A level as a channel's linear gain: squared, since a straight line puts nearly all of the audible
 * change at the bottom of the slider (ADR 0027).
 */
export function levelGain(level: Level): number {
  return (level / FULL_LEVEL) ** 2;
}
