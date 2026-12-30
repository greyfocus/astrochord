import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import { FULL_LEVEL } from '$core/sound';
import type { Level } from '$core/sound';

/**
 * One player with an instrument of its own in the engine: each part of the
 * loop, and `preview` for what is heard outside it (ADR 0027).
 */
export type Channel = Part | 'preview';

/** Channels whose notes ring out: an edit or a new tempo neither ends nor strikes again one that has begun (ADR 0038). */
export function ringsOut(channel: Channel): boolean {
  return channel === 'drums';
}

const CHANNELS: readonly Channel[] = [...PARTS, 'preview'];

export const RINGING_CHANNELS = CHANNELS.filter(ringsOut);

/** Those whose notes are held for their length: an edit or a new tempo may end them. */
export const HELD_CHANNELS = CHANNELS.filter((channel) => !ringsOut(channel));

/**
 * A level as a channel's linear gain: squared, since a straight line puts nearly all of the audible
 * change at the bottom of the slider (ADR 0027).
 */
export function levelGain(level: Level): number {
  return (level / FULL_LEVEL) ** 2;
}
