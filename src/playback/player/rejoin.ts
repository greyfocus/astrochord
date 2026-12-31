/** What of a loop is handed over again, or anew, when it is swapped or its tempo changes. */
import type { Part } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import { step } from '$core/time';
import type { Seconds, Step } from '$core/time';

import { HELD_CHANNELS, RINGING_CHANNELS } from './channels';
import type { Channel } from './channels';
import type { SoundEngine, SoundNote } from './engine';
import { joiningNotes, stepNotes } from './handover';
import { tailFrom } from './run';
import type { Run } from './run';
import { cancelPoint, firstStepAtOrAfter, nextEighth, retime, stepAt, stepTime } from './schedule';

/**
 * Where what an edit or a new tempo changes joins again: at the next step (ADR 0024, 0028), and in
 * a loop with swing at the next eighth, the one place where nothing has moved (ADR 0039).
 */
export function joinStep({ timeline, swing }: Run, now: Seconds): Step {
  return swing === NO_SWING ? firstStepAtOrAfter(timeline, now) : nextEighth(timeline, now);
}

/** Whether a new tempo is still to take hold, and to strike the sounding notes again there. */
export function isRetimed(run: Run, now: Seconds): run is Run & { readonly rejoinAt: Seconds } {
  return run.rejoinAt !== null && cancelPoint(now) <= run.rejoinAt;
}

/**
 * Cancels what is still to come at `now`, and hands over again the tail: the notes of the loop
 * before, which no step of this run would give. Returns those. Where this loop has still to
 * take over, what rings out is released there again, the tail just handed over with it.
 */
export function cancelAhead(engine: SoundEngine, run: Run, now: Seconds): readonly SoundNote[] {
  engine.cancelFrom(cancelPoint(now));

  const tail = tailFrom(run, now);

  for (const note of tail) engine.play(note);

  if (run.takesOverAt !== null && now < run.takesOverAt) {
    for (const channel of RINGING_CHANNELS) engine.releaseAll(run.takesOverAt, channel);
  }

  return tail;
}

/** Releases what rings of the parts `off`, just switched off, and leaves their notes out of the tail. */
export function silence(
  engine: SoundEngine,
  run: Run,
  { off, now }: { readonly off: ReadonlySet<Part>; readonly now: Seconds },
): void {
  const silenced = RINGING_CHANNELS.filter((channel) => channel !== 'preview' && off.has(channel));

  run.tail = run.tail.filter((note) => !silenced.includes(note.channel));

  for (const channel of silenced) engine.releaseAll(now, channel);
}

/**
 * After an edit at `now`, with the first step to hand over set to where it joins (`joinStep`):
 * the changed parts are released and join there, and the notes still to come before it are handed
 * over. Without swing they are released at once, and with it they sound on until they join, so
 * that no gap opens. The other parts get back the rest of the bar joined at a step still ahead,
 * which the cancel dropped. Before a new tempo takes hold, every part joins anew where it does,
 * from the new sequence.
 */
export function carryOn(
  engine: SoundEngine,
  run: Run,
  edit: {
    readonly changed: ReadonlySet<Channel>;
    readonly now: Seconds;
  },
): void {
  const { changed, now } = edit;
  const cancel = cancelPoint(now);
  const joinsAt = stepTime(run.timeline, run.nextStep);
  const retimed = isRetimed(run, now);

  cancelAhead(engine, run, now);

  // Before the new notes are handed over, which a release at the eighth would end too.
  for (const channel of changed) {
    engine.releaseAll(run.swing === NO_SWING ? now : joinsAt, channel);
  }

  handRest(engine, run, now, retimed ? run.nextStep : null);

  if (retimed) {
    joinBar(engine, run, { since: step(0), before: joinsAt, parts: null });

    return;
  }

  for (const note of run.joined) {
    if (note.time >= cancel && !changed.has(note.channel)) engine.play(note);
  }

  joinBar(engine, run, { since: step(0), before: cancel, parts: changed });
}

/**
 * The notes still to come that start before the step `until`, from the step sounding now on. One
 * that starts before the step `cut` and runs past it is given only up to it.
 */
export function restNotes(
  run: Run,
  now: Seconds,
  { until, cut }: { readonly until: Step; readonly cut: Step | null },
): readonly SoundNote[] {
  const current = stepAt(run.timeline, now);

  if (current === null) return [];

  return Array.from({ length: Math.max(0, until - current) }, (_, i) => step(current + i))
    .flatMap((at) => stepNotes(run, run.timeline, at, cut !== null && at < cut ? cut : null))
    .filter((note) => note.time >= cancelPoint(now));
}

/**
 * Hands over the notes still to come before the next step to hand over; exactly on that step, the
 * scheduling hands them all over. One that runs past the step `cut` is given only up to it.
 * Returns them.
 */
export function handRest(
  engine: SoundEngine,
  run: Run,
  now: Seconds,
  cut: Step | null,
): readonly SoundNote[] {
  const rest = restNotes(run, now, { until: run.nextStep, cut });

  for (const note of rest) engine.play(note);

  return rest;
}

/**
 * Strikes again at the next step to hand over what covers it but began earlier in its bar (see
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

/**
 * Lets steps of `stepLength` begin where notes join next (`joinStep`): what is held then ends
 * there, and the rest of its bar joins at the new tempo.
 */
export function retimeAtJoin(
  engine: SoundEngine,
  run: Run,
  now: Seconds,
  stepLength: Seconds,
): void {
  const next = joinStep(run, now);
  const rejoinAt = stepTime(run.timeline, next);

  cancelAhead(engine, run, now);

  for (const channel of HELD_CHANNELS) engine.releaseAll(rejoinAt, channel);

  run.timeline = retime(run.timeline, next, stepLength);
  run.nextStep = next;
  run.rejoinAt = rejoinAt;
  handRest(engine, run, now, next);
  joinBar(engine, run, { since: step(0), before: rejoinAt, parts: null });
}
