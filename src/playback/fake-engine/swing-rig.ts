/** A swung loop of two bars being played, and what was struck of it, for tests of swing. */
import type { Sequence } from '$core/arrangement';
import { DEFAULT_ARP } from '$core/arpeggio';
import type { ArpSettings } from '$core/arpeggio';
import { FULL_SWING, NO_SWING, swungSequence } from '$core/swing';
import type { Swing } from '$core/swing';
import { DEFAULT_TEMPO, bpm } from '$core/time';

import { TEST_KIT, TEST_SOUND, TEST_SOUND_2 } from './doubles';
import { C, G, STEP, loopWithArp, started, t } from './fixtures';
import type { PartsLoop } from './fixtures';

export const UP: ArpSettings = { ...DEFAULT_ARP, mode: 'up', rate: '1/16', gate: 'long' };
export const DOWN: ArpSettings = { ...UP, mode: 'down' };
/** Half as long a step again as at the tempo the loops start with: 0.25 s. */
export const SLOW = bpm(60);
export const SLOW_STEP = 0.25;
/** An odd step at 62%, counted from the eighth before it. */
export const LATE = 1.24;

export const swung = (options: Partial<PartsLoop>, by: Swing = FULL_SWING): Sequence =>
  swungSequence(loopWithArp({ degrees: [C, G], arp: UP, ...options }), by, new Set());

/** The first tick of a test comes this share of a step before the first note. */
const EARLY_SHARE = 4;
const JUST_BEFORE = 0.001;
const DECIMALS = 3;
/** In seconds, far below the shortest note. */
const SLACK = 1e-6;
/** Between the second step and the third. */
const WAITING_AT = 2.3;

/** Plays `sequence`, ticked up to `at` steps in, with the clock left there. */
export function playingAt(at: number, sequence: Sequence, by: Swing) {
  const parts = started([TEST_SOUND, TEST_SOUND_2, TEST_KIT]);

  parts.player.play(sequence, DEFAULT_TEMPO, by);
  parts.tickThrough(t(0) - STEP / EARLY_SHARE, t(at) - JUST_BEFORE);
  parts.at(t(at));

  return parts;
}

export type SwingRig = ReturnType<typeof playingAt>;

const inSteps = (time: number) => ((time - t(0)) / STEP).toFixed(DECIMALS);

/** Start and end of a part's notes from the step `from` to `to`, in steps at the first tempo. */
export const spans = ({ engine }: SwingRig, part: string, [from, to]: readonly [number, number]) =>
  engine.struck
    .filter((n) => n.channel === part && n.time > t(from) - SLACK && n.time < t(to) - SLACK)
    .map((n) => `${inSteps(n.time)}-${inSteps(n.end)}`)
    .sort();

export const chordsAt = ({ engine }: SwingRig, time: number) =>
  engine.struck
    .filter((n) => n.channel === 'chords' && n.time <= time && time < n.end)
    .map((n) => n.pitch)
    .sort((a, b) => a - b);

/** A straight loop at step 2.3, its swing just turned on: it waits for step 4. */
export function waiting(options: Partial<PartsLoop> = {}): SwingRig {
  const parts = playingAt(WAITING_AT, swung(options, NO_SWING), NO_SWING);

  parts.player.setSequence(swung(options), { swing: FULL_SWING });

  return parts;
}
