/** What of a loop is handed over again, or anew, when it is swapped or its tempo changes. */
import { step } from '$core/time';
import type { Seconds, Step } from '$core/time';

import type { Channel } from './channels';
import type { SoundEngine, SoundNote } from './engine';
import { joiningNotes, stepNotes } from './handover';
import type { Run } from './run';
import { cancelPoint, stepAt, stepTime } from './schedule';

/**
 * After the cancel at `now`: the changed parts are released and join at the
 * next step, and the notes still to come in this step are handed over. The
 * other parts get back the rest of the bar joined at a step still ahead,
 * which the cancel dropped. In a step whose tempo changed, every part joins
 * anew at the next step, from the new sequence.
 */
export function carryOn(
  engine: SoundEngine,
  run: Run,
  edit: {
    readonly changed: ReadonlySet<Channel>;
    readonly now: Seconds;
    readonly retimed: boolean;
  },
): void {
  const { changed, now, retimed } = edit;
  const cancel = cancelPoint(now);

  for (const channel of changed) engine.releaseAll(now, channel);

  handRest(engine, run, now, retimed ? run.nextStep : null);

  if (retimed) {
    const before = stepTime(run.timeline, run.nextStep);

    joinBar(engine, run, { since: step(0), before, parts: null });

    return;
  }

  for (const note of run.joined) {
    if (note.time >= cancel && !changed.has(note.channel)) engine.play(note);
  }

  joinBar(engine, run, { since: step(0), before: cancel, parts: changed });
}

/**
 * Hands over the notes of the step sounding now that are still to come, if the next step to
 * hand over is past it; exactly on a step, the scheduling hands them all over. One that runs
 * past the step `cut` is given only up to it. Returns them.
 */
export function handRest(
  engine: SoundEngine,
  run: Run,
  now: Seconds,
  cut: Step | null,
): readonly SoundNote[] {
  const current = stepAt(run.timeline, now);

  if (current === null || current >= run.nextStep) return [];

  const rest = stepNotes(run, run.timeline, current, cut).filter(
    (note) => note.time >= cancelPoint(now),
  );

  for (const note of rest) engine.play(note);

  return rest;
}

/**
 * Strikes again at the next step what covers it but began earlier in its bar (see
 * `joiningNotes`), of the `parts` given (all when null). The other parts keep their notes in
 * `run.joined`.
 */
export function joinBar(
  engine: SoundEngine,
  run: Run,
  join: {
    readonly since: Step;
    readonly before: Seconds;
    readonly parts: ReadonlySet<Channel> | null;
  },
): void {
  const { since, before, parts } = join;
  const all = joiningNotes(run, run.timeline, { at: run.nextStep, since, before });
  const joined = all.filter((note) => parts === null || parts.has(note.channel));

  joined.forEach((note) => {
    engine.play(note);
  });
  run.joined = [...run.joined.filter((n) => parts !== null && !parts.has(n.channel)), ...joined];
}
