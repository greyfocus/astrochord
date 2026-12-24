import type { NoteEvent, Part, PositionMap, Sequence } from '$core/arrangement';
import type { Level } from '$core/sound';
import { position, seconds, secondsPerStep, step } from '$core/time';
import type { Bpm, Position, Seconds, Step } from '$core/time';

import { levelGain } from './channels';
import type { Channel } from './channels';
import type { Clock, SoundEngine, SoundNote, Ticker } from './engine';
import { joiningNotes, stepNotes, toNote } from './handover';
import {
  cancelPoint,
  changedParts,
  coveringAt,
  firstStepAtOrAfter,
  groupByStep,
  positionAt,
  rebaseTimeline,
  retime,
  stepAt,
  stepTime,
} from './schedule';
import type { Timeline } from './schedule';

export type PlayOutcome = 'started' | 'empty' | 'not-loaded';

/** How far ahead of the clock notes are handed to the engine (ADR 0022). */
export const LOOKAHEAD = seconds(0.1);

/** From the tap to the first note. */
export const START_DELAY = seconds(0.05);

export const TICK_INTERVAL_MS = 25;

interface Run {
  /** Re-anchored when the sequence or the tempo changes. */
  timeline: Timeline;
  sequence: Sequence;
  byStep: ReadonlyMap<Step, readonly NoteEvent[]>;
  /** The next step of the timeline to hand over; it never wraps. */
  nextStep: Step;
  /**
   * Each channel's rest of the bar as last joined at a step boundary, so that
   * a cancel before that step can hand it over again.
   */
  joined: readonly SoundNote[];
  /** When the last tempo change strikes the sounding notes again; null before any. */
  rejoinAt: Seconds | null;
}

/** Loops a sequence through a sound engine, a little ahead of the clock. */
export class Player {
  private readonly engine: SoundEngine;
  private readonly clock: Clock;
  private readonly ticker: Ticker;
  private run: Run | null = null;

  constructor(setup: { engine: SoundEngine; clock: Clock; ticker: Ticker }) {
    this.engine = setup.engine;
    this.clock = setup.clock;
    this.ticker = setup.ticker;
  }

  /**
   * Loops `sequence` from its first step. Playing already, it starts over. A
   * sequence of no bars is `'empty'`; one with bars and no notes (every part
   * off) plays on in silence.
   */
  play(sequence: Sequence, tempo: Bpm): PlayOutcome {
    const refused = this.refusal(sequence);

    if (refused !== null) return refused;

    if (this.run !== null) this.stop();

    const timeline = this.timelineFromNow(tempo);

    this.run = {
      timeline,
      sequence,
      byStep: groupByStep(sequence),
      nextStep: step(0),
      joined: [],
      rejoinAt: null,
    };
    this.ticker.start(() => {
      this.schedule();
    });
    this.schedule();

    return 'started';
  }

  /**
   * Swaps the loop without moving the beat. A sequence of no bars stops.
   *
   * `follow` maps the playhead's position in the old loop to its position
   * in the new one, so a bar that moved keeps playing. Without it, or when it
   * returns null, the playhead keeps its position in the loop, counted in
   * steps from the loop's start, taken modulo the new length (position 38 of
   * three bars, with the first removed, becomes 6, in the first bar of the
   * two left). Either way the step under the playhead keeps its time.
   * Each part is compared on its own, at the exact position: one whose notes
   * under the playhead sound different, or end elsewhere, is released and its
   * new notes join at the next step, while the other parts ring on (ADR 0024,
   * 0027). The notes still to come in this step are handed over at once (ADR
   * 0028). A preview still sounding is released.
   */
  setSequence(sequence: Sequence, follow?: PositionMap): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const cancel = cancelPoint(now);
    const absolute = stepAt(run.timeline, now);
    const changed = this.changedParts(run, sequence, now, follow);
    const retimed = run.rejoinAt !== null && cancel <= run.rejoinAt;
    const target = this.newPosition(run, sequence, absolute, follow);

    this.engine.cancelFrom(cancel);
    this.engine.releaseAll(now, 'preview');

    if (absolute !== null && target !== null) {
      const next = firstStepAtOrAfter(run.timeline, now);

      run.timeline = rebaseTimeline(run.timeline, next, step(target + next - absolute));
    }

