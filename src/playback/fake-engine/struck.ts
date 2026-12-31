/** Reading what a player handed to the fake engine. */
import { FULL_LEVEL } from '$core/sound';
import { DEFAULT_TEMPO } from '$core/time';
import type { Sequence } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import type { Mix } from '$playback/player';

import type { StruckNote } from './fake-engine';
import { started, t } from './fixtures';

/** Enough to the microsecond, coarse enough that rounding errors print alike. */
const DECIMALS = 6;

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** Just before the first step of a loop started at 10. */
const BEFORE_FIRST_STEP = 10.025;

/** What a replacement is given when only its shapes matter: every part at full level. */
export function mixOf(shapes: Mix['shapes']): Mix {
  return {
    levels: { chords: FULL_LEVEL, arp: FULL_LEVEL, bass: FULL_LEVEL, drums: FULL_LEVEL },
    shapes,
  };
}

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

const soundRow = (time: number, sound: string, pitch: number, end: number): string =>
  `${time.toFixed(DECIMALS)} ${sound} ${String(pitch)} ${end.toFixed(DECIMALS)}`;

/** Steps of one length on the clock, from the time of the first. */
interface Span {
  readonly from: number;
  readonly length: number;
  readonly steps: number;
}

/** Time, sound, pitch and end of each note starting within `span`, as `loopRows` has them. */
export function struckFrom(
  notes: readonly StruckNote[],
  { from, length, steps }: Span,
): readonly string[] {
  return notes
    .filter((n) => n.time > from - SAME_TIME && n.time < from + steps * length - SAME_TIME)
    .map((n) => soundRow(n.time, n.sound, n.pitch, n.end))
    .sort();
}

/** The notes of `loop` from its step 0 at the start of `span`, round and round. */
export function loopRows(loop: Sequence, { from, length, steps }: Span): readonly string[] {
  const passes = Array.from({ length: Math.ceil(steps / loop.length) }, (_, i) => i * loop.length);

  return passes
    .flatMap((pass) =>
      loop.events
        .filter((e) => pass + e.start < steps)
        .map((e) => {
          const start = pass + e.start;

          return soundRow(
            from + start * length,
            e.sound,
            e.pitch,
            from + (start + e.length) * length,
          );
        }),
    )
    .sort();
}

/** A player looping `sequence`, ticked up to `steps` steps in. */
export function playing(sequence: Sequence, steps = 1) {
  const parts = started();

  parts.player.play(sequence, DEFAULT_TEMPO, NO_SWING);
  parts.tickThrough(BEFORE_FIRST_STEP, t(steps));

  return parts;
}
