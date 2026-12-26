/** Reading what a player handed to the fake engine. */
import { DEFAULT_TEMPO } from '$core/time';
import type { Sequence } from '$core/arrangement';

import type { StruckNote } from './fake-engine';
import { started, t } from './fixtures';

/** Enough to the microsecond, coarse enough that rounding errors print alike. */
const DECIMALS = 6;

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** Just before the first step of a loop started at 10. */
const BEFORE_FIRST_STEP = 10.025;

/** Time, pitch and end of each note starting before `before`, in an order of their own. */
export function rows(notes: readonly StruckNote[], before = Infinity): readonly string[] {
  return notes
    .filter((n) => n.time < before)
    .map((n) => `${n.time.toFixed(DECIMALS)} ${String(n.pitch)} ${n.end.toFixed(DECIMALS)}`)
    .sort();
}

/** Notes struck twice: one pitch at one time in one channel. */
export function doubles(notes: readonly StruckNote[]): readonly string[] {
  const keys = notes.map((n) => `${n.time.toFixed(DECIMALS)} ${n.channel} ${String(n.pitch)}`);

  return keys.filter((key, i) => keys.indexOf(key) !== i);
}

/** The notes starting within a nanosecond of `time`. */
export function struckAt(notes: readonly StruckNote[], time: number): readonly StruckNote[] {
  return notes.filter((n) => Math.abs(n.time - time) < SAME_TIME);
}

/** A player looping `sequence`, ticked up to `steps` steps in. */
export function playing(sequence: Sequence, steps = 1) {
  const parts = started();

  parts.player.play(sequence, DEFAULT_TEMPO);
  parts.tickThrough(BEFORE_FIRST_STEP, t(steps));

  return parts;
}