    run.sequence = sequence;
    run.byStep = groupByStep(sequence);
    run.nextStep = firstStepAtOrAfter(run.timeline, now);
    this.carryOn(run, { changed, now, retimed });
    this.schedule();
  }

  /**
   * Changes the step length. The next step keeps its time and the ones after
   * it follow `tempo`; the notes still to come before it keep theirs. What
   * sounds then ends at the next step, where the rest of its bar joins again
   * with the new length. Stopped, it does nothing.
   */
  setTempo(tempo: Bpm): void {
    const run = this.run;

    if (run === null) return;

    const now = this.clock.now();
    const next = firstStepAtOrAfter(run.timeline, now);
    const rejoinAt = stepTime(run.timeline, next);

    this.engine.cancelFrom(cancelPoint(now));
    this.engine.releaseAll(rejoinAt);
    run.timeline = retime(run.timeline, next, secondsPerStep(tempo));
    run.nextStep = next;
    run.rejoinAt = rejoinAt;
    this.handRest(run, now, next);
    this.joinBar(run, { since: step(0), before: rejoinAt, parts: null });
    this.schedule();
  }

  /** Sets how loud a part is, playing or stopped; no note changes. */
  setLevel(part: Part, level: Level): void {
    this.engine.setGain(part, levelGain(level));
  }

  stop(): void {
    const now = this.clock.now();

    this.run = null;
    this.ticker.stop();
    this.engine.cancelFrom(now);
    this.engine.releaseAll(now);
  }

  /** Hands every event over once, without the ticker or the loop. */
  preview(sequence: Sequence, tempo: Bpm): PlayOutcome {
    const refused = this.refusal(sequence);

    if (refused !== null) return refused;

    const timeline = this.timelineFromNow(tempo);

    for (const event of sequence.events) {
      const span = { from: event.start, to: event.start + event.length };

      this.engine.play(toNote({ event, channel: 'preview' }, timeline, span));
    }

    return 'started';
  }

  isPlaying(): boolean {
    return this.run !== null;
  }

  /** The loop step sounding now; null when stopped or before the first step. */
  currentStep(): Step | null {
    if (this.run === null) return null;

    return this.loopPosition(this.run, stepAt(this.run.timeline, this.clock.now()));
  }

  /** The loop position sounding now, with its fraction; null when stopped or before the first step. */
  currentPosition(): Position | null {
    if (this.run === null) return null;

    const absolute = positionAt(this.run.timeline, this.clock.now());

    return absolute === null ? null : position(absolute % this.run.sequence.length);
  }

  private refusal(sequence: Sequence): PlayOutcome | null {
    if (sequence.length === 0) return 'empty';

    const loaded = sequence.events.every((e) => this.engine.isLoaded(e.sound));

    return loaded ? null : 'not-loaded';
  }

  private timelineFromNow(tempo: Bpm): Timeline {
    return {
      anchorStep: step(0),
      anchorTime: seconds(this.clock.now() + START_DELAY),
      stepLength: secondsPerStep(tempo),
      lead: secondsPerStep(tempo),
    };
  }

  /** The step of the loop for an absolute step; null before the first step. */
  private loopPosition(run: Run, absolute: Step | null): Step | null {
    return absolute === null ? null : step(absolute % run.sequence.length);
  }

  /** Where the step sounding now goes in the new sequence; null before the first step. */
  private newPosition(
    run: Run,
    sequence: Sequence,
    absolute: Step | null,
    follow?: PositionMap,
  ): Step | null {
    const from = this.loopPosition(run, absolute);

    return from === null ? null : step((follow?.(from) ?? from) % sequence.length);
  }

  /** The parts whose notes under the playhead, at its exact position, differ in the new sequence. */
  private changedParts(
    run: Run,
    sequence: Sequence,
    now: Seconds,
    follow?: PositionMap,
  ): ReadonlySet<Part> {
    const absolute = stepAt(run.timeline, now);
    const from = this.loopPosition(run, absolute);
    const to = this.newPosition(run, sequence, absolute, follow);

    if (absolute === null || from === null || to === null) return new Set();

    const within = Math.max(0, (positionAt(run.timeline, now) ?? absolute) - absolute);
    const places = { from: position(from + within), to: position(to + within) };
    const before = coveringAt(run.sequence, places.from);

    return changedParts(before, coveringAt(sequence, places.to), places);
  }

  /**
   * After the cancel at `now`: the changed parts are released and join at the
   * next step, and the notes still to come in this step are handed over. The
   * other parts get back the rest of the bar joined at a step still ahead,
   * which the cancel dropped. In a step whose tempo changed, every part joins
   * anew at the next step, from the new sequence.
   */
  private carryOn(
    run: Run,
    edit: {
      readonly changed: ReadonlySet<Channel>;
      readonly now: Seconds;
      readonly retimed: boolean;
    },
  ): void {
    const { changed, now, retimed } = edit;
    const cancel = cancelPoint(now);

    for (const channel of changed) this.engine.releaseAll(now, channel);

    this.handRest(run, now, retimed ? run.nextStep : null);

    if (retimed) {
      const before = stepTime(run.timeline, run.nextStep);

      this.joinBar(run, { since: step(0), before, parts: null });

      return;
    }

    for (const note of run.joined) {
      if (note.time >= cancel && !changed.has(note.channel)) this.engine.play(note);
    }

    this.joinBar(run, { since: step(0), before: cancel, parts: changed });
  }

  /**
   * Hands over the notes of the step sounding now that are still to come, if the next step to
   * hand over is past it; exactly on a step, `schedule` hands them all over. One that runs past
   * the step `cut` is given only up to it.
   */
  private handRest(run: Run, now: Seconds, cut: Step | null): void {
    const current = stepAt(run.timeline, now);

    if (current === null || current >= run.nextStep) return;

    for (const note of stepNotes(run, run.timeline, current, cut)) {
      if (note.time >= cancelPoint(now)) this.engine.play(note);
    }
  }

  /**
   * Strikes again at the next step what covers it but began earlier in its bar (see
   * `joiningNotes`), of the `parts` given (all when null). The other parts keep their notes in
   * `run.joined`.
   */
  private joinBar(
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
      this.engine.play(note);
    });
    run.joined = [...run.joined.filter((n) => parts !== null && !parts.has(n.channel)), ...joined];
  }

  /**
   * Hands over every step that starts before now plus the lookahead. Steps
   * already past (a long gap between ticks) are skipped: the notes still to
   * come in the current one are handed over, and what still sounds of the bar
   * is joined. Stops when a sound is not loaded.
   */
  private schedule(): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(run.sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const first = firstStepAtOrAfter(run.timeline, now);

    if (run.nextStep < first) {
      const skipped = run.nextStep;

      run.nextStep = first;
      this.handRest(run, now, null);
      this.joinBar(run, { since: skipped, before: cancelPoint(now), parts: null });
    }

    const end = firstStepAtOrAfter(run.timeline, seconds(now + LOOKAHEAD));

    while (run.nextStep < end) {
      for (const note of stepNotes(run, run.timeline, run.nextStep)) this.engine.play(note);

      run.nextStep = step(run.nextStep + 1);
    }
  }
}
